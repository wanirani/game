// tools/schema.mjs — 상태 · 사건 모양 검사기 (ARCHITECTURE 16.7절 끝, 4장 · 9장).
// simtest · checkMock(18.3절, 브라우저에서도 돈다) · 실험실이 같이 쓴다. 그래서 node: 모듈을 들여오지 않는다.
//
//   EVENT_FIELDS             { [type]: string[] }   9장의 표를 옮긴 사건별 필수 칸 (special 은 다섯 phase 공통 칸)
//   checkMatch(match, opts)  → string[]  4장의 칸 · 형 · 범위 위반 (비면 정상). opts = { deep: true, events: false }
//   checkEvent(ev, match)    → string[]  9장의 type · 필수 칸 · 형 · cls 가 9.9절의 자리에 붙었는가
//   diffMatch(a, b, limit)   → [{ path, a, b }]  두 상태의 다른 칸
//
// 덧붙인 것: EVENT_TYPES (칸별 형), SPECIAL_PHASE_FIELDS, checkSerializable(value).
// 데이터(loadData)가 읽혀 있으면 영웅 · 필살기 · 경기장 id 까지 맞춰 보고, 아니면 모양만 본다.

import { BALANCE, dataReady, getHero, getSpecial, getPitch, getSummon } from '../src/data/index.js';
import { abilityOf } from '../src/data/abilities.js';
import {
  PHASES, STATES, SLOTS, KINDS, ARCHETYPES, ELEMENTS, LAUNCHES, GUARDS, IMPACTS, CAMERAS, ATK_STYLES, EVENTS,
  HAZARD_TYPES, HAZARD_PASSIVE, HAZARD_STAGES, BALL_MODES, SHOT_KINDS, SP_STAGES, PROMPT_GRADES, CLASH_STAGES,
  CLASH_RESULTS, CINE_KINDS, SPECIAL_PHASES, HINT_A, HINT_B, HINT_C, HINT_S, BUILDS, STATE_SUBS, STATES_NO_ACT,
  GK_ONLY_STATES, DIFFICULTIES, TACKLE_HOW, DENY_REASONS, SPECIAL_RESULTS, FLIGHT_PHASES, RECV_ASSISTS, FLIGHT_SLOWS,
  ABILITY_STAGES, ABILITY_GRADES, FOE_STYLES, PROMPT_KINDS, MISS_WHYS, REBOUNDS, LINE_HOWS,
} from '../src/data/enums.js';

// ── 형 (작은 말) ───────────────────────────────────────────────────────────────
// int  int+ (≥0)  num (유한)  num+ (≥0)  unit (0…1)  bool  str  pid (−1…9)  pid+ (0…9)  team (0|1)  team? (−1|0|1)
// score ([int+, int+])  pair ([int+, int+])  ints (int 배열)  scalar (유한 수 또는 불리언)  any
// e:a|b|c (그중 하나)  n:0|1 (수 그중 하나)  cls (타격감 등급 또는 null — 자리는 따로 본다)
// 끝의 '?' 는 null 도 된다는 뜻 (team? 은 −1 을 뜻하는 별도 형).

const isNum = (v) => typeof v === 'number' && Number.isFinite(v);
const isInt = (v) => Number.isInteger(v);
const isObj = (v) => v !== null && typeof v === 'object' && !Array.isArray(v);

const BASE_TYPES = {
  int: (v) => isInt(v),
  'int+': (v) => isInt(v) && v >= 0,
  num: isNum,
  'num+': (v) => isNum(v) && v >= 0,
  unit: (v) => isNum(v) && v >= 0 && v <= 1,
  bool: (v) => typeof v === 'boolean',
  str: (v) => typeof v === 'string' && v.length > 0,
  pid: (v) => isInt(v) && v >= -1 && v <= 9,
  'pid+': (v) => isInt(v) && v >= 0 && v <= 9,
  team: (v) => v === 0 || v === 1,
  'team?': (v) => v === -1 || v === 0 || v === 1,
  score: (v) => Array.isArray(v) && v.length === 2 && isInt(v[0]) && isInt(v[1]) && v[0] >= 0 && v[1] >= 0,
  pair: (v) => Array.isArray(v) && v.length === 2 && isInt(v[0]) && isInt(v[1]) && v[0] >= 0 && v[1] >= 0,
  ints: (v) => Array.isArray(v) && v.every(isInt),
  scalar: (v) => isNum(v) || typeof v === 'boolean',
  any: (v) => v !== undefined && typeof v !== 'function',
  cls: (v) => v === null || (typeof v === 'string' && v.length > 0),
};

function compileType(src) {
  let t = src;
  let nullable = false;
  if (t.endsWith('?') && t !== 'team?') { nullable = true; t = t.slice(0, -1); }
  let test;
  if (t.startsWith('e:')) { const set = new Set(t.slice(2).split('|')); test = (v) => set.has(v); }
  else if (t.startsWith('n:')) { const set = new Set(t.slice(2).split('|').map(Number)); test = (v) => set.has(v); }
  else if (BASE_TYPES[t]) test = BASE_TYPES[t];
  else throw new Error(`schema: 모르는 형 ${src}`);
  return { src, test: nullable ? (v) => v === null || test(v) : test };
}

function compileFields(spec) {
  return spec.trim().split(/\s+/).map((pair) => {
    const i = pair.indexOf(':');
    return { name: pair.slice(0, i), ...compileType(pair.slice(i + 1)) };
  });
}

const en = (list) => list.join('|');
const XYZ = 'x:num y:num z:num';
const KICK_KINDS = [...STATE_SUBS.kick, ...STATE_SUBS.aerial, 'slide'];
const SWING_KINDS = [...STATE_SUBS.strike, 'barge', 'slide'];
const HIT_SOURCES = ['strike', 'barge', 'slide', 'special', 'hazard'];
// football-2 0단계 C (FEEL S0 · FOOTBALL2 4.4)
const SHOT_BANDS = 'tap|half|perfect|full|over';
const SHOT_STYLES = 'drive|low|curl|knuckle|chip';
const SHOT_GRADES = 'weak|good|perfect|over|ok|sloppy';   // 땅 슛 weak|good|perfect|over · 공중 슛 perfect|ok|sloppy

