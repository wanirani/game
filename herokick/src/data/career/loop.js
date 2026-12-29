// src/data/career/loop.js — 도전 모드의 놀이 고리: 무엇을 내보내는가(SHIP), 후원 · 수업 · 첫 필살기 · 상대의 기술 · 모자 사냥 · 칭호의 표와 글자 (docs/SHOP_SPEC.md 4.8–4.14, 5–7장). 담당 career.
//# allFunctionsCalledOnLoad
// 자세한 말: docs/career/WHY.md 39

export const SHIP = Object.freeze({
  leagues: true,                                             // 떡케이크 · 핫케이크 리그
  abil: Object.freeze(['ab_phantom', 'ab_step', 'ab_burst', 'ab_roulette', 'ab_cannon', 'ab_banana', 'ab_knuckle', 'ab_long', 'ab_cut', 'ab_clean', 'ab_through', 'ab_head']),                                   // 내보내는 기술의 id
  gear: Object.freeze(['ar', 'tt', 'sk', 'bt']),                                   // 내보내는 자리: 'bt' 'ar' 'tt' 'sk'. 모자와 유니폼은 아래의 둘이 따로 연다
  hats: true, kits: true,
  lessons: true,                                            // 수업
  special: true,                                            // 첫 필살기
  sponsor: true, sets: true,
  hunt: true, titles: true, nearest: true,                 // 모자 사냥(S21) · 칭호 · 맨 아래 한 줄의 가장 가까운 목표
  // 시험판 11 (docs/GROW_SPEC.md 10.5). (WHY vhyz)
  yard: true,                                               // 선수 탭의 훈련장
  names: true,                                              // 새 시즌부터 새 이름과 얼굴(state.names) · 외형의 새 줄
  body: true,                                               // 능력치 열셋이 저마다 움직이는 몸(def.body) · 숫자와 꼬리표 · 몸 다시 정하기 · 1.5배 체격표
  sp3: true,                                                // 둘째와 셋째 필살기 · 필살기 수업 셋 · 숙련 4 와 5
  third: false,                                             // 셋째 칸 (레벨 28). 셋을 함께 끼면 아직 너무 세다 (12.6 의 3)
  gk: false,                                                // 만들기의 골키퍼 · 경기에서 골키퍼를 내 손으로(options.keeper)
});

/** 상점의 그 자리가 이번 판에 나오는가 */
export const shipsSlot = (slot, ship = SHIP) => (slot === 'hd' ? ship.hats : slot === 'kt' ? ship.kits : ship.gear.includes(slot));

const deepFreeze = (o) => { for (const v of Object.values(o)) if (v && typeof v === 'object') deepFreeze(v); return Object.freeze(o); };

// ── 후원 (6.2) ── (WHY 40)

export const SPON_RULE = deepFreeze({ lv: 3, play: 0.10, cap: 0.60, half: ['o.g.h1', 'o.g.h2'], again: 1 });          // lv 제안이 오는 레벨, play 걸치고 뛴 값, half 반을 골 없이 막았는지 보는 칸, again 이미 가진 선물이면 대신 주는 W 의 배수

/** gift 첫 계약에 주는 팔 물건. (WHY jthy) */
const GOAL = { key: 'g', mul: 0.25, half: 0, txt: 'g' }, TEAM = { key: 't.g', mul: 0.07, half: 0, txt: 'tg' };
const KEYP = { key: 'p.key', mul: 0.13, half: 0, txt: 'key' }, BEAT = { key: 'beat', mul: 0.06, half: 0, txt: 'beat' };
const WALL = { key: 'st', mul: 0.08, half: 0.10, txt: 'st' }, SAVE = { key: 'sv', mul: 0.20, half: 0.10, txt: 'sv' };
export const SPONSORS = deepFreeze([
  { id: 'boot_b', gift: 'ar_guard', pay: { FW: GOAL, MF: GOAL, DF: TEAM, GK: TEAM } },
  { id: 'boot_a', gift: 'ar_lab', pay: { FW: KEYP, MF: KEYP, DF: KEYP, GK: null } },
  { id: 'boot_e', gift: 'ar_towel', pay: { FW: BEAT, MF: BEAT, DF: BEAT, GK: null } },
  { id: 'boot_g', gift: 'ar_flower', pay: { FW: WALL, MF: WALL, DF: WALL, GK: SAVE } },
]);

