// src/data/enums.js — 이름 상수 (ARCHITECTURE 3.4절). 모두 얼려 둔다.
//# allFunctionsCalledOnLoad
// 3.4절의 상수에 더해, 4장 · 5.2절 · 9장에 흩어진 이름 목록을 같이 둔다(검사 도구와 렌더가 같은 목록을 쓰게).

const freezeList = (arr) => Object.freeze(arr.slice());

export const SLOTS = freezeList(['GK', 'DF', 'MF', 'FW1', 'FW2']);
export const ROLES = freezeList(['GK', 'DF', 'MF', 'FW']);
export const PHASES = freezeList(['intro', 'kickoff', 'play', 'goal', 'halftime', 'fulltime', 'ended']);
export const STATES = freezeList([
  'idle', 'move', 'charge', 'kick', 'aerial', 'strike', 'barge', 'slide', 'dodge', 'spin',
  'stagger', 'launched', 'down', 'getup', 'stun', 'special', 'gkDive', 'gkHold', 'emote', 'out',
]);
export const KINDS = freezeList(['shot', 'dribble', 'defense', 'save', 'ultimate']);
export const ARCHETYPES = Object.freeze({
  shot: freezeList(['blast', 'curve', 'drop', 'split', 'ground', 'zigzag', 'giant', 'vanish']),
  dribble: freezeList(['dash', 'whirl', 'blink', 'ride', 'clone']),
  defense: freezeList(['shock', 'rush', 'pull', 'wall', 'freeze']),
  save: freezeList(['wall', 'catch', 'punch', 'time']),
});
export const ELEMENTS = freezeList(['fire', 'water', 'wind', 'earth', 'thunder', 'light', 'dark', 'ice', 'steel', 'spirit']);
export const LAUNCHES = freezeList(['overhead', 'volley', 'spin', 'stomp', 'charge', 'heel', 'flying', 'header', 'skyfall', 'rapid', 'summon']);
export const GUARDS = freezeList(['palm', 'rampart', 'slash', 'vortex', 'roar', 'timestop']);
export const IMPACTS = freezeList(['flash', 'shock', 'crack', 'burst', 'freeze']);
export const CAMERAS = freezeList(['orbit', 'low', 'top', 'side', 'dolly']);
export const ATK_STYLES = freezeList(['fist', 'kick', 'sword', 'heavy', 'magic']);
export const DIFFICULTIES = freezeList(['easy', 'normal', 'hard', 'legend']);
export const QUALITIES = freezeList(['low', 'mid', 'high', 'ultra', 'auto']); // 17.1절. 'ultra' 는 GDD 16.3 에 없던 단계 (19장)
export const DEVICES = freezeList(['kb', 'pad0', 'pad1', 'pad2', 'pad3', 'touch', 'script']);

// 9장의 사건 이름 전부, 9장에 적힌 순서대로 (9.2 → 9.8)
export const EVENTS = freezeList([
  // 9.2 경기 흐름
  'phase', 'whistle', 'kickoff', 'clock', 'golden', 'dropBall', 'skip', 'matchEnd',
  // 9.3 공
  'kick', 'pass', 'passDone', 'shot', 'shotCharged', 'curve', 'trap', 'possession', 'loose',
  'ballBounce', 'ballWall', 'ballPost', 'ballBody', 'net', 'goal',
  // 9.4 이동
  'step', 'cutback', 'jump', 'land', 'exhausted', 'switchPlayer',
  // 9.5 격투
  'swing', 'hit', 'whiff', 'tackle', 'steal', 'dodge', 'perfectDodge', 'combo', 'knockdown',
  'getup', 'stun', 'stunEnd', 'jostle',
  // 9.6 기력 · 필살기 · 개체
  'gauge', 'special', 'specialDenied', 'summon', 'duel', 'gkPrompt', 'clash', 'clashMash',
  'entSpawn', 'entEnd',
  // 9.7 골키퍼
  'gkDive', 'save', 'catch', 'parry',
  // 9.8 해저드
  'hazard',
  // football-2 0단계 C (FEEL S0): 감지·연출용 사건. 규칙에 쓰지 않는다
  'touch', 'passAim', 'edge', 'nearMiss', 'oneTwo', 'beat',
  // PLAY3 4.2: 화면이 읽는 사건. 규칙에 쓰지 않는다 — 필살기의 결과(하나에 한 번) · 필살 슛 비행의 구간 · 크로스가 떨어질 자리
  'specialResult', 'flight', 'crossAim',
  // PLAY3 고침 N2: 퍼펙트 게이지 슛이 필드 선수의 몸을 뚫고 지나감
  'shotThrough',
  // SHOP_SPEC 9.2: 도전 모드의 기술. 그림 · 소리 · 글자가 읽는다. 규칙에 쓰지 않는다
  'ability',
  // POLISH_SPEC 9.2: 골키퍼가 아닌 수비가 자기 골라인에서 걷어냄. 그림 · 소리 · 글자가 읽는다. 규칙에 쓰지 않는다
  'lineClear',
]);