// 9장의 표 (9.2 → 9.8). 칸 이름은 표 그대로, 형은 표의 설명에서 옮겼다.
const EVENT_SPEC = {
  // 9.2 경기 흐름
  phase: `phase:e:${en(PHASES)} prev:e:${en(PHASES)}? period:n:1|2|3`,
  whistle: 'kind:e:kickoff|goal|half|full|drop',
  kickoff: 'team:team period:n:1|2|3',
  clock: 'kind:e:count|zero|buzzer|last secondsLeft:num+ team:team',
  golden: 'stage:n:0|1|2|3|4',
  dropBall: XYZ,
  skip: `phase:e:${en(PHASES)}`,
  matchEnd: 'winner:n:-1|0|1 score:score golden:bool judged:bool mvp:pid',
  // 9.3 공
  kick: `by:pid+ team:team kind:e:${en(KICK_KINDS)} foot:e:L|R|hand|head ${XYZ} vx:num vy:num vz:num speed:num+ cls:cls mag:unit? band:e:${SHOT_BANDS}?`,
  pass: `by:pid+ to:pid kind:str ${XYZ} tx:num tz:num speed:num+ oneTouch:bool`,
  passDone: `by:pid+ to:pid+ kind:str long:bool oneTouch:bool ${XYZ}`,
  shot: `by:pid+ team:team kind:e:${en(SHOT_KINDS)} charge:unit perfect:bool over:bool speed:num+ ${XYZ} tx:num ty:num tz:num onTarget:bool dist:num+ style:e:${SHOT_STYLES}? grade:e:${SHOT_GRADES} band:e:${SHOT_BANDS}? t:int+? pf:int+? pt:int+? power:num+ rebound:e:${en(REBOUNDS)}`,
  shotCharged: 'by:pid+ stage:e:start|perfect|over|auto|cancel pf:int+ pt:int+',
  curve: 'by:pid+ side:n:1|-1 top:scalar',
  trap: `by:pid+ kind:e:foot|chest ${XYZ} speed:num+ cls:cls press:bool`,
  possession: 'team:team player:pid+ prevTeam:team? prevPlayer:pid how:e:trap|steal|intercept|loose|kickoff|gk|special|drop',
  loose: `by:pid+ cause:e:hit|tackle|lost|special|hazard ${XYZ}`,
  ballBounce: `${XYZ} speed:num+ surface:str n:int+ plug:bool cls:cls mag:unit?`,
  ballWall: `${XYZ} nx:num nz:num speed:num+ part:e:fence|upper|roof cls:cls`,
  ballPost: `${XYZ} goal:team part:e:post|bar speed:num+ cls:cls why:e:${en(MISS_WHYS)} mine:bool`,
  ballBody: `victim:pid+ by:pid ${XYZ} speed:num+ block:bool cls:cls`,
  shotThrough: `by:pid+ body:pid+ ${XYZ} speed:num+ cls:cls`,
  net: `goal:team ${XYZ} vx:num vy:num vz:num speed:num+`,
  goal: `team:team scorer:pid assist:pid own:bool special:str? score:score golden:bool period:n:1|2|3 ${XYZ} speed:num+ cls:cls replayTicks:int+ rebound:e:${en(REBOUNDS)}`,
  // 9.4 이동
  step: 'by:pid+ foot:e:L|R x:num z:num speed:num+ sprint:bool surface:str',
  cutback: 'by:pid+ x:num z:num',
  jump: 'by:pid+ kind:e:aerial|special x:num z:num',
  land: 'by:pid+ x:num z:num speed:num+ hard:bool',
  exhausted: 'by:pid+',
  switchPlayer: 'team:team human:int+ from:pid to:pid+ auto:bool',
  // 9.5 격투
  swing: `by:pid+ kind:e:${en(SWING_KINDS)} chain:int+ counter:bool ${XYZ} dx:num dz:num`,
  hit: `attacker:pid victim:pid+ source:e:${en(HIT_SOURCES)} kind:str? cls:cls ${XYZ} dx:num dz:num poise:num poiseLeft:num launched:bool down:bool counter:bool air:bool back:bool combo:int+ hadBall:bool specialId:str? element:str?`,
  whiff: `by:pid+ kind:str ${XYZ}`,
  // PLAY3 2.3: how = 무엇으로 땄는가, deliberate = 사람이 단추를 누른 태클(AI 의 aiWin 도 true), ang = 공 가진 선수의 몸 방향에서 들어온 쪽까지의 각 θ (rad, 0 = 정면)
  tackle: `by:pid+ result:e:clean|ball|player|whiff victim:pid x:num z:num how:e:${en(TACKLE_HOW)}? deliberate:bool? ang:num?`,
  steal: `by:pid+ from:pid how:e:poke|contest|slide|strike|barge|counter|intercept|special|gk ${XYZ} cls:cls deliberate:bool?`,
  dodge: 'by:pid+ kind:e:roll|spin|tech dx:num dz:num x:num z:num',
  perfectDodge: `by:pid+ against:pid source:str ${XYZ} ticks:num+ cls:cls`,
  combo: 'by:pid+ victim:pid+ count:int+',
  knockdown: 'victim:pid+ by:pid cause:e:poise|launcher|spike|special|hazard|slide ticks:num+ x:num z:num cls:cls',
  getup: 'by:pid+ mashed:scalar',
  stun: 'victim:pid+ by:pid kind:e:freeze|dizzy|shock|burn ticks:num+',
  stunEnd: 'victim:pid+ broken:bool',
  jostle: 'a:pid+ b:pid+ x:num z:num',
  // 9.6 기력 · 필살기 · 개체
  gauge: 'player:pid+ team:team ki:num+ delta:num reason:str bar:int+ spent:bool',
  special: `phase:e:${en(SPECIAL_PHASES)} id:str by:pid+ team:team kind:e:${en(KINDS)} archetype:str element:e:${en(ELEMENTS)} ultimate:bool summon:str? launch:e:${en(LAUNCHES)}? guard:e:${en(GUARDS)}? impact:e:${en(IMPACTS)}? camera:e:${en(CAMERAS)}?`,
  specialDenied: `by:pid+ kind:e:${en(KINDS)}? reason:e:${en(DENY_REASONS)}`,
  summon: `by:pid+ specialId:str summon:str stage:e:appear|act|leave ${XYZ} yaw:num ent:int`,
  duel: 'stage:e:start|result atk:pid+ def:pid+ atkId:str defId:str winner:e:atk|def? len:int+ split:int+ x:num z:num',
  gkPrompt: `stage:e:show|press|expire team:team gk:pid+ kind:e:${en(PROMPT_KINDS)} by:pid ideal:int grade:e:${en(PROMPT_GRADES)}? lock:bool?`,
  clash: `stage:e:start|result shooter:pid+ gk:pid+ shotId:str saveId:str? struggle:bool len:int+ split:int+? result:e:${en(CLASH_RESULTS)}? delta:num? mash:pair? ${XYZ} cls:cls bare:bool`,
  clashMash: 'side:e:atk|def count:int+ bar:num',
  entSpawn: `ent:int+ type:str owner:pid team:team specialId:str? element:str? summon:str? ${XYZ} yaw:num`,
  entEnd: `ent:int+ type:str reason:e:expire|broken|cancel|done ${XYZ}`,
  // 9.7 골키퍼
  gkDive: 'gk:pid+ side:e:L|R|C h:e:low|mid|high ty:num tz:num',
  save: `gk:pid+ kind:e:catch|parry|fingertip|smother|special|block by:pid special:str? ${XYZ} speed:num+ super:bool lone:bool twice:bool`,
  catch: `gk:pid+ from:e:shot|pass|loose|special ${XYZ} speed:num+ cls:cls`,
  parry: `gk:pid+ ${XYZ} vx:num vy:num vz:num speed:num+ cls:cls spill:bool`,
  // 9.8 해저드
  hazard: `kind:e:${en(HAZARD_TYPES)} idx:int+ stage:e:warn|start|hit|end x:num z:num r:num+ dx:num dz:num ticks:num+ victims:ints ball:bool cls:cls`,
  // football-2 0단계 C (FEEL S0): 감지 · 연출용 사건
  touch: 'by:pid+ x:num z:num sprint:bool',
  passAim: 'by:pid+ to:pid kind:str',
  edge: `by:pid+ ${XYZ}`,
  nearMiss: `by:pid+ part:e:wide|over dist:num+ ${XYZ} cls:cls why:e:${en(MISS_WHYS)} mine:bool`,
  oneTwo: 'a:pid+ b:pid+ x:num z:num',
  beat: 'by:pid+ victim:pid+ how:str real:bool',
  // PLAY3 4.2
  specialResult: `by:pid+ team:team kind:e:${en(KINDS)} id:str archetype:str element:e:${en(ELEMENTS)} ok:bool result:e:${en(SPECIAL_RESULTS)} victim:pid ${XYZ}`,
  flight: `phase:e:${en(FLIGHT_PHASES)} by:pid+ id:str archetype:str element:e:${en(ELEMENTS)} ultimate:bool ${XYZ} tx:num ty:num tz:num scale:num ticks:int+`,
  crossAim: 'by:pid+ to:pid x:num z:num ticks:int+',
  // SHOP_SPEC 9.2: 도전 모드의 기술. grade 의 '' 는 등급이 없음 (start 는 언제나 '')
  ability: `by:pid+ id:str stage:e:${en(ABILITY_STAGES)} victim:pid grade:e:${en(ABILITY_GRADES)} ok:bool hum:bool x:num z:num`,
  // POLISH_SPEC 9.2: 골라인에서 걷어냄 (cls 는 없다)
  lineClear: `by:pid+ team:team how:e:${en(LINE_HOWS)} ${XYZ}`,
};

// special 의 phase 별로 덧붙는 칸 (9.6절의 둘째 표)
const SPECIAL_PHASE_SPEC = {
  cutin: 'len:int+ band:int+ first:bool order:int+ chainLen:int+',
  windup: 'ticks:num+ slow:num+ tx:num ty:num tz:num radius:num? range:num?',
  release: `${XYZ} dx:num dz:num power:num cls:cls`,
  impact: `what:e:player|wall|ground|gk|ball victims:ints ${XYZ} powerLeft:num`,
  end: `reason:e:goal|catch|parry|blocked|dead|expired|done|duel|interrupted ${XYZ}`,
};

// 빠져도 되는 칸: 그 자리가 아니면 붙지 않는 것 (9.6 clash · 9.8 hazard · 9.8 해저드의 hit)
const OPTIONAL_FIELDS = {
  clash: new Set(['result', 'delta', 'cls', 'mash', 'split', 'bare']),
  hazard: new Set(['cls']),
  hit: new Set(['cls']),
  // PLAY3 4.2 의 선택 칸: 아는 자리에서만 붙인다
  tackle: new Set(['how', 'deliberate', 'ang']),
  steal: new Set(['deliberate']),
  gkPrompt: new Set(['lock']),
  // POLISH_SPEC 9.2 의 선택 칸 (clash.bare 는 위에)
  clock: new Set(['team']), shot: new Set(['rebound']), goal: new Set(['rebound']), trap: new Set(['press']), beat: new Set(['real']),
  ballPost: new Set(['why', 'mine']), nearMiss: new Set(['why', 'mine']), save: new Set(['lone', 'twice']), parry: new Set(['spill']),
};
const OPTIONAL_SPECIAL = { windup: new Set(['radius', 'range']) };   // 예고 모양을 그릴 크기 (m)

const COMPILED = {};
for (const [type, spec] of Object.entries(EVENT_SPEC)) COMPILED[type] = compileFields(spec);
const COMPILED_SP = {};
for (const [phase, spec] of Object.entries(SPECIAL_PHASE_SPEC)) COMPILED_SP[phase] = compileFields(spec);