// ── 수업 (4.12) ── (WHY 41)

export const LESSONS = deepFreeze([
  { id: 'T01', abil: 'ab_phantom', key: 'beat', n: { FW: 20, MF: 15, DF: 4 } },
  { id: 'T02', abil: 'ab_cannon', key: 'sh.on', n: { FW: 10, MF: 7 } },
  { id: 'T04', abil: 'ab_cut', key: 'st', n: { FW: 6, MF: 12, DF: 4 } },
  { id: 'T05', abil: 'ab_burst', key: 'ball', n: { FW: 60, MF: 60, DF: 30 } },
  { id: 'T06', abil: 'ab_banana', key: 'sh.curl', n: { FW: 3, MF: 3 } },
  { id: 'T08', abil: 'ab_head', key: 'sh.air', keyOf: { DF: 'head' }, n: { FW: 3, MF: 2, DF: 2 } },
  { id: 'T09', abil: 'ab_through', key: 'p.key', n: { FW: 8, MF: 6, DF: 2 } },
  { id: 'T11', abil: 'ab_roulette', key: 'beat.spin', n: { FW: 4, MF: 4, DF: 2 } },
  { id: 'T12', abil: 'ab_clean', key: 'st.slide', n: { FW: 2, MF: 3, DF: 2 } },
  { id: 'T13', abil: 'ab_knuckle', key: 'sh.far', n: { FW: 3, MF: 3 } },
]);
export const LESSON_RULE = deepFreeze({
  first: 0.5,                                                // 첫 수업에 필요한 수는 이만큼 (올림)
  cut: 0.5, step: 10,                                        // 사는 값 = 정가 × (1 - cut × 배운 몫), step 단위로 반올림 (4.11)
  best: { DF: ['T01', 'T04', 'T12', 'T08'] },                // 권하는 차례. 없는 포지션은 표의 차례
  hint: { curl: ['T06', 'ab_banana'], far: ['T13', 'ab_long'], games: 2, range: 24 },                          // 드문 슛의 귀띔: 이것을 듣거나 고른 뒤 첫 games 경기에서 한 번씩 (curl 은 골문에서 range m 안)
});
/** counter.js 에 새로 더할 칸: 몸을 돌려 제치기 … (WHY pgxr) */
export const NEW_KEYS = Object.freeze(['beat.spin', 'head', 'cap', 't.cap']);

/** 이 스타일을 가진 저장에는 이 기술을 값 없이 준다. (WHY bsen) */
export const STYLE_GIFT = deepFreeze({ style: 'dr_scissor', abil: 'ab_step' });

// ── 첫 필살기 (4.10): 레벨 5 에 셋 가운데 하나를 값 없이. 자료는 data/playerdef.js 의 공용 필살기 ──

export const FIRST_SP = deepFreeze({
  of: {
    FW: ['c_shot_blast', 'c_shot_curve', 'c_shot_zigzag'], MF: ['c_dribble_whirl', 'c_dribble_ride', 'c_dribble_dash'],
    DF: ['c_defense_wall', 'c_defense_freeze', 'c_defense_rush'], GK: ['c_save_punch', 'c_save_wall', 'c_save_catch'],
  },
  pow: [62, 66, 70], at: [0, 5, 15],                         // 1 · 2 · 3단계의 힘(60 + 2m, m = 1 · 3 · 5)과 단계가 오르는 쓴 횟수
});

// ── 필살기 세 칸 (GROW_SPEC 3장, SHIP.sp3). 규칙은 career/ability.js ──