// ── 3.4절 밖의 덧붙인 목록 (계약 본문의 다른 곳에서 그대로 옮김) ──

// 3.5절 · 4.6절: 경기장 해저드의 type
export const HAZARD_TYPES = freezeList(['bumpy', 'softSand', 'tide', 'lowGravity', 'meteor', 'slide', 'vent', 'bumper', 'gust']);
// 4.6절: 늘 켜져 있는 해저드 (stage 'active' 고정, 사건 없음)
export const HAZARD_PASSIVE = freezeList(['bumpy', 'softSand', 'lowGravity', 'slide', 'bumper']);
export const HAZARD_STAGES = freezeList(['off', 'idle', 'warn', 'active', 'after']);
// 4.4절
export const BALL_MODES = freezeList(['free', 'owned', 'held', 'special', 'placed']);
export const SHOT_KINDS = freezeList(['normal', 'volley', 'header', 'overhead', 'diving', 'scissor']); // 'diving' · 'scissor' = football-2 S 단계의 공중 슛 (덧붙임)
export const SP_STAGES = freezeList(['launch', 'fly', 'clash']);
// 4.5절
export const ENT_TYPES = freezeList(['wall', 'saveWall', 'shock', 'pull', 'freeze', 'clone', 'decoy', 'mount', 'splitBall', 'fissure', 'sweeper', 'summonProp']);
// 4.7절 · 4.8절
export const PROMPT_GRADES = freezeList(['perfect', 'good', 'ok', 'miss']);
export const CLASH_STAGES = freezeList(['struggle', 'quick', 'result']);
export const CLASH_RESULTS = freezeList(['goal', 'parry', 'catch', 'deadDrop', 'reflect', 'perfectReflect']);
export const CINE_KINDS = freezeList(['cutin', 'clash', 'duel', 'timestop', 'replay']);
// 9.6절: special 사건의 phase
export const SPECIAL_PHASES = freezeList(['cutin', 'windup', 'release', 'impact', 'end']);
// 4.2절 Hint
export const HINT_A = freezeList(['pass', 'strike', 'barge', 'headerPass', 'gkThrow', 'mash', 'none']);
export const HINT_B = freezeList(['shoot', 'tackle', 'volley', 'header', 'gkPunt', 'none']);
export const HINT_C = freezeList(['spin', 'dodge', 'tech', 'none', 'ab']);      // 'ab' 은 hint.ab(드리블 기술의 id)와 함께만 나온다 (SHOP_SPEC 4.4)
export const HINT_S = freezeList(['spShot', 'spDribble', 'spDefense', 'gkSave', 'mash', 'none']);
// PLAY3 4.2: hint.tkBy · tackle.how (null = 없음), specialDenied.reason = hint.dWhy, specialResult.result, flight.phase
export const TACKLE_HOW = freezeList(['slide', 'strike', 'barge']);
export const DENY_REASONS = freezeList(['ki', 'state', 'zone', 'busy', 'none', 'kickoff', 'range', 'calm']);
export const SPECIAL_RESULTS = freezeList(['steal', 'down', 'stun', 'freeze', 'block', 'weaken', 'save', 'catch', 'goal', 'miss', 'expired']);
export const FLIGHT_PHASES = freezeList(['start', 'end']);
// SHOP_SPEC 9.2: ability.stage · ability.grade. '' = 등급이 없음 (시작한 틱 · 등급을 매기지 않는 기술)
export const ABILITY_STAGES = freezeList(['start', 'hit', 'end']);
export const ABILITY_GRADES = freezeList(['perfect', 'good', 'plain', '']);
// 경기 설정 cfg.options (PLAY3 2.1 · 2.7): 받기 도움 · 필살 슛 비행 길이
export const RECV_ASSISTS = freezeList(['full', 'soft', 'off']);
export const FLIGHT_SLOWS = freezeList(['long', 'normal', 'short']);
// POLISH_SPEC 9.1: 상대의 색깔 cfg.options.foeStyle (들이대기 · 잠그고 역습 · 짧은 패스 · 먼 슛 · 몸싸움 · 재주꾼). 모르는 이름은 색깔이 없는 것과 같다
export const FOE_STYLES = freezeList(['press', 'counter', 'short', 'long', 'body', 'trick']);
// POLISH_SPEC 9.2: gkPrompt.kind = match.prompt.kind ('bare' 맨손) · 슛이 밀려난 까닭 ballPost.why · nearMiss.why · 튀어나온 공의 갈래 shot.rebound · goal.rebound · lineClear.how
export const PROMPT_KINDS = freezeList(['special', 'normal', 'bare']);
export const MISS_WHYS = freezeList(['over', 'tap', 'press', 'far', 'late']);
export const REBOUNDS = freezeList(['spill', 'post', 'block']);
export const LINE_HOWS = freezeList(['body', 'kick']);
// 3.2절 Hero.build
export const BUILDS = freezeList(['slim', 'normal', 'big']);