/** { [type]: string[] } — 9장의 표를 옮긴 사건별 필수 칸 (special 은 다섯 phase 공통 칸). */
export const EVENT_FIELDS = Object.freeze(Object.fromEntries(
  EVENTS.map((type) => [type, Object.freeze((COMPILED[type] || []).map((f) => f.name))]),
));
/** { [type]: { [field]: 형 } } — EVENT_FIELDS 의 칸별 형 (이 파일 첫머리의 작은 말). */
export const EVENT_TYPES = Object.freeze(Object.fromEntries(
  EVENTS.map((type) => [type, Object.freeze(Object.fromEntries((COMPILED[type] || []).map((f) => [f.name, f.src])))]),
));
/** { [phase]: string[] } — special 사건이 phase 마다 덧붙이는 칸. */
export const SPECIAL_PHASE_FIELDS = Object.freeze(Object.fromEntries(
  Object.entries(COMPILED_SP).map(([p, fs]) => [p, Object.freeze(fs.map((f) => f.name))]),
));

// ── 9.9절: cls 의 자리 ─────────────────────────────────────────────────────────

const FEEL = new Set(Object.keys(BALANCE.feel.classes));
const FIXED_CLS = {
  trap: 'trap', nearMiss: 'near_miss', ballPost: 'post', ballWall: 'fence', ballBounce: 'bounce',
  catch: 'gk_catch', parry: 'gk_parry', knockdown: 'knockdown', perfectDodge: 'perfect_dodge', goal: 'goal',
};
const HIT_CLS = new Set(['light', 'medium', 'heavy', 'counter']);
// kick.kind → 허용 cls. 9.3절: 패스 · 던지기 kick_pass, 슛 kick_shot, 완벽한 슛 kick_perfect, 발리 volley, 헤딩 패스 header.
// football-2 0단계 C(FEEL S0 · F-15): 걷어내기 · GK 펀트 kick_clear, 오버헤드 overhead, 헤딩 슛 header_shot
const KICK_CLS = {
  ground: ['kick_pass'], firm: ['kick_pass'], through: ['kick_pass'], lob: ['kick_pass'], chip: ['kick_pass'],
  gkThrow: ['kick_pass'], kickoff: ['kick_pass', 'kick_shot'],
  shot: ['kick_shot', 'kick_perfect'], clear: ['kick_clear'], gkPunt: ['kick_clear'],
  volley: ['volley', 'kick_perfect'], overhead: ['overhead'],
  header: ['header_shot'], headerPass: ['header', 'kick_pass'],
  diving: ['header_shot'], scissor: ['kick_shot', 'kick_perfect'],   // S 단계의 새 공중 슛 (FOOTBALL2 5장)
  slide: [null, 'kick_pass', 'kick_shot'],    // 태클로 차 낸 공: 9.9절 표에 자리가 없어 cls 없음(null)도 받는다
};

/** 그 사건에 와야 할 cls 의 목록. null 이 들어 있으면 "없음"도 된다. */
function expectedCls(ev) {
  switch (ev.type) {
    case 'hit':
      if (ev.source === 'special') return ['special_hit'];
      if (ev.source === 'hazard') return [null];
      return [...HIT_CLS];
    case 'kick': return KICK_CLS[ev.kind] || ['kick_pass', 'kick_shot', 'kick_perfect', 'volley', 'header'];
    case 'ballBody': return [ev.block === true ? 'body_block' : null];
    case 'shotThrough': return ['body_block'];
    // FEEL F-15: 가로채기 · 발 뻗기 steal_light, 슬라이딩이 공만 따냄 tackle_clean, 나머지(몸싸움 · 어깨 · 반격 · 필살 · GK) steal
    case 'steal': return [ev.how === 'intercept' || ev.how === 'poke' ? 'steal_light' : ev.how === 'slide' ? 'tackle_clean' : 'steal'];
    case 'save': return [ev.kind === 'block' ? 'gk_block' : null];   // GK 몸막기 세이브만 cls 를 단다 (S6)
    case 'special': return [ev.phase === 'release' ? 'special_release' : null];
    case 'clash': return [ev.stage === 'result' ? 'clash' : null];
    case 'hazard': return [ev.stage === 'hit' ? 'hazard' : null];
    default: return FIXED_CLS[ev.type] ? [FIXED_CLS[ev.type]] : [null];
  }
}

function checkCls(ev, out) {
  const cls = ev.cls === undefined ? null : ev.cls;
  if (cls !== null && !FEEL.has(cls)) out.push(`${ev.type}.cls '${cls}' 는 BALANCE.feel.classes 에 없음`);
  const want = expectedCls(ev);
  if (!want.includes(cls)) {
    const shown = want.map((c) => (c === null ? '없음' : `'${c}'`)).join(' 또는 ');
    out.push(`${ev.type}.cls 가 ${cls === null ? '없음' : `'${cls}'`} — 9.9절은 ${shown}`);
  }
}

function checkFields(ev, fields, optional, out, label) {
  for (const f of fields) {
    const v = ev[f.name];
    if (v === undefined) {
      if (!optional || !optional.has(f.name)) out.push(`${label}: 칸 없음 ${f.name}`);
      continue;
    }
    if (!f.test(v)) out.push(`${label}.${f.name} = ${short(v)} — ${f.src} 가 아님`);
  }
}

function short(v) {
  let s;
  try { s = JSON.stringify(v); } catch { s = String(v); }
  if (s === undefined) s = String(v);
  if (typeof v === 'number' && !Number.isFinite(v)) s = String(v);
  return s.length > 60 ? s.slice(0, 57) + '...' : s;
}

function dataId(kind, id, getter) {
  if (id === null || id === undefined || !dataReady()) return null;
  try { getter(id); return null; } catch { return `없는 ${kind} id: ${id}`; }
}

/** 사건 하나를 9장에 맞춰 본다. match 를 주면 ev.tick === match.tick 과 simTick 도 본다. → string[] */
export function checkEvent(ev, match) {
  const out = [];
  if (!isObj(ev)) return ['사건이 객체가 아님'];
  if (typeof ev.type !== 'string' || !COMPILED[ev.type]) return [`모르는 사건 type: ${short(ev.type)}`];
  const label = ev.type;
  if (!isInt(ev.tick) || ev.tick < 0) out.push(`${label}.tick 이 0 이상 정수가 아님: ${short(ev.tick)}`);
  if (!isInt(ev.simTick) || ev.simTick < 0) out.push(`${label}.simTick 이 0 이상 정수가 아님: ${short(ev.simTick)}`);
  if (match) {
    if (ev.tick !== match.tick) out.push(`${label}.tick ${ev.tick} ≠ match.tick ${match.tick}`);
    // 7장: 2 · 3 단계(simTick += 1 전)에서 난 사건은 하나 작은 simTick 을 단다
    if (isInt(match.simTick) && isInt(ev.simTick) && (ev.simTick > match.simTick || ev.simTick < match.simTick - 1)) {
      out.push(`${label}.simTick ${ev.simTick} 이 match.simTick ${match.simTick} (또는 하나 앞)과 다름`);
    }
  }
  checkFields(ev, COMPILED[ev.type], OPTIONAL_FIELDS[ev.type], out, label);
  if (ev.type === 'special' && COMPILED_SP[ev.phase]) checkFields(ev, COMPILED_SP[ev.phase], OPTIONAL_SPECIAL[ev.phase], out, `special{${ev.phase}}`);
  if (ev.type === 'clash') {
    if (ev.stage === 'start' && ((ev.result !== undefined && ev.result !== null) || (ev.delta !== undefined && ev.delta !== null))) {
      out.push('clash{start} 에 result · delta 가 있음 — 결과가 정해진 뒤(stage:\'result\')에만 싣는다');
    }
    if (ev.stage === 'result' && (ev.result == null || !isNum(ev.delta))) out.push('clash{result} 에 result · delta 가 없음');
  }
  if (ev.type === 'ability') {
    if (typeof ev.id === 'string' && !abilityOf(ev.id)) out.push(`ability: 없는 기술 id: ${ev.id}`);
    if (ev.stage === 'start' && ev.grade !== '') out.push('ability{start} 에 등급이 있음 — 판정은 누른 뒤에 난다');
    if (ev.stage !== 'end' && ev.ok !== false) out.push(`ability{${ev.stage}} 의 ok 가 거짓이 아님 — 성공은 end 에서 한 번만 센다`);
  }
  if (ev.type === 'clock' && (ev.kind === 'last') !== (ev.team !== undefined)) out.push("clock.team 은 마지막 공격(kind 'last')에만, 그리고 꼭 붙는다");
  if (ev.type === 'clash' && ev.stage !== 'result' && ev.bare !== undefined) out.push('clash{start} 에 bare 가 있음 — 결과가 정해진 뒤에만 싣는다');
  checkCls(ev, out);
  checkEventIds(ev, out);
  return out;
}

function checkEventIds(ev, out) {
  if (!dataReady()) return;
  const add = (e) => { if (e) out.push(`${ev.type}: ${e}`); };
  switch (ev.type) {
    case 'special':
      add(dataId('special', ev.id, getSpecial));
      add(dataId('summon', ev.summon, getSummon));
      break;
    case 'goal': add(dataId('special', ev.special, getSpecial)); break;
    case 'save': add(dataId('special', ev.special, getSpecial)); break;
    case 'hit': add(dataId('special', ev.specialId, getSpecial)); break;
    case 'summon': add(dataId('special', ev.specialId, getSpecial)); add(dataId('summon', ev.summon, getSummon)); break;
    case 'duel': add(dataId('special', ev.atkId, getSpecial)); add(dataId('special', ev.defId, getSpecial)); break;
    case 'clash': add(dataId('special', ev.shotId, getSpecial)); add(dataId('special', ev.saveId, getSpecial)); break;
    case 'specialResult': case 'flight': add(dataId('special', ev.id, getSpecial)); break;
    case 'entSpawn': add(dataId('special', ev.specialId, getSpecial)); add(dataId('summon', ev.summon, getSummon)); break;
    default: break;
  }
}