export const SP_OPEN = Object.freeze([5, 15, 28]);           // 첫째 · 둘째 · 셋째 칸이 열리는 레벨. 첫째는 data/abilities.js 의 AB_SLOT.sp 와 같다
export const SP_MASTER = Object.freeze([0, 5, 15, 30, 50]);  // 숙련 1 … 5 의 쓴 횟수. 앞의 셋은 FIRST_SP.at 과 같다
export const SP_POW23 = Object.freeze([58, 62, 66]);         // 둘째와 셋째 칸의 힘. 첫째 칸보다 한 단계 낮다 (12.6 의 3)
export const SP_KI3 = 0.9;                                   // 셋을 끼고 나가면 기력이 차는 빠르기 (12.6 의 3)
export const SP_PRICE = 1800;                                // 코인으로 배우는 필살기 하나 (3.3)
export const SP_CRIES = Object.freeze('받아라!|간다!|비켜라!|이거다!|막아 봐!|끝이다!|어딜 가!|못 간다!|내 공이야!|지금이야!|한 방이다!|날아라!'.split('|'));      // 구호 (me.sp.cry 는 0 정해진 대사 … 12). ui/text_body.js 의 'career.sp.cry.list' 와 같은 글이다: career_proof 가 견준다
export const SP_CRY = SP_CRIES.length;
/** 종류마다 배울 수 있는 필살기: learn 수업에서 … (WHY xuzn) */
export const SP_KINDS = deepFreeze({
  shot: { learn: ['c_shot_blast', 'c_shot_curve', 'c_shot_zigzag'], shop: ['c_shot_ground', 'c_shot_split'], best: { MF: 'c_shot_curve', DF: 'c_shot_blast' } },
  dribble: { learn: ['c_dribble_whirl', 'c_dribble_ride', 'c_dribble_dash'], shop: ['c_dribble_blink', 'c_dribble_clone'], best: { FW: 'c_dribble_dash', DF: 'c_dribble_ride' } },
  defense: { learn: ['c_defense_wall', 'c_defense_freeze', 'c_defense_rush'], shop: ['c_defense_pull', 'c_defense_shock'], best: { FW: 'c_defense_rush', MF: 'c_defense_freeze' } },
  save: { learn: ['c_save_punch', 'c_save_wall', 'c_save_catch'], shop: [], best: {} },
});
/** 필살기 수업: LESSONS 와 같은 얼개이고 abil 대신 … (WHY tmks) */
export const SP_LESSONS = deepFreeze([
  { id: 'T21', sp: 'dribble', key: 'beat', n: { FW: 12, DF: 4 } },
  { id: 'T22', sp: 'shot', key: 'sh.on', keyOf: { DF: 'p.key' }, n: { MF: 6, DF: 3 } },
  { id: 'T23', sp: 'defense', key: 'st', n: { FW: 5, MF: 10 } },
]);

// ── 상대의 기술 (4.9): 내가 기술을 하나라도 고르고 나간 경기에서만. 단계 0 … 5, 그 위는 5 와 같다 ── (WHY 42)

const SOME = ['shot', 'play'];
export const FOE_ABIL = deepFreeze([
  { ace: [['drib', 'shot', 'play']], max: 320, level: 1, sp: false, more: [0, 0] },
  { ace: [['drib'], SOME], max: 760, level: 1, sp: false, more: [0, 0] },
  { ace: [['drib'], SOME], max: 1800, level: 2, sp: true, more: [1, 1] },
  { ace: [['drib'], SOME], max: 1800, level: 2, sp: true, more: [2, 2] },
  { ace: [['drib'], SOME], max: 1800, level: 2, sp: true, more: [2, 2] },      // 여기부터 ace 는 이름이 정해진 선수의 것(clubs_top.js)
  { ace: [['drib'], SOME], max: 1800, level: 3, sp: true, more: [3, 2] },
]);

// ── 모자 사냥 (7.2): specials.js 의 S20 바로 뒤에 들어갈 한 줄. SHIP.hunt 를 켤 때 그 표로 옮긴다 ── (WHY 43)

export const HUNT = deepFreeze({ id: 'S21', tier: [0, 3], hand: true, need: [['t.cap', '=']], n: 2, by: { FW: { n: 3, long: [4, 5], txt: 'team' }, MF: { need: [['cap', '=']], txt: 'me' }, DF: { long: [3, 4], txt: 'team' } }, prize: { gear: 'hd_straw', pop: 1 } });

// ── 칭호 (7.5): 이룬 것 가운데 가장 아래의 하나가 저절로 나온다. 글은 career.title.<id>, 수는 state.gear.n 의 누적 ──