// 5.2절: 상태별 sub 의 허용 값. null 은 "sub 없음"
export const STATE_SUBS = Object.freeze({
  idle: freezeList([null]),
  move: freezeList([null]),
  charge: freezeList(['shot', 'special']),
  kick: freezeList(['ground', 'firm', 'through', 'lob', 'chip', 'shot', 'clear', 'kickoff', 'gkThrow', 'gkPunt']),
  aerial: freezeList(['volley', 'header', 'overhead', 'headerPass', 'diving', 'scissor']), // 'diving' · 'scissor' 는 football-2 0단계에서 이름만 덧붙임(동작은 S 단계)
  strike: freezeList(['jab', 'hook', 'roundhouse', 'airJab', 'airHook', 'spike']),
  barge: freezeList([null]),
  slide: freezeList([null]),
  dodge: freezeList(['roll']),
  spin: freezeList(['L', 'R']),
  stagger: freezeList(['light', 'heavy', 'stumble']),
  launched: freezeList(['launch', 'blown', 'spiked']),
  down: freezeList(['normal', 'tech', 'gk']),
  getup: freezeList([null]),
  stun: freezeList(['freeze', 'dizzy', 'shock', 'burn']),
  special: freezeList(['shot', 'dribble', 'defense', 'save', 'ultimate']),
  gkDive: freezeList(['L', 'R', 'C']),
  gkHold: freezeList([null]),
  emote: freezeList(['intro', 'celebrate1', 'celebrate2', 'celebrate3', 'celebrate4', 'defeat1', 'defeat2', 'defeat3', 'victory', 'lose', 'wait']),
  out: freezeList([null]),
});
// 5.2절: act 가 null 인 상태
export const STATES_NO_ACT = freezeList(['idle', 'move', 'getup', 'out']);
// 5.1절: 골키퍼만 들어가는 상태
export const GK_ONLY_STATES = freezeList(['gkDive', 'gkHold', 'out']);