// ── 4장: match 의 모양 ─────────────────────────────────────────────────────────

const PLAYER_STATS = ['speed', 'power', 'shot', 'pass', 'defense', 'tech'];
const TEAM_STATS = ['goals', 'shots', 'onTarget', 'passes', 'passesDone', 'steals', 'hits', 'knockdowns', 'specials', 'saves', 'perfectDodges', 'clashWins', 'possessionTicks'];
const PLAYER_REC = ['goals', 'assists', 'shots', 'passes', 'steals', 'hits', 'knockdowns', 'saves', 'perfectDodges', 'clashWins'];
const SLOT_ROLE = { GK: 'GK', DF: 'DF', MF: 'MF', FW1: 'FW', FW2: 'FW' };
const HEX = /^#[0-9A-Fa-f]{6}$/;
const EPS = 1e-6;

/** 값마다 형을 보는 작은 검사기. 실패할 때만 글을 만든다. */
function makeChecker(out) {
  const fail = (path, v, what) => { out.push(`${path} = ${short(v)} — ${what}`); return false; };
  return {
    out,
    fail,
    num: (path, v) => isNum(v) || fail(path, v, '유한한 수가 아님'),
    numMin: (path, v, lo) => (isNum(v) && v >= lo - EPS) || fail(path, v, `${lo} 이상의 수가 아님`),
    range: (path, v, lo, hi) => (isNum(v) && v >= lo - EPS && v <= hi + EPS) || fail(path, v, `${lo}…${hi} 의 수가 아님`),
    int: (path, v, lo = -Infinity, hi = Infinity) => (isInt(v) && v >= lo && v <= hi) || fail(path, v, `정수 ${lo === -Infinity ? '' : lo}…${hi === Infinity ? '' : hi} 가 아님`),
    bool: (path, v) => typeof v === 'boolean' || fail(path, v, '불리언이 아님'),
    str: (path, v) => (typeof v === 'string' && v.length > 0) || fail(path, v, '문자열이 아님'),
    strOrNull: (path, v) => v === null || (typeof v === 'string' && v.length > 0) || fail(path, v, '문자열 또는 null 이 아님'),
    oneOf: (path, v, list) => list.includes(v) || fail(path, v, `${list.join('|')} 중 하나가 아님`),
    obj: (path, v) => isObj(v) || fail(path, v, '객체가 아님'),
    arr: (path, v, len) => (Array.isArray(v) && (len === undefined || v.length === len)) || fail(path, v, len === undefined ? '배열이 아님' : `길이 ${len} 배열이 아님`),
    pid: (path, v) => (isInt(v) && v >= -1 && v <= 9) || fail(path, v, '선수 id(−1…9)가 아님'),
    pidReq: (path, v) => (isInt(v) && v >= 0 && v <= 9) || fail(path, v, '선수 id(0…9)가 아님'),
    team: (path, v) => v === 0 || v === 1 || fail(path, v, '0|1 이 아님'),
    hex: (path, v) => (typeof v === 'string' && HEX.test(v)) || fail(path, v, "'#RRGGBB' 가 아님"),
    xyz: (path, o) => {
      if (!isObj(o)) return fail(path, o, '{x,y,z} 객체가 아님');
      return ['x', 'y', 'z'].every((k) => isNum(o[k]) || fail(`${path}.${k}`, o[k], '유한한 수가 아님'));
    },
    nums: (path, o, keys) => { for (const k of keys) if (!isNum(o[k])) fail(`${path}.${k}`, o[k], '유한한 수가 아님'); },
    ints: (path, o, keys, lo = 0) => { for (const k of keys) if (!isInt(o[k]) || o[k] < lo) fail(`${path}.${k}`, o[k], `${lo} 이상 정수가 아님`); },
  };
}

function checkTop(K, m) {
  const B = BALANCE;
  K.int('v', m.v, 1, 1);
  K.int('tick', m.tick, 0);
  K.int('simTick', m.simTick, 0);
  if (isInt(m.tick) && isInt(m.simTick) && m.simTick > m.tick) K.fail('simTick', m.simTick, `tick(${m.tick}) 보다 큼`);
  K.oneOf('phase', m.phase, PHASES);
  K.int('phaseTick', m.phaseTick, 0);
  K.int('phaseLen', m.phaseLen, -1);
  K.oneOf('period', m.period, [1, 2, 3]);
  if (K.obj('clock', m.clock)) {
    K.numMin('clock.ticks', m.clock.ticks, 0);
    K.int('clock.limit', m.clock.limit, 0);
    K.bool('clock.running', m.clock.running);
    K.int('clock.buzzer', m.clock.buzzer, 0, B.match.buzzer.maxExtendTicks);
    if (m.clock.last !== undefined || !isMock(m)) {                                       // POLISH_SPEC 9.3: 마지막 공격
      K.oneOf('clock.last', m.clock.last, [-1, 0, 1]);
      K.bool('clock.lastUsed', m.clock.lastUsed);
      K.bool('clock.buzzed', m.clock.buzzed);
    }
    if (m.period === 3 && m.clock.limit !== 0) K.fail('clock.limit', m.clock.limit, '골든골(period 3)은 0 이어야 함');
  }
  if (K.arr('score', m.score, 2)) { K.int('score[0]', m.score[0], 0); K.int('score[1]', m.score[1], 0); }
  K.team('kickoffTeam', m.kickoffTeam);
  if (K.obj('golden', m.golden)) { K.int('golden.ticks', m.golden.ticks, 0); K.oneOf('golden.stage', m.golden.stage, [0, 1, 2, 3, 4]); }
  if (K.arr('cutinSeen', m.cutinSeen)) {
    m.cutinSeen.forEach((id, i) => K.str(`cutinSeen[${i}]`, id));
    if (new Set(m.cutinSeen).size !== m.cutinSeen.length) K.fail('cutinSeen', m.cutinSeen, '중복이 있음');
  }
  if (K.obj('rng', m.rng)) {
    for (const k of ['sim', 'ai', 'cos']) {
      const r = m.rng[k];
      if (!isObj(r) || !isInt(r.s) || r.s < 0 || r.s > 0xFFFFFFFF) K.fail(`rng.${k}`, r, '{ s: 32비트 부호 없는 정수 } 가 아님');
    }
  }
  K.arr('events', m.events);
  if (m.protect !== null) {
    if (K.obj('protect', m.protect)) {
      K.team('protect.team', m.protect.team);
      K.numMin('protect.t', m.protect.t, 0);
      K.pidReq('protect.taker', m.protect.taker);
    }
  }
  if (m.phase === 'ended' && m.result === null) K.fail('result', m.result, "phase 가 'ended' 인데 result 가 없음");
  if (m.result !== null && K.obj('result', m.result)) {
    const r = m.result;
    K.oneOf('result.winner', r.winner, [-1, 0, 1]);
    if (K.arr('result.score', r.score, 2)) { K.int('result.score[0]', r.score[0], 0); K.int('result.score[1]', r.score[1], 0); }
    K.bool('result.golden', r.golden);
    K.pid('result.mvp', r.mvp);
    K.int('result.ticks', r.ticks, 0);
  }
  if (m.goal !== null && K.obj('goal', m.goal)) {
    const g = m.goal;
    K.team('goal.team', g.team);
    K.pid('goal.scorer', g.scorer);
    K.pid('goal.assist', g.assist);
    K.bool('goal.own', g.own);
    K.strOrNull('goal.special', g.special);
    K.int('goal.tick', g.tick, 0);
    K.nums('goal', g, ['x', 'y', 'z']);
    K.int('goal.replayTicks', g.replayTicks, 0);
  }
}