export const TITLES = deepFreeze([
  { id: 'goal1', key: 'g', n: 1 }, { id: 'pupil', key: 'teach', n: 1 }, { id: 'goal10', key: 'g', n: 10 }, { id: 'assist', key: 'a', n: 10 }, { id: 'thief', key: 'st', n: 30 },
  { id: 'rock', key: 'kd', n: 25 }, { id: 'wall', key: 'sv', n: 20 }, { id: 'promise', key: 'mis', n: 20 }, { id: 'dandy', key: 'set', n: 1 }, { id: 'hat', key: 'hat', n: 1 },
  { id: 'champ', key: 'champ', n: 1 }, { id: 'goal50', key: 'g', n: 50 }, { id: 'champ3', key: 'champ', n: 3 },
  { id: 'cup', key: 'cup', n: 1 }, { id: 'stars', key: 'stars', n: 11 }, { id: 'unbeaten', key: 'unbeaten', n: 1 }, { id: 'double', key: 'double', n: 1 },
]);

// ── 글자 (4.12 · 4.14 · 7.2 · 7.5 · 7.7 · 7.8) ── (WHY 44)

export const TEXT_LOOP = Object.freeze({
  // 기술
  'career.abil.tab': '기술',
  'career.abil.slot.shot': '슛', 'career.abil.slot.drib': '드리블', 'career.abil.slot.play': '플레이', 'career.abil.slot.sp': '필살기',
  'career.abil.empty': '비어 있음', 'career.abil.lock': '레벨 {n}부터 쓸 수 있습니다.', 'career.abil.lock.short': '레벨 {n}부터',
  'career.abil.honest': '고른 기술은 경기에서 바로 쓸 수 있습니다.', 'career.abil.hand': '내가 움직이는 동료도 이 기술을 1단계로 쓸 수 있습니다.',
  'career.abil.buy': '{n} 코인으로 구입', 'career.abil.use': '고르기', 'career.abil.off': '빼 두기', 'career.abil.using': '쓰는 중', 'career.abil.own': '가지고 있음',
  'career.abil.ask': '{name}, {n} 코인에 살까요?', 'career.abil.ask.body': '사고 나면 {m} 코인이 남습니다. 한번 산 기술은 계속 쓸 수 있습니다.', 'career.abil.cut': '수업을 들은 만큼 값이 내렸습니다.',
  'career.abil.try': '써 보기', 'career.abil.level': '{n}단계', 'career.abil.live': '{name} {n}단계', 'career.abil.next': '{n}번 더 성공하면 {k}단계가 됩니다.', 'career.abil.max': '가장 높은 단계입니다.',
  'career.abil.up': '{name} 기술이 더 좋아졌습니다. 이제 {n}단계입니다.', 'career.abil.read': '상대가 이 기술을 눈치챘습니다. 다른 기술을 섞어 보세요.',
  'career.abil.foe': '상대 에이스 {name} 선수는 {ability} 기술을 씁니다.', 'career.abil.foe.first': '상대 에이스도 기술을 배워 왔습니다.',
  'career.abil.open': '새 칸이 열렸습니다: {name}', 'career.abil.count': '배운 기술 {a} / {b}', 'career.abil.gift': '이 스타일을 사면 번개 헛다리 기술도 함께 받습니다.',
  'career.abil.hint.curl.h': '손가락을 옆으로 밀면 감아 찹니다.', 'career.abil.hint.curl.k': '{B} 단추를 누른 채 {CURL} 단추도 누르면 감아 찹니다.',
  'career.abil.hint.far.h': '골문에서 멀 때 금색에 맞춰 떼 보세요.', 'career.abil.hint.far.k': '골문에서 멀 때 금색에 맞춰 {B} 단추를 떼 보세요.',

  // 이렇게 쓰세요
  'career.abil.how.ab_phantom.h': '상대가 다가와 스핀 단추가 "팬텀"으로 바뀌면 누르세요. 상대가 발을 뻗으면 공을 빼내며 제칩니다.', 'career.abil.how.ab_phantom.k': '상대가 다가올 때 {C} 단추를 누르세요. 상대가 발을 뻗으면 공을 빼내며 제칩니다.',
  'career.abil.how.ab_step.h': '서 있는 상대에게 다가가 스핀 단추가 "헛다리"로 바뀌면 누르세요. 상대가 반대쪽으로 기울어집니다.', 'career.abil.how.ab_step.k': '앞에 서 있는 상대에게 다가가 {C} 단추를 누르세요. 상대가 반대쪽으로 기울어집니다.',
  'career.abil.how.ab_burst.h': '앞이 비었을 때 달리다가 스핀 단추가 "치달"로 바뀌면 누르세요. 공을 길게 차 놓고 달립니다.', 'career.abil.how.ab_burst.k': '앞이 비었을 때 달리면서 {C} 단추를 누르세요. 공을 길게 차 놓고 달립니다.',
  'career.abil.how.ab_roulette.h': '상대에게 둘러싸여 스핀 단추가 "룰렛"으로 바뀌면 누르세요. 한 바퀴 돌며 빠져나갑니다.', 'career.abil.how.ab_roulette.k': '상대에게 둘러싸였을 때 {C} 단추를 누르세요. 한 바퀴 돌며 빠져나갑니다.',
  'career.abil.how.ab_cannon.h': '막대가 금색일 때 슛 단추를 놓으세요. 막아선 몸도 뚫고 나갑니다.', 'career.abil.how.ab_cannon.k': '막대가 금색일 때 {B} 단추를 놓으세요. 막아선 몸도 뚫고 나갑니다.',
  'career.abil.how.ab_banana.h': '슛 단추를 누른 채 손가락을 옆으로 미세요. 공이 크게 휘어집니다.', 'career.abil.how.ab_banana.k': '{B} 단추를 누른 채 {CURL} 단추도 누르세요. 공이 크게 휘어집니다.',
  'career.abil.how.ab_knuckle.h': '골문에서 멀 때 막대가 금색이 되면 슛 단추를 놓으세요. 공이 흔들리며 날아갑니다.', 'career.abil.how.ab_knuckle.k': '골문에서 멀 때 막대가 금색이 되면 {B} 단추를 놓으세요. 공이 흔들리며 날아갑니다.',
  'career.abil.how.ab_long.h': '골문에서 멀리 떨어져 슛하세요. 공이 더 곧고 빠르게 날아갑니다.', 'career.abil.how.ab_long.k': '골문에서 멀리 떨어져 슛하세요. 공이 더 곧고 빠르게 날아갑니다.',
  'career.abil.how.ab_cut.h': '따로 누를 것은 없습니다. 상대 패스의 길목에 서면 저절로 나옵니다.', 'career.abil.how.ab_cut.k': '따로 누를 것은 없습니다. 상대 패스의 길목에 서면 저절로 나옵니다.',
  'career.abil.how.ab_clean.h': '슬라이딩으로 공을 뺏으세요. 공이 내 발에 그대로 남습니다.', 'career.abil.how.ab_clean.k': '{SLIDE} 단추를 눌러 슬라이딩으로 공을 뺏으세요. 공이 내 발에 그대로 남습니다.',
  'career.abil.how.ab_through.h': '패스 단추를 위로 미세요. 수비 사이로 공이 미끄러집니다.', 'career.abil.how.ab_through.k': '{THR} 단추를 누르세요. 수비 사이로 공이 미끄러집니다.',
  'career.abil.how.ab_head.h': '고리가 줄어들 때 헤딩 단추를 누르세요. 더 높이 뛰어 세게 맞힙니다.', 'career.abil.how.ab_head.k': '고리가 줄어들 때 {B} 단추를 누르세요. 더 높이 뛰어 세게 맞힙니다.',

  // 첫 필살기
  'career.sp.first': '필살기를 배울 때가 되었습니다. 셋 가운데 하나를 골라 주세요.', 'career.sp.change': '필살기는 이번 시즌 동안 몇 번이든 바꿀 수 있습니다.',
  'career.sp.once': '다음 시즌부터는 한 시즌에 한 번 바꿀 수 있습니다.', 'career.sp.lent': '아직 고르지 않아서 {name} 필살기를 빌려 드렸습니다.',

  // 수업
  'career.teach.title': '듣고 있는 수업', 'career.teach.none': '수업을 들으면 기술을 무료로 배웁니다.', 'career.teach.pick': '고르기', 'career.teach.swap': '바꾸기', 'career.teach.best': '추천',
  'career.teach.keep': '지금까지 센 것은 그대로 남습니다.', 'career.teach.first': '첫 수업은 절반만 하면 됩니다.', 'career.teach.count': '{a} / {b}', 'career.teach.hub': '{title} 수업 {a} / {b}', 'career.teach.live': '{what} {a} / {b}',
  'career.teach.done': '새 기술을 배웠습니다: {name}', 'career.teach.all': '들을 수 있는 수업을 모두 끝냈습니다.',
  'career.teach.T01.who': '은하수 문구 사장님', 'career.teach.T01.t': '사라지는 공', 'career.teach.T01.story': '문구점 사장님은 젊을 때 마술사였대요. "공도 카드처럼 숨겼다가 꺼내면 돼요."',
  'career.teach.T01.g': '공을 몰고 상대 {n}번 제치기', 'career.teach.T01.win': '이제 나도 공이 어디 있는지 모르겠네요!',
  'career.teach.T02.who': '골목 철물점 사장님', 'career.teach.T02.t': '못 머리 한가운데', 'career.teach.T02.story': '철물점 사장님이 망치를 들어 보여요. "힘보다 한가운데를 맞히는 게 먼저야."',
  'career.teach.T02.g': '슛을 골문 안으로 {n}번 보내기', 'career.teach.T02.win': '골대가 흔들렸어! 내일 나사 좀 조여야겠다.',
  'career.teach.T04.who': '바둑 두는 할아버지', 'career.teach.T04.t': '두 수 앞', 'career.teach.T04.story': '바둑 두던 할아버지가 고개를 들어요. "공을 보지 말고 공이 갈 곳을 봐라."',
  'career.teach.T04.g': '내 선수로 공 {n}번 뺏기', 'career.teach.T04.win': '허허, 내가 한 수 배웠구나.',
  'career.teach.T05.who': '배달 기사님', 'career.teach.T05.t': '식기 전에 도착', 'career.teach.T05.story': '배달 기사님이 신발 끈을 묶어 줘요. "국물은 흘리지 말고, 발은 빠르게!"',
  'career.teach.T05.g': '내 선수로 공을 합쳐서 {n}초 몰기', 'career.teach.T05.win': '주문하신 골, 도착했습니다!',
  'career.teach.T06.who': '햇살 꽃집 사장님', 'career.teach.T06.t': '리본 감는 법', 'career.teach.T06.story': '꽃집 사장님이 리본을 돌돌 말아요. "끝을 살짝 감아 주면 예쁘게 휘어요."',
  'career.teach.T06.g': '감아차기 슛 {n}번 하기', 'career.teach.T06.win': '꽃다발보다 예쁘게 휘었어요!',
  'career.teach.T08.who': '까치 방앗간 사장님', 'career.teach.T08.t': '쿵덕쿵 방앗간', 'career.teach.T08.story': '방앗간 사장님이 떡메를 들어요. "눈을 감으면 안 돼. 끝까지 보고 쿵!"',
  'career.teach.T08.g': '헤딩이나 발리슛 {n}번 하기', 'career.teach.T08.g.DF': '머리로 공 {n}번 맞히기', 'career.teach.T08.win': '아이고 시원하다! 떡 한 접시 가져가.',
  'career.teach.T09.who': '낚시하는 할아버지', 'career.teach.T09.t': '고기가 올 자리', 'career.teach.T09.story': '낚시하는 할아버지가 속삭여요. "고기 있는 데 말고, 올 데다 던지는 거야."',
  'career.teach.T09.g': '내 패스로 동료 슛 {n}번 만들기', 'career.teach.T09.win': '월척이다, 월척!',
  'career.teach.T11.who': '팽이 대장 꼬마', 'career.teach.T11.t': '안 넘어지는 비밀', 'career.teach.T11.story': '팽이 대장 꼬마가 가르쳐 줘요. "계속 돌면 안 넘어져요!"',
  'career.teach.T11.g': '몸을 돌리며 상대 {n}번 제치기', 'career.teach.T11.win': '우아, 내 팽이보다 잘 돌아요!',
  'career.teach.T12.who': '골목 청소 반장님', 'career.teach.T12.t': '먼지만 쓸기', 'career.teach.T12.story': '청소 반장님이 빗자루를 낮게 밀어요. "발은 건드리지 말고 먼지만 싹 쓸어 내는 거야."',
  'career.teach.T12.g': '슬라이딩으로 공 {n}번 뺏기', 'career.teach.T12.win': '운동장이 아주 깨끗해졌네!',
  'career.teach.T13.who': '달빛 세탁소 사장님', 'career.teach.T13.t': '빨래 터는 소리', 'career.teach.T13.story': '세탁소 사장님이 셔츠를 팡 털어요. "짧게 끊어 치면 물방울이 춤을 춰요."',
  'career.teach.T13.g': '골문에서 멀리 떨어져 슛 {n}번 하기', 'career.teach.T13.win': '공이 빨래처럼 펄럭였어요!',
  // 필살기 수업 셋 (SP_LESSONS, GROW_SPEC 8.3)
  'career.teach.T21.who': '시장 골목 짐꾼 아저씨', 'career.teach.T21.t': '사람 사이로 지나가기', 'career.teach.T21.story': '짐꾼 아저씨가 수레를 밀며 웃어요. "겁내면 부딪혀. 갈 길만 보고 쑥 들어가!"',
  'career.teach.T21.g': '공을 몰고 상대 {n}번 제치기', 'career.teach.T21.win': '이야, 붐비는 장날에도 걱정 없겠어!',
  'career.teach.T22.who': '불꽃놀이 가게 할머니', 'career.teach.T22.t': '참았다가 펑', 'career.teach.T22.story': '할머니가 심지에 불을 붙여요. "꾹 참았다가 한 번에 터져야 하늘이 놀라지."',
  'career.teach.T22.g': '슛을 골문 안으로 {n}번 보내기', 'career.teach.T22.g.DF': '내 패스로 동료 슛 {n}번 만들기', 'career.teach.T22.win': '동네 하늘이 다 환해졌구나!',
  'career.teach.T23.who': '건널목 지킴이 할아버지', 'career.teach.T23.t': '여기까지', 'career.teach.T23.story': '지킴이 할아버지가 깃발을 척 내려요. "서두르지 말고, 와야 할 때 딱 막는 거야."',
  'career.teach.T23.g': '내 선수로 공 {n}번 뺏기', 'career.teach.T23.win': '깃발이 없어도 다들 멈춰 서는구나!',

  // 후원
  'career.spon.title': '후원', 'career.spon.come': '후원 제안이 왔습니다. 마음에 드는 곳을 골라 주세요.', 'career.spon.in': '제안 도착',
  'career.spon.play': '물건을 하나만 걸쳐도 경기마다 {n} 코인을 줍니다.',
  'career.spon.pay.g': '골을 넣을 때마다 {n} 코인을 줍니다.', 'career.spon.pay.tg': '우리 팀이 골을 넣을 때마다 {n} 코인을 줍니다.', 'career.spon.pay.key': '내 패스를 받은 동료가 슛할 때마다 {n} 코인을 줍니다.',
  'career.spon.pay.beat': '상대를 제칠 때마다 {n} 코인을 줍니다.', 'career.spon.pay.st': '공을 뺏을 때마다 {n} 코인, 전반이나 후반을 골 없이 막으면 {m} 코인을 줍니다.',
  'career.spon.pay.sv': '상대의 슛을 막을 때마다 {n} 코인, 전반이나 후반을 골 없이 막으면 {m} 코인을 줍니다.',
  'career.spon.pre.g': '골을 넣을 때마다 {n} 코인을 받습니다.', 'career.spon.pre.tg': '우리 팀이 골을 넣을 때마다 {n} 코인을 받습니다.', 'career.spon.pre.key': '내 패스를 받은 동료가 슛할 때마다 {n} 코인을 받습니다.',
  'career.spon.pre.beat': '상대를 제칠 때마다 {n} 코인을 받습니다.', 'career.spon.pre.st': '공을 뺏을 때마다 {n} 코인을 받습니다.', 'career.spon.pre.sv': '상대의 슛을 막을 때마다 {n} 코인을 받습니다.',
  'career.spon.cap': '한 경기에 {n} 코인까지 받습니다.', 'career.spon.rule': '{brand} 물건을 하나만 입어도 후원금을 받습니다.', 'career.spon.bare': '{brand} 물건을 입지 않아 후원금을 받지 못합니다.',
  'career.spon.gift': '계약 선물로 {item} 하나를 받습니다.', 'career.spon.gift.own': '선물은 이미 가지고 있는 물건이라 {n} 코인으로 받습니다.',
  'career.spon.sign': '계약하기', 'career.spon.swap': '바꾸면 다음 경기부터 {brand}의 후원을 받습니다.', 'career.spon.live': '후원금 +{n}', 'career.pay.sponsor': '후원금',

  // 모자 사냥
  'career.special.S21.who': '모자 가게 사장님', 'career.special.S21.t': '모자 사냥', 'career.special.S21.story': '"넘어질 때 휙 날아가는 모자가 제일 좋은 광고예요!" 사장님이 카메라를 들고 왔어요.',
  'career.special.S21.g.me': '내 선수로 모자 쓴 상대 {n}번 넘어뜨리기', 'career.special.S21.s.me': '모자 날리기', 'career.special.S21.g.team': '우리 팀이 모자 쓴 상대 {n}번 넘어뜨리기', 'career.special.S21.s.team': '모자 날리기',
  'career.special.S21.win': '찍었다! 이 사진은 가게 앞에 크게 걸어 둘게요!', 'career.special.prize.gear': '새 모자: {name}',

  // 칭호
  'career.title.line': '칭호: {title}', 'career.title.new': '새 칭호를 얻었습니다: {title}',
  'career.title.goal1': '첫 골의 주인공', 'career.title.pupil': '첫 제자', 'career.title.goal10': '동네 해결사', 'career.title.assist': '도움 요정', 'career.title.thief': '공 도둑', 'career.title.rock': '바위 같은 선수', 'career.title.wall': '철벽 문지기',
  'career.title.promise': '약속을 지키는 선수', 'career.title.dandy': '멋쟁이', 'career.title.hat': '해트트릭의 주인공', 'career.title.champ': '동네의 자랑', 'career.title.goal50': '골 넣는 기계', 'career.title.champ3': '우승 단골',

  // 가장 가까운 목표 (7.7). {what} 은 career.near.what.<세는 칸>
  'career.near.teach': '{title} 수업까지 {what} {n}번 남았습니다.', 'career.near.teach.ball': '{title} 수업까지 공 몰기 {n}초 남았습니다.',
  'career.near.last': '다음 경기에서 {what} {n}번이면 {ability} 기술을 배웁니다.', 'career.near.last.ball': '다음 경기에서 공 몰기 {n}초면 {ability} 기술을 배웁니다.',
  'career.near.want': '{item}까지 {n} 코인 남았습니다.', 'career.near.want.one': '한 경기만 더 하면 {item} 값이 모입니다.', 'career.near.set': '{brand} 작은 세트까지 하나 남았습니다.', 'career.near.gift': '{what} {n}번만 더 하면 {item} 선물이 옵니다.',
  'career.near.what.beat': '상대 제치기', 'career.near.what.sh.on': '유효 슛', 'career.near.what.st': '공 뺏기', 'career.near.what.ball': '공 몰기', 'career.near.what.sh.curl': '감아차기', 'career.near.what.sh.air': '공중 슛', 'career.near.what.head': '헤딩',
  'career.near.what.p.key': '슛으로 이어진 패스', 'career.near.what.beat.spin': '몸을 돌려 제치기', 'career.near.what.st.slide': '슬라이딩으로 뺏기', 'career.near.what.sh.far': '먼 슛',
  'career.near.what.g': '골 넣기', 'career.near.what.a': '도움', 'career.near.what.kd': '넘어뜨리기', 'career.near.what.sv': '선방',
});