function checkCfg(K, cfg, mock) {
  if (!K.obj('cfg', cfg)) return;
  for (const side of ['home', 'away']) {
    const t = cfg[side];
    if (!K.obj(`cfg.${side}`, t)) continue;
    K.str(`cfg.${side}.id`, t.id);
    if (K.arr(`cfg.${side}.slots`, t.slots, 5)) {
      t.slots.forEach((s, i) => {
        if (!isObj(s) || s.slot !== SLOTS[i] || s.role !== SLOT_ROLE[SLOTS[i]] || (typeof s.heroId !== 'string' && !(s.heroId === null && isObj(s.def)))) K.fail(`cfg.${side}.slots[${i}]`, s, `{ slot:'${SLOTS[i]}', role, heroId } 가 아님`);
      });
    }
  }
  K.str('cfg.pitch', cfg.pitch);
  if (dataReady() && typeof cfg.pitch === 'string') { try { getPitch(cfg.pitch); } catch { K.fail('cfg.pitch', cfg.pitch, '없는 경기장'); } }
  K.int('cfg.halfTicks', cfg.halfTicks, 1);
  if (K.arr('cfg.difficulty', cfg.difficulty, 2)) cfg.difficulty.forEach((d, i) => K.oneOf(`cfg.difficulty[${i}]`, d, DIFFICULTIES));
  if (!isInt(cfg.seed) || cfg.seed < 0 || cfg.seed > 0xFFFFFFFF) K.fail('cfg.seed', cfg.seed, '32비트 정수가 아님');
  K.arr('cfg.humans', cfg.humans);
  K.str('cfg.mode', cfg.mode);
  if (K.obj('cfg.options', cfg.options)) {
    K.num('cfg.options.kiSpeed', cfg.options.kiSpeed);
    K.oneOf('cfg.options.replay', cfg.options.replay, ['off', 'goal', 'goalSave']);
    if (cfg.options.saveReplay !== undefined || !mock) K.bool('cfg.options.saveReplay', cfg.options.saveReplay);
    if (cfg.options.recvAssist !== undefined || !mock) K.oneOf('cfg.options.recvAssist', cfg.options.recvAssist, RECV_ASSISTS);
    if (cfg.options.flightSlow !== undefined || !mock) K.oneOf('cfg.options.flightSlow', cfg.options.flightSlow, FLIGHT_SLOWS);
    if (cfg.options.drama !== undefined || !mock) {                                       // POLISH_SPEC 9.1: 참 · 거짓 · 켤 토막의 목록
      const d = cfg.options.drama;
      if (typeof d !== 'boolean' && !(Array.isArray(d) && d.every((k) => BALANCE.drama[k] && typeof BALANCE.drama[k].on === 'boolean'))) K.fail('cfg.options.drama', d, 'boolean 이나 BALANCE.drama 의 토막 이름들이 아님');
    }
    if (cfg.options.foeStyle !== undefined) K.oneOf('cfg.options.foeStyle', cfg.options.foeStyle, FOE_STYLES);
  }
  K.bool('cfg.headless', cfg.headless);
  K.bool('cfg.debug', cfg.debug);
}

/** 그림 시험용 가짜 경기(src/dev/mockmatch.js)인가 — sim 이 만든 경기에만 core 가 있다. 가짜 경기는 PLAY3 의 새 칸을 아직 채우지 않아도 된다. */
function isMock(m) { return !isObj(m.core); }

function checkHint(K, path, h, mock) {
  if (!K.obj(path, h)) return;
  K.oneOf(`${path}.a`, h.a, HINT_A);
  K.oneOf(`${path}.b`, h.b, HINT_B);
  K.oneOf(`${path}.c`, h.c, HINT_C);
  // SHOP_SPEC 4.4: 'ab' 과 hint.ab(이름표가 있는 드리블 기술의 id)는 늘 함께 있다
  if (h.c === 'ab' ? !(abilityOf(h.ab) || {}).tag : h.ab != null) K.fail(`${path}.ab`, h.ab, h.c === 'ab' ? '이름표가 있는 기술의 id 여야 함' : "c 가 'ab' 이 아닐 때는 없어야 함");
  K.oneOf(`${path}.s`, h.s, HINT_S);
  K.bool(`${path}.ult`, h.ult);
  K.bool(`${path}.sw`, h.sw);
  K.strOrNull(`${path}.sId`, h.sId);
  // PLAY3 4.2
  if (mock && h.passTo === undefined) return;
  K.pid(`${path}.passTo`, h.passTo);
  K.oneOf(`${path}.rv`, h.rv, [0, 1]);
  K.oneOf(`${path}.tk`, h.tk, [0, 1, 2]);
  if (h.tkBy !== null) K.oneOf(`${path}.tkBy`, h.tkBy, TACKLE_HOW);
  if (h.tk !== 0 && h.tkBy === null) K.fail(`${path}.tkBy`, h.tkBy, 'tk 가 0 이 아니면 무엇이 닿는지 있어야 함');
  K.bool(`${path}.dOk`, h.dOk);
  if (h.dWhy !== null) K.oneOf(`${path}.dWhy`, h.dWhy, DENY_REASONS);
  K.nums(path, h, ['rvX', 'rvZ', 'dCost', 'dDist', 'hd', 'hdLo', 'hdHi']);
}

function checkTeam(K, m, ti) {
  const t = m.teams[ti];
  const p = `teams[${ti}]`;
  if (!K.obj(p, t)) return;
  K.str(`${p}.id`, t.id);
  K.str(`${p}.name`, t.name);
  K.str(`${p}.short`, t.short);
  if (K.obj(`${p}.colors`, t.colors)) for (const k of ['primary', 'secondary', 'accent']) K.hex(`${p}.colors.${k}`, t.colors[k]);
  if (t.dir !== (ti === 0 ? 1 : -1)) K.fail(`${p}.dir`, t.dir, `팀 ${ti} 은 ${ti === 0 ? '+1' : '−1'}`);
  const lo = ti * 5;
  if (!(t.captain === -1 || (isInt(t.captain) && t.captain >= lo && t.captain < lo + 5))) K.fail(`${p}.captain`, t.captain, `−1 또는 ${lo}…${lo + 4}`);
  K.strOrNull(`${p}.ultimate`, t.ultimate);
  K.int(`${p}.human`, t.human, -1);
  if (t.human === -1) {
    if (t.ctrl !== -1) K.fail(`${p}.ctrl`, t.ctrl, 'AI 팀(human −1)은 −1');
    if (t.hint !== null) K.fail(`${p}.hint`, t.hint, 'AI 팀은 null (hint 는 사람 팀만)');
  } else if (isInt(t.human)) {
    if (!(isInt(t.ctrl) && t.ctrl >= lo && t.ctrl < lo + 5)) K.fail(`${p}.ctrl`, t.ctrl, `사람 팀은 ${lo}…${lo + 4}`);
    else if (Array.isArray(m.players) && m.players[t.ctrl] && m.players[t.ctrl].isGK) K.fail(`${p}.ctrl`, t.ctrl, '골키퍼는 조종 선수가 되지 않는다');
    if (t.hint !== null) checkHint(K, `${p}.hint`, t.hint, isMock(m));
  }
  K.numMin(`${p}.switchCd`, t.switchCd, 0);
  K.numMin(`${p}.autoSwitchCd`, t.autoSwitchCd, 0);
  K.bool(`${p}.hasBall`, t.hasBall);
  K.bool(`${p}.lastHadBall`, t.lastHadBall);
  if (K.obj(`${p}.stats`, t.stats)) K.ints(`${p}.stats`, t.stats, TEAM_STATS);
  K.obj(`${p}.ai`, t.ai);
  const cfgTeam = m.cfg && m.cfg[ti === 0 ? 'home' : 'away'];
  if (isObj(cfgTeam) && cfgTeam.id !== t.id) K.fail(`${p}.id`, t.id, `cfg.${ti === 0 ? 'home' : 'away'}.id(${cfgTeam.id}) 와 다름`);
}

function checkPlayerIdentity(K, m, p, i, path) {
  K.int(`${path}.id`, p.id, i, i);
  const team = i < 5 ? 0 : 1;
  if (p.team !== team) K.fail(`${path}.team`, p.team, `id ${i} 는 팀 ${team}`);
  const slot = SLOTS[i % 5];
  if (p.slot !== slot) K.fail(`${path}.slot`, p.slot, `'${slot}' 여야 함`);
  if (p.role !== SLOT_ROLE[slot]) K.fail(`${path}.role`, p.role, `칸 ${slot} 의 역할 '${SLOT_ROLE[slot]}'`);
  const def = m.cfg && isObj(m.cfg[team === 0 ? 'home' : 'away']) && (m.cfg[team === 0 ? 'home' : 'away'].slots || [])[i % 5] ? m.cfg[team === 0 ? 'home' : 'away'].slots[i % 5].def : null;
  if (!def && K.str(`${path}.heroId`, p.heroId) && dataReady()) { try { getHero(p.heroId); } catch { K.fail(`${path}.heroId`, p.heroId, '없는 영웅'); } }
  const cfgTeam = m.cfg && m.cfg[team === 0 ? 'home' : 'away'];
  if (isObj(cfgTeam) && Array.isArray(cfgTeam.slots) && cfgTeam.slots[i % 5] && cfgTeam.slots[i % 5].heroId !== p.heroId) {
    K.fail(`${path}.heroId`, p.heroId, `cfg 의 칸(${cfgTeam.slots[i % 5].heroId})과 다름`);
  }
  if (p.isGK !== (slot === 'GK')) K.fail(`${path}.isGK`, p.isGK, `칸 ${slot}`);
  K.bool(`${path}.isCaptain`, p.isCaptain);
  const tm = Array.isArray(m.teams) ? m.teams[team] : null;
  if (isObj(tm) && typeof p.isCaptain === 'boolean' && p.isCaptain !== (tm.captain === i)) K.fail(`${path}.isCaptain`, p.isCaptain, `teams[${team}].captain(${tm.captain}) 과 맞지 않음`);
  if (K.obj(`${path}.stats`, p.stats)) for (const k of PLAYER_STATS) (def ? K.range : K.int)(`${path}.stats.${k}`, p.stats[k], 1, 10);
  if (K.obj(`${path}.d`, p.d)) {
    const d = p.d;
    if (!(isNum(d.height) && d.height > 0)) K.fail(`${path}.d.height`, d.height, '양수가 아님');
    if (def && isNum(d.build)) K.range(`${path}.d.build`, d.build, 0.8, 1.3); else K.oneOf(`${path}.d.build`, d.build, BUILDS);
    K.oneOf(`${path}.d.atkStyle`, d.atkStyle, ATK_STYLES);
    if (!(isNum(d.runSpeed) && d.runSpeed > 0)) K.fail(`${path}.d.runSpeed`, d.runSpeed, '양수가 아님');
    if (!(isNum(d.sprintSpeed) && d.sprintSpeed > 0)) K.fail(`${path}.d.sprintSpeed`, d.sprintSpeed, '양수가 아님');
    if (K.obj(`${path}.d.sp`, d.sp)) for (const k of KINDS) K.strOrNull(`${path}.d.sp.${k}`, d.sp[k]);
  }
}

function checkPlayerMotion(K, p, path) {
  K.nums(path, p, ['x', 'y', 'z', 'vx', 'vy', 'vz', 'yaw', 'px', 'py', 'pz', 'pyaw', 'moveX', 'moveZ']);
  const F = BALANCE.field;
  if (isNum(p.x) && Math.abs(p.x) > F.halfLength + F.goal.depth + 2) K.fail(`${path}.x`, p.x, '경기장 밖');
  if (isNum(p.z) && Math.abs(p.z) > F.halfWidth + 2) K.fail(`${path}.z`, p.z, '경기장 밖');
  if (isNum(p.y) && (p.y < -0.05 || p.y > 40)) K.fail(`${path}.y`, p.y, '발 높이가 0…40 밖');
  K.bool(`${path}.tp`, p.tp);
  K.bool(`${path}.grounded`, p.grounded);
  K.numMin(`${path}.speed`, p.speed, 0);
  if (isNum(p.moveX) && isNum(p.moveZ)) {
    const len = Math.hypot(p.moveX, p.moveZ);
    if (len !== 0 && Math.abs(len - 1) > 1e-3) K.fail(`${path}.moveX/moveZ`, [p.moveX, p.moveZ], '단위 벡터 또는 0,0 이 아님');
  }
  K.bool(`${path}.sprinting`, p.sprinting);
  K.range(`${path}.stride`, p.stride, 0, 1);
  K.numMin(`${path}.cutback`, p.cutback, 0);
  K.bool(`${path}.scripted`, p.scripted);
}

function checkPlayerState(K, p, path) {
  if (!K.oneOf(`${path}.state`, p.state, STATES)) return;
  const subs = STATE_SUBS[p.state];
  if (!subs.includes(p.sub)) K.fail(`${path}.sub`, p.sub, `${p.state} 의 sub 는 ${subs.map((s) => (s === null ? 'null' : s)).join('|')}`);
  K.numMin(`${path}.stateTick`, p.stateTick, 0);
  K.numMin(`${path}.stateLen`, p.stateLen, 0);
  if (STATES_NO_ACT.includes(p.state)) { if (p.act !== null) K.fail(`${path}.act`, p.act, `${p.state} 의 act 는 null`); }
  else if (!isObj(p.act)) K.fail(`${path}.act`, p.act, `${p.state} 의 act 는 객체`);
  if (GK_ONLY_STATES.includes(p.state) && !p.isGK) K.fail(`${path}.state`, p.state, '골키퍼만 들어가는 상태');
  if (p.state === 'special' && isObj(p.act)) {
    const a = p.act;
    K.str(`${path}.act.id`, a.id);
    if (dataReady() && typeof a.id === 'string') { try { getSpecial(a.id); } catch { K.fail(`${path}.act.id`, a.id, '없는 필살기'); } }
    K.oneOf(`${path}.act.stage`, a.stage, ['windup', 'active', 'recovery']);
    K.bool(`${path}.act.inv`, a.inv);
  }
}

function checkPlayerRest(K, p, path) {
  const B = BALANCE;
  K.range(`${path}.ts`, p.ts, 0, 1);
  K.int(`${path}.hitStop`, p.hitStop, 0);
  K.bool(`${path}.inv`, p.inv);
  K.numMin(`${path}.invuln`, p.invuln, 0);
  K.range(`${path}.poise`, p.poise, 0, B.combat.poise.max[1]);
  K.numMin(`${path}.poiseDelay`, p.poiseDelay, 0);
  K.int(`${path}.chain`, p.chain, 0, 3);
  K.num(`${path}.chainExpire`, p.chainExpire);
  K.int(`${path}.combo`, p.combo, 0);
  K.pid(`${path}.comboTarget`, p.comboTarget);
  K.num(`${path}.comboExpire`, p.comboExpire);
  K.int(`${path}.juggle`, p.juggle, 0);
  for (const k of ['counter', 'burst', 'cdDodge', 'cdSpin', 'staminaDelay', 'reacq']) K.numMin(`${path}.${k}`, p[k], 0);
  K.pid(`${path}.lastHitBy`, p.lastHitBy);
  K.int(`${path}.lastHitTick`, p.lastHitTick, -1);
  K.range(`${path}.ki`, p.ki, 0, B.ki.max);
  K.range(`${path}.stamina`, p.stamina, 0, B.player.stamina.max);
  K.bool(`${path}.exhausted`, p.exhausted);
  K.bool(`${path}.hasBall`, p.hasBall);
  K.int(`${path}.ctrl`, p.ctrl, -1);
  if (K.obj(`${path}.cmd`, p.cmd)) {
    const c = p.cmd;
    K.nums(`${path}.cmd`, c, ['mx', 'mz']);
    for (const k of ['a', 'b', 'c', 's', 'ult', 'sprint', 'switch']) K.bool(`${path}.cmd.${k}`, c[k]);
  }
  K.int(`${path}.prev`, p.prev, 0, 127);
  if (K.obj(`${path}.hold`, p.hold)) K.ints(`${path}.hold`, p.hold, ['a', 'b', 'c', 's']);
  if (K.obj(`${path}.buf`, p.buf)) for (const k of ['a', 'b', 'c', 's', 'ult']) K.numMin(`${path}.buf.${k}`, p.buf[k], 0);
  K.nums(path, p, ['aimX', 'aimZ']);
  if (K.obj(`${path}.rec`, p.rec)) K.ints(`${path}.rec`, p.rec, PLAYER_REC);
  K.obj(`${path}.ai`, p.ai);
  // football-2 0단계 C 상태 칸
  K.int(`${path}.protect`, p.protect, 0);
  if (K.int(`${path}.pf`, p.pf, 0) && K.int(`${path}.pt`, p.pt, 0) && p.pt < p.pf) K.fail(`${path}.pt`, p.pt, `pf(${p.pf}) 보다 작음`);
  K.oneOf(`${path}.shield`, p.shield, [0, 1]);
  K.oneOf(`${path}.call`, p.call, [0, 1, 2]);
}

function checkPlayers(K, m) {
  if (!K.arr('players', m.players, 10)) return;
  let owners = 0;
  m.players.forEach((p, i) => {
    const path = `players[${i}]`;
    if (!K.obj(path, p)) return;
    checkPlayerIdentity(K, m, p, i, path);
    checkPlayerMotion(K, p, path);
    checkPlayerState(K, p, path);
    checkPlayerRest(K, p, path);
    if (p.hasBall === true) owners += 1;
    const tm = Array.isArray(m.teams) ? m.teams[p.team] : null;
    if (isObj(tm) && isInt(p.ctrl)) {
      const controlled = tm.ctrl === i;
      if (controlled && p.ctrl !== tm.human) K.fail(`${path}.ctrl`, p.ctrl, `teams[${p.team}].ctrl 이 이 선수 — human(${tm.human}) 이어야 함`);
      if (!controlled && p.ctrl !== -1) K.fail(`${path}.ctrl`, p.ctrl, `teams[${p.team}].ctrl(${tm.ctrl}) 이 아닌 선수는 −1`);
    }
  });
  if (owners > 1) K.fail('players[*].hasBall', owners, '공을 가진 선수가 둘 이상');
}

function checkShot(K, s) {
  if (!K.obj('ball.shot', s)) return;
  K.pidReq('ball.shot.by', s.by);
  K.team('ball.shot.team', s.team);
  K.oneOf('ball.shot.kind', s.kind, SHOT_KINDS);
  K.range('ball.shot.charge', s.charge, 0, 1);
  for (const k of ['perfect', 'over', 'onTarget']) K.bool(`ball.shot.${k}`, s[k]);
  K.numMin('ball.shot.speed', s.speed, 0);
  K.int('ball.shot.tick', s.tick, 0);
  K.numMin('ball.shot.after', s.after, 0);
  if (s.style !== null) K.oneOf('ball.shot.style', s.style, SHOT_STYLES.split('|'));
  K.bool('ball.shot.knuckle', s.knuckle);
  K.range('ball.shot.wobble', s.wobble, 0, 1);
  if (s.rebound) K.oneOf('ball.shot.rebound', s.rebound, REBOUNDS);                       // POLISH_SPEC 9.2: 없거나 '' · null 이면 튀어나온 공이 아니다
  if (s.why) K.oneOf('ball.shot.why', s.why, MISS_WHYS);
}

function checkSpecialBall(K, sp) {
  if (!K.obj('ball.sp', sp)) return;
  if (K.str('ball.sp.id', sp.id) && dataReady()) { try { getSpecial(sp.id); } catch { K.fail('ball.sp.id', sp.id, '없는 필살기'); } }
  K.pidReq('ball.sp.by', sp.by);
  K.team('ball.sp.team', sp.team);
  K.oneOf('ball.sp.archetype', sp.archetype, ARCHETYPES.shot);
  K.oneOf('ball.sp.element', sp.element, ELEMENTS);
  K.bool('ball.sp.ultimate', sp.ultimate);
  K.oneOf('ball.sp.stage', sp.stage, SP_STAGES);
  K.numMin('ball.sp.t', sp.t, 0);
  K.numMin('ball.sp.dur', sp.dur, 0);
  K.range('ball.sp.s', sp.s, 0, 1);
  K.num('ball.sp.power', sp.power);
  K.num('ball.sp.power0', sp.power0);
  K.xyz('ball.sp.p0', sp.p0);
  K.xyz('ball.sp.target', sp.target);
  K.obj('ball.sp.aux', sp.aux);
}

function checkBall(K, m) {
  const b = m.ball;
  if (!K.obj('ball', b)) return;
  const F = BALANCE.field;
  K.nums('ball', b, ['x', 'y', 'z', 'vx', 'vy', 'vz', 'wx', 'wy', 'wz', 'px', 'py', 'pz']);
  if (isNum(b.x) && Math.abs(b.x) > F.halfLength + F.goal.depth + 1) K.fail('ball.x', b.x, '경기장 밖');
  if (isNum(b.z) && Math.abs(b.z) > F.halfWidth + 1) K.fail('ball.z', b.z, '경기장 밖');
  if (isNum(b.y) && (b.y < -0.05 || b.y > 80)) K.fail('ball.y', b.y, '높이가 0…80 밖');
  K.bool('ball.tp', b.tp);
  if (!(isNum(b.r) && b.r > 0)) K.fail('ball.r', b.r, '양수가 아님');
  if (!(isNum(b.scale) && b.scale > 0)) K.fail('ball.scale', b.scale, '양수가 아님');
  K.bool('ball.hidden', b.hidden);
  K.oneOf('ball.mode', b.mode, BALL_MODES);
  K.pid('ball.owner', b.owner);
  const owned = b.mode === 'owned' || b.mode === 'held';
  if (owned && !(isInt(b.owner) && b.owner >= 0)) K.fail('ball.owner', b.owner, `mode '${b.mode}' 인데 주인이 없음`);
  if (!owned && b.owner !== -1) K.fail('ball.owner', b.owner, `mode '${b.mode}' 는 주인이 −1`);
  const players = Array.isArray(m.players) ? m.players : [];
  if (b.mode === 'held' && players[b.owner] && !players[b.owner].isGK) K.fail('ball.owner', b.owner, "mode 'held' 는 골키퍼만");
  players.forEach((p, i) => {
    if (isObj(p) && typeof p.hasBall === 'boolean' && p.hasBall !== (b.owner === i && owned)) {
      K.fail(`players[${i}].hasBall`, p.hasBall, `ball.owner(${b.owner}) · mode(${b.mode}) 와 맞지 않음`);
    }
  });
  if (Array.isArray(m.teams)) {
    const ownerTeam = owned && players[b.owner] ? players[b.owner].team : -1;
    m.teams.forEach((t, ti) => {
      if (isObj(t) && typeof t.hasBall === 'boolean' && t.hasBall !== (ownerTeam === ti)) K.fail(`teams[${ti}].hasBall`, t.hasBall, `공 주인의 팀(${ownerTeam}) 과 맞지 않음`);
    });
    if (isObj(m.teams[0]) && isObj(m.teams[1]) && m.teams[0].lastHadBall === true && m.teams[1].lastHadBall === true) K.fail('teams[*].lastHadBall', true, '두 팀 모두 참');
  }
  K.pid('ball.lastTouch', b.lastTouch);
  K.oneOf('ball.lastTouchTeam', b.lastTouchTeam, [-1, 0, 1]);
  K.int('ball.lastTouchTick', b.lastTouchTick, -1);
  if (b.pass !== null && K.obj('ball.pass', b.pass)) {
    K.pidReq('ball.pass.from', b.pass.from);
    K.pid('ball.pass.to', b.pass.to);
    K.str('ball.pass.kind', b.pass.kind);
    K.int('ball.pass.tick', b.pass.tick, 0);
    K.nums('ball.pass', b.pass, ['kickX', 'kickZ']);
    K.int('ball.pass.kickTick', b.pass.kickTick, 0);
  }
  if (b.wob !== null && K.obj('ball.wob', b.wob)) K.nums('ball.wob', b.wob, ['t0', 'A0', 'p1', 'p2', 'p3']);
  K.numMin('ball.settle', b.settle, 0);
  if (b.shot !== null) checkShot(K, b.shot);
  if (b.sp !== null) checkSpecialBall(K, b.sp);
  if ((b.mode === 'special') !== (b.sp !== null && b.sp !== undefined)) K.fail('ball.sp', b.sp, `mode '${b.mode}' 와 맞지 않음 (sp 는 mode 'special' 인 동안만)`);
  K.bool('ball.grounded', b.grounded);
  K.bool('ball.rolling', b.rolling);
  K.int('ball.bounces', b.bounces, 0);
  K.numMin('ball.exposed', b.exposed, 0);
  K.range('ball.ts', b.ts, 0, 1);
  K.int('ball.hitStop', b.hitStop, 0);
  K.numMin('ball.noTouch', b.noTouch, 0);
  K.oneOf('ball.inGoal', b.inGoal, [-1, 0, 1]);
}

function checkEnts(K, m) {
  if (!K.arr('ents', m.ents)) return;
  K.int('entSeq', m.entSeq, 0);
  const seen = new Set();
  m.ents.forEach((e, i) => {
    const p = `ents[${i}]`;
    if (!K.obj(p, e)) return;
    if (K.int(`${p}.id`, e.id, 0)) {
      if (seen.has(e.id)) K.fail(`${p}.id`, e.id, '같은 번호의 개체가 둘');
      seen.add(e.id);
      if (isInt(m.entSeq) && e.id >= m.entSeq) K.fail(`${p}.id`, e.id, `entSeq(${m.entSeq}) 보다 작아야 함`);
    }
    K.str(`${p}.type`, e.type);
    K.pid(`${p}.owner`, e.owner);
    K.team(`${p}.team`, e.team);
    for (const k of ['specialId', 'element', 'summon']) K.strOrNull(`${p}.${k}`, e[k]);
    K.nums(p, e, ['x', 'y', 'z', 'px', 'py', 'pz', 'yaw']);
    for (const k of ['sx', 'sy', 'sz', 't', 'life']) K.numMin(`${p}.${k}`, e[k], 0);
    if (K.obj(`${p}.data`, e.data) && e.type === 'wall') {
      // PLAY3 2.8: 벽이 다가간 거리 adv 와 나아가는 방향 (ax, az)
      for (const k of ['adv', 'ax', 'az']) if (e.data[k] !== undefined) K.num(`${p}.data.${k}`, e.data[k]);
    }
  });
}

function checkHazards(K, m) {
  if (!K.arr('hazards', m.hazards)) return;
  let defs = null;
  if (dataReady() && m.cfg && typeof m.cfg.pitch === 'string') { try { defs = getPitch(m.cfg.pitch).hazards; } catch { defs = null; } }
  if (defs && defs.length !== m.hazards.length) K.fail('hazards', m.hazards.length, `경기장 ${m.cfg.pitch} 의 해저드 수(${defs.length})와 다름`);
  m.hazards.forEach((h, i) => {
    const p = `hazards[${i}]`;
    if (!K.obj(p, h)) return;
    K.oneOf(`${p}.type`, h.type, HAZARD_TYPES);
    if (defs && defs[i] && defs[i].type !== h.type) K.fail(`${p}.type`, h.type, `경기장의 ${i}번째 해저드는 ${defs[i].type}`);
    K.int(`${p}.idx`, h.idx, i, i);
    K.oneOf(`${p}.stage`, h.stage, HAZARD_STAGES);
    if (HAZARD_PASSIVE.includes(h.type) && h.stage !== 'active' && h.stage !== 'off') K.fail(`${p}.stage`, h.stage, `늘 켜진 해저드(${h.type})는 'active' (꺼졌으면 'off')`);
    K.nums(p, h, ['t', 'next', 'x', 'z', 'dx', 'dz']);
    K.numMin(`${p}.r`, h.r, 0);
    K.int(`${p}.n`, h.n, 0);
  });
}

function checkCine(K, path, c) {
  if (!K.obj(path, c)) return;
  K.oneOf(`${path}.kind`, c.kind, CINE_KINDS);
  K.int(`${path}.t`, c.t, 0);
  K.int(`${path}.len`, c.len, 0);
  K.pid(`${path}.by`, c.by);
  K.team(`${path}.team`, c.team);
  K.strOrNull(`${path}.specialId`, c.specialId);
  K.int(`${path}.order`, c.order, 0);
  K.int(`${path}.chainLen`, c.chainLen, 0);
  K.nums(path, c, ['aimX', 'aimZ']);
  K.obj(`${path}.data`, c.data);
}

function checkTime(K, m) {
  const t = m.time;
  if (K.obj('time', t)) {
    K.int('time.hitStop', t.hitStop, 0);
    K.range('time.scale', t.scale, 0, 1);
    K.range('time.vis', t.vis, 0, 1);
    K.int('time.heavySlowCd', t.heavySlowCd, 0);
    if (K.arr('time.slows', t.slows)) {
      t.slows.forEach((s, i) => {
        const p = `time.slows[${i}]`;
        if (!K.obj(p, s)) return;
        K.range(`${p}.scale`, s.scale, 0, 1);
        K.numMin(`${p}.ticks`, s.ticks, 0);
        K.str(`${p}.tag`, s.tag);
        K.pid(`${p}.except`, s.except);
      });
    }
  }
  if (m.cine !== null) checkCine(K, 'cine', m.cine);
  if (K.arr('cineQ', m.cineQ)) m.cineQ.forEach((c, i) => checkCine(K, `cineQ[${i}]`, c));
}

function checkPromptClash(K, m) {
  const pr = m.prompt;
  if (pr !== null && K.obj('prompt', pr)) {
    K.team('prompt.team', pr.team);
    if (K.pidReq('prompt.gk', pr.gk) && (pr.gk % 5 !== 0 || (pr.team === 0) !== (pr.gk < 5))) K.fail('prompt.gk', pr.gk, `팀 ${pr.team} 의 골키퍼가 아님`);
    K.oneOf('prompt.kind', pr.kind, PROMPT_KINDS);
    K.pid('prompt.by', pr.by);
    K.strOrNull('prompt.shotId', pr.shotId);
    K.int('prompt.start', pr.start, 0);
    K.int('prompt.ideal', pr.ideal, 0);
    K.int('prompt.pressed', pr.pressed, -1);
    if (pr.grade !== null) K.oneOf('prompt.grade', pr.grade, PROMPT_GRADES);
    K.bool('prompt.slow', pr.slow);
    if (pr.lock !== undefined) K.bool('prompt.lock', pr.lock);   // 딱 맞는 순간을 고정함 (PLAY3 2.8)
  }
  const c = m.clash;
  if (c !== null && K.obj('clash', c)) {
    const max = BALANCE.special.clash.mashMax;
    K.oneOf('clash.stage', c.stage, CLASH_STAGES);
    K.pidReq('clash.shooter', c.shooter);
    K.pidReq('clash.gk', c.gk);
    K.str('clash.shotId', c.shotId);
    K.strOrNull('clash.saveId', c.saveId);
    K.int('clash.t', c.t, 0);
    K.int('clash.len', c.len, 0);
    K.int('clash.split', c.split, 0);
    if (K.arr('clash.mash', c.mash, 2)) { K.int('clash.mash[0]', c.mash[0], 0, max); K.int('clash.mash[1]', c.mash[1], 0, max); }
    K.range('clash.bar', c.bar, -1, 1);
    if (c.start !== undefined) { K.range('clash.start', c.start, -1, 1); K.int('clash.end', c.end, 0); K.int('clash.worn', c.worn, 0); }   // 힘겨루기의 막대 (specials/tug.js)
    if (c.result !== null) K.oneOf('clash.result', c.result, CLASH_RESULTS);
    if (c.delta !== null) K.num('clash.delta', c.delta);
    if (c.result === null && c.delta !== null) K.fail('clash.delta', c.delta, 'result 가 정해지기 전에는 null (화면이 알면 안 된다)');
  }
}

/**
 * 값 전체가 JSON 으로 그대로 오가는지 본다: undefined · NaN · Infinity · 함수 · Map/Set · 형식 배열 · 클래스 인스턴스 · 순환 참조,
 * 그리고 cfg 밖에서는 얼린 객체(데이터 객체의 참조)와 두 곳에서 가리키는 객체(JSON 을 거치면 갈라진다).
 * `<root>.cfg` 아래는 8.1절대로 ResolvedTeam(얼린 데이터)을 담고 만든 뒤 바뀌지 않으므로 얼림 · 겹침은 보지 않는다.
 */
export function checkSerializable(value, root = 'match', limit = 50) {
  const out = [];
  const seen = new Set();     // cfg 밖에서 이미 본 객체 (겹친 참조 찾기)
  const stack = new Set();    // 지금 내려온 길 (순환 찾기)
  const relaxedRoot = `${root}.cfg`;
  const walk = (v, path, relaxed) => {
    if (out.length >= limit) return;
    const t = typeof v;
    if (v === null || t === 'string' || t === 'boolean') return;
    if (t === 'number') { if (!Number.isFinite(v)) out.push(`${path} = ${v} — NaN/Infinity 는 담지 않는다`); return; }
    if (t === 'undefined') { out.push(`${path} = undefined — 칸을 지우거나 null 을 쓴다`); return; }
    if (t !== 'object') { out.push(`${path} 가 ${t} — 평범한 데이터만 담는다`); return; }
    if (stack.has(v)) { out.push(`${path} — 순환 참조`); return; }
    if (!relaxed) {
      if (seen.has(v)) { out.push(`${path} — 같은 객체를 두 곳에서 가리킨다 (JSON 을 거치면 갈라진다)`); return; }
      seen.add(v);
      if (Object.isFrozen(v)) out.push(`${path} — 얼린 객체 (데이터 객체의 참조는 담지 않는다)`);
    }
    const proto = Object.getPrototypeOf(v);
    if (!Array.isArray(v) && proto !== Object.prototype && proto !== null) {
      out.push(`${path} — ${(v.constructor && v.constructor.name) || '클래스'} 인스턴스 (평범한 객체 · 배열만)`);
      return;
    }
    stack.add(v);
    if (Array.isArray(v)) for (let i = 0; i < v.length; i++) walk(v[i], `${path}[${i}]`, relaxed);
    else for (const k of Object.keys(v)) { const p = `${path}.${k}`; walk(v[k], p, relaxed || p === relaxedRoot); }
    stack.delete(v);
  };
  walk(value, root, false);
  return out;
}

/**
 * 4장의 칸 · 형 · 범위를 본다 (비면 정상).
 * opts.deep (기본 참): checkSerializable 로 ai · act · data 같은 자유 칸 속의 NaN · undefined 까지 본다.
 * opts.events (기본 거짓): match.events 의 사건마다 checkEvent 도 부른다.
 */
export function checkMatch(match, opts = {}) {
  const out = [];
  if (!isObj(match)) return ['match 가 객체가 아님'];
  const K = makeChecker(out);
  const steps = [checkTop, (k, m) => checkCfg(k, m.cfg, isMock(m)), checkPlayers, checkBall, checkEnts, checkHazards, checkTime, checkPromptClash];
  for (const fn of steps) {
    try { fn(K, match); } catch (e) { out.push(`검사 중 예외 (${fn.name || '단계'}): ${e && e.message}`); }
  }
  if (K.arr('teams', match.teams, 2)) for (let ti = 0; ti < 2; ti++) {
    try { checkTeam(K, match, ti); } catch (e) { out.push(`검사 중 예외 (teams[${ti}]): ${e && e.message}`); }
  }
  if (opts.deep !== false) for (const e of checkSerializable(match)) out.push(e);
  if (opts.events && Array.isArray(match.events)) {
    match.events.forEach((ev, i) => { for (const e of checkEvent(ev, match)) out.push(`events[${i}] ${e}`); });
  }
  return out;
}

// ── diffMatch ─────────────────────────────────────────────────────────────────

function sameLeaf(a, b) { return a === b || (typeof a === 'number' && typeof b === 'number' && Number.isNaN(a) && Number.isNaN(b)); }
function kindOf(v) { return v === null ? 'null' : Array.isArray(v) ? 'array' : typeof v; }
function keyPath(path, k) { return /^[A-Za-z_$][\w$]*$/.test(k) ? (path ? `${path}.${k}` : k) : `${path}[${JSON.stringify(k)}]`; }
function brief(v) {
  if (Array.isArray(v)) return `[배열 ${v.length}]`;
  if (v !== null && typeof v === 'object') return `{객체 ${Object.keys(v).length}칸}`;
  return v;
}

/** 두 상태의 다른 칸 → [{ path, a, b }] (앞에서부터 limit 개). 객체 · 배열은 안으로 들어가 잎의 값을 비교한다. */
export function diffMatch(a, b, limit = 20) {
  const out = [];
  const walk = (x, y, path) => {
    if (out.length >= limit) return;
    if (sameLeaf(x, y)) return;
    const kx = kindOf(x), ky = kindOf(y);
    if (kx !== ky || (kx !== 'object' && kx !== 'array')) { out.push({ path: path || '(전체)', a: brief(x), b: brief(y) }); return; }
    if (kx === 'array') {
      const n = Math.max(x.length, y.length);
      if (x.length !== y.length) out.push({ path: `${path}.length`, a: x.length, b: y.length });
      for (let i = 0; i < n && out.length < limit; i++) walk(x[i], y[i], `${path}[${i}]`);
      return;
    }
    const keys = Object.keys(x);
    for (const k of Object.keys(y)) if (!Object.prototype.hasOwnProperty.call(x, k)) keys.push(k);
    for (const k of keys) { if (out.length >= limit) return; walk(x[k], y[k], keyPath(path, k)); }
  };
  walk(a, b, '');
  return out;
}
