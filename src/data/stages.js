// 스테이지 정의 (1부 13장 + 2부 14~20장 + 외전 21·22·23·24·25장 + 투기장). 맵은 data/maps/<id>.js 의 ROOMS.
// 2부 스테이지 추가 필드 (world2 §4.2): part:2, page:1(월드맵 쪽), gimmick(world2 §3.1 — 모든 방의 기본값, { kind, …매개변수 } 또는 배열),
//   shard(별의 조각 k_star_n: 맵 '@' 에 정확히 1개), heart(세계의 심장 k_heart_n: 보스 전리품), color(월드맵 노드 색), liquid 에 'deep'(깊은 물) 추가.
//   1부 스테이지에는 새 필드가 없다 (page 는 월드맵에서 0 으로 본다).
// 방(room) 추가 필드: gimmick(undefined = 스테이지 기본값, null = 기믹 없음, 객체/배열 = 이 방만), liquid(이 방만 다른 액체), doorMarks(['blood'|null, …] 문 순서).
// 2부 스테이지는 맵 패키지별로 아래 앵커 주석 바로 뒤에 넣는다 (import 4곳, STAGES 4곳). 앵커 주석은 지우지 않는다.
//   s14–s15 = MAPS-P2-A (이 파일의 주인), s16–s17 = MAPS-P2-B, s18–s19 = MAPS-P2-C, s20 = MAPS-P2-D. STAGE_ORDER_P2 는 STAGES 에 들어온 것만 담는다.
// stage = { id, chapter, side?(외전: true), name, sub, theme(render/background THEMES 키), bg, tex, tex2, tileStyle(render/tiles TILE_STYLES 키), music,
//   level(적 레벨), darkness(0~0.9), darkColor, liquid:'water'|'lava'|'poison'|'blood', boss, start(첫 방), rooms,
//   enemies:[이 스테이지에 배치할 적 ID 후보], docs:[비전서 id(숨김 벽 'H' 순서대로)], relic(드라큘라 유물 id|null),
//   next(클리어 시 해금), unlocks:[추가 해금], mapPos:{x,y}(월드맵 0~1), parTime(초), intro/outro(스토리 스크립트 id), req(해금 조건 설명) }
import { ROOMS as S01 } from './maps/s01.js';
import { ROOMS as S02 } from './maps/s02.js';
import { ROOMS as S03 } from './maps/s03.js';
import { ROOMS as S04 } from './maps/s04.js';
import { ROOMS as S05 } from './maps/s05.js';
import { ROOMS as S06 } from './maps/s06.js';
import { ROOMS as S07 } from './maps/s07.js';
import { ROOMS as S08 } from './maps/s08.js';
import { ROOMS as S09 } from './maps/s09.js';
import { ROOMS as S10 } from './maps/s10.js';
import { ROOMS as S11 } from './maps/s11.js';
import { ROOMS as S12 } from './maps/s12.js';
import { ROOMS as S13 } from './maps/s13.js';
import { ROOMS as ARENA } from './maps/arena.js';
// ── P2 map imports s14–s15 (MAPS-P2-A) ──
import { ROOMS as S14 } from './maps/s14.js';
import { ROOMS as S15 } from './maps/s15.js';
// ── P2 map imports s16–s17 (MAPS-P2-B) ──
import { ROOMS as S16 } from './maps/s16.js';
import { ROOMS as S17 } from './maps/s17.js';
// ── P2 map imports s18–s19 (MAPS-P2-C) ──
import { ROOMS as S18 } from './maps/s18.js';
import { ROOMS as S19 } from './maps/s19.js';
// ── P2 map imports s20 (MAPS-P2-D) ──
import { ROOMS as S20 } from './maps/s20.js';
// ── EX map import s21 (EX-MAP) — 외전 ──
import { ROOMS as S21 } from './maps/s21.js';
// ── EX map import s22 (EX2-MAP) — 외전 ──
import { ROOMS as S22 } from './maps/s22.js';
// ── EX map import s23 (EX3-MAP) — 외전 ──
import { ROOMS as S23 } from './maps/s23.js';
// ── EX map import s24 (EX4-MAP) — 외전 ──
import { ROOMS as S24 } from './maps/s24.js';
// ── EX map import s25 (EX5-MAP) — 외전 ──
import { ROOMS as S25 } from './maps/s25.js';
// ── EX map import s26 (CH26-A) — 외전 (1부) ──
import { ROOMS as S26 } from './maps/s26.js';   // 외전 26장 (CH26, docs/specs/ex_s26.md)
// ── EX map import s27 (Stage 7 EX-STAGE) — 외전 Ⅱ (1부) ──
import { ROOMS as S27 } from './maps/s27.js';   // 외전 27장 「돌아오지 못한 수문지기」 (docs/specs/ex_s27.md)

/**
 * 세로 확장 시야 여백 (hud_mobile §2): 16:9 보다 네모난 화면에서 방이 화면보다 낮으면 위·아래로 보이는 곳을 채우는 규칙.
 * [위 mode, 위 색, 아래 mode, 아래 색] — mode 'sky'(원경 하늘이 그대로) · 'tiles'(끝 줄 타일을 이어 붙이고 색으로 녹임) · 'fill'(색만).
 * 스테이지에 padTop / padBottom ({ mode, color }) 을 직접 쓰면 그쪽이 이긴다. 저사양은 언제나 색 칠하기 (render/tiles.js drawPads).
 * padSide ({ mode: 'tiles'|'fill', color }) 는 방 좌우 바깥 (터치 가로 넘겨 보기, PLAY P05) — 기본은 'tiles' + 아래 여백 색 (render/tiles.js drawSides).
 */
export const PAD_THEMES = {
  village: ['sky', '#371124', 'tiles', '#372015'], graveyard: ['sky', '#192c33', 'tiles', '#1c2824'], gate: ['sky', '#2c194a', 'tiles', '#28242f'],
  hall: ['tiles', '#2f1919', 'tiles', '#281515'], catacombs: ['tiles', '#201c15', 'tiles', '#1c1911'], library: ['tiles', '#2c1c15', 'tiles', '#281911'],
  alchemy: ['tiles', '#192819', 'tiles', '#152415'], waterway: ['tiles', '#112437', 'tiles', '#0d1c2c'], clock: ['tiles', '#20202f', 'tiles', '#1c1924'],
  spire: ['sky', '#11243b', 'tiles', '#192c42'], chapel: ['tiles', '#371115', 'tiles', '#2c0d11'], throne: ['sky', '#370911', 'tiles', '#2f0d15'],
  abyss: ['sky', '#240d37', 'tiles', '#241137'], arena: ['tiles', '#371c15', 'tiles', '#2c1911'], mirror: ['tiles', '#1c2433', 'tiles', '#191c2c'],
  forge: ['tiles', '#37150d', 'tiles', '#2f1109'], sunken: ['tiles', '#092837', 'tiles', '#071c28'], sky: ['sky', '#375587', 'sky', '#375587'],
  nightmare: ['tiles', '#2c0d37', 'tiles', '#24092c'], blight: ['sky', '#1c240d', 'tiles', '#202811'], void: ['sky', '#150d20', 'tiles', '#150d20'],
};
const padOf = (theme, i) => { const p = PAD_THEMES[theme] ?? PAD_THEMES.hall; return { mode: p[i], color: p[i + 1] }; };
/** [P05] 방 옆(좌우) 바깥 채우기: 터치 가로 넘겨 보기(camera ovL/ovR)로 보이는 곳 — 끝 열 타일을 이어 붙이고 아래 여백 색으로 녹인다 (render/tiles.js drawSides) */
const sideOf = (theme) => ({ mode: 'tiles', color: (PAD_THEMES[theme] ?? PAD_THEMES.hall)[3] });
const S = (o) => ({ start: 'r1', parTime: 300, darkColor: '#06020c', liquid: 'water', docs: [], relic: null, unlocks: [], ...o, intro: o.intro ?? `${o.id}_intro`, outro: o.outro ?? `${o.id}_outro`,
  padTop: o.padTop ?? padOf(o.theme, 0), padBottom: o.padBottom ?? padOf(o.theme, 2), padSide: o.padSide ?? sideOf(o.theme) });

/**
 * 장마다의 일반 적 보정 (2026-12, docs/specs/balance_2026_12.md §3) — 읽는 곳은 difficulty.js foeDiff 하나 (world.js spawnEnemy · tools/balance.mjs).
 * 적 표(enemies_*.js)는 여러 장이 함께 쓰므로 한 장을 고치려고 표를 바꾸면 다른 장이 움직인다. 그래서 장의 숫자는 여기 한 줄로 둔다.
 * 맞춘 목표: 첫 방문 영웅의 기본기 중앙값 3–5타 (5장부터, 20장은 6타) · 가장 단단한 적 14타 이하 · 한 대 = 최대 HP 의 3–10%
 */
const FOE = {
  s05: { hp: 1.23, atk: 1.09 },
  s06: { hp: 1.56 },
  s07: { hp: 1.59, hpCeil: 86, atk: 0.93 },   // 살점 골렘 26타 → 13타
  s08: { hp: 1.44 },
  s09: { hp: 1.7, hpCeil: 110, atk: 1.15 },   // 톱니 골렘
  s10: { hp: 1.56, hpFloor: 40, hpCeil: 102, atk: 0.99 },   // 얼음 골렘 · 얼음 박쥐
  s11: { hp: 1.28, hpCeil: 155, atk: 1.3 },
  s12: { hp: 0.92, hpFloor: 40, hpCeil: 199, atk: 1.24 },
  s13: { hp: 0.6, atk: 0.92 },   // 예전 중앙값 8타 → 5타
  s14: { hp: 0.93, atk: 0.93 },
  s15: { hp: 1.02, hpCeil: 182, atk: 0.9 },
  s16: { hp: 1.1, atk: 1.38 },   // 7단계 갑옷을 갖추는 장 — 예전에는 여기서 갑자기 쉬워졌다
  s17: { hp: 0.99, hpCeil: 234, atk: 0.97 },
  s18: { hp: 0.65, atk: 0.95 },   // 예전 중앙값 8타 → 5타
  s19: { hp: 1.1, hpCeil: 135, atk: 0.9 },
  s20: { hp: 0.69, hpCeil: 218, atk: 0.83 },   // 끝 장만 6타까지
  s21: { hp: 0.86, hpCeil: 199, atk: 0.84 },
  s22: { hp: 1.19, hpFloor: 90, hpCeil: 122, atk: 1.19, atkFloor: 18 },   // 1·2장의 까마귀·혼불이 Lv 72 에 한 방이었다
  s23: { hp: 1.06, hpFloor: 80, hpCeil: 128, atkFloor: 18 },
  s24: { hp: 0.9, hpFloor: 80, atk: 1.05, atkFloor: 18 },
  s25: { hp: 1.12, hpFloor: 90, hpCeil: 104, atk: 1.03, atkFloor: 18 },   // 1·2장의 적들이 Lv 78 에 한 방이었다
  s26: { hp: 1.54, hpFloor: 45, hpCeil: 114, atk: 1.11 },
  s27: { hp: 1.72, hpFloor: 40, atk: 1.44 },
};
export const STAGES = {
  s01: S({ id: 's01', chapter: 1, name: '불타는 마을', sub: '에슈빌 외곽', theme: 'village', bg: 'bg/s01_village', tex: 'tex/tex_wood', tex2: 'tex/tex_dirt', tileStyle: 'wood',
    music: 's01', level: 1, darkness: 0.3, boss: 'b_nightwing', rooms: S01, parTime: 240,
    enemies: ['bat', 'zombie', 'skeleton', 'crow', 'wolf', 'possessed'], docs: ['d01', 'd02'], next: 's02', mapPos: { x: 0.14, y: 0.8 } }),
  s02: S({ id: 's02', chapter: 2, name: '안개의 묘지', sub: '잠들지 못한 자들의 언덕', theme: 'graveyard', bg: 'bg/s02_graveyard', tex: 'tex/tex_mossy_stone', tex2: 'tex/tex_dirt', tileStyle: 'moss',
    music: 's02', level: 3, darkness: 0.45, boss: 'b_banshee', rooms: S02, parTime: 270,
    enemies: ['zombie', 'skeleton', 'ghost', 'wisp', 'bone_thrower', 'gravedigger', 'mud_man', 'crow'], docs: ['d03', 'd04'], next: 's03', mapPos: { x: 0.26, y: 0.66 } }),
  s03: S({ id: 's03', chapter: 3, name: '악마성 정문', sub: '도개교와 성벽', theme: 'gate', bg: 'bg/s03_gate', tex: 'tex/tex_castle_stone', tex2: 'tex/tex_wood', tileStyle: 'stone',
    music: 's03', level: 5, darkness: 0.4, boss: 'b_dullahan', rooms: S03, parTime: 300, relic: 'k_relic_1',
    enemies: ['armor_knight', 'axe_armor', 'gargoyle', 'medusa_head', 'medusa_spawner', 'skeleton_archer', 'bat', 'skeleton'], docs: ['d05', 'd06'], next: 's04', mapPos: { x: 0.38, y: 0.55 } }),
  s04: S({ id: 's04', chapter: 4, name: '대회랑', sub: '진홍의 입구 홀', theme: 'hall', bg: 'bg/s04_hall', tex: 'tex/tex_marble', tex2: 'tex/tex_castle_stone', tileStyle: 'marble',
    music: 's04', level: 8, darkness: 0.4, boss: 'b_crimson', rooms: S04, parTime: 300,
    enemies: ['blood_skeleton', 'phantom_sword', 'lesser_demon', 'spear_guard', 'puppet_maiden', 'armor_knight', 'axe_armor', 'mimic'], docs: ['d07', 'd08'], next: 's05', mapPos: { x: 0.47, y: 0.47 } }),
  s05: S({ id: 's05', chapter: 5, name: '지하 묘지', sub: '해골의 카타콤', theme: 'catacombs', bg: 'bg/s05_catacombs', tex: 'tex/tex_bone', tex2: 'tex/tex_castle_stone', tileStyle: 'bone',
    music: 's05', level: 11, darkness: 0.6, boss: 'b_bonedragon', rooms: S05, parTime: 330, relic: 'k_relic_2',
    enemies: ['bone_pillar', 'mummy', 'skeleton_knight', 'corpse_worm', 'bone_scimitar', 'bone_thrower', 'ghost'], docs: ['d09', 'd10'], next: 's06', mapPos: { x: 0.44, y: 0.66 } }),
  s06: S({ id: 's06', chapter: 6, name: '금단의 대도서관', sub: '잊힌 지식의 미궁', theme: 'library', bg: 'bg/s06_library', tex: 'tex/tex_library', tex2: 'tex/tex_wood', tileStyle: 'wood',
    music: 's06', level: 14, darkness: 0.45, boss: 'b_grimoire', rooms: S06, parTime: 330,
    enemies: ['book_fiend', 'flea_man', 'skeleton_mage', 'scholar_ghost', 'ectoplasm', 'lesser_demon', 'mimic'], docs: ['d11', 'd12'], next: 's07', mapPos: { x: 0.56, y: 0.38 } }),
  s07: S({ id: 's07', chapter: 7, name: '연금술 연구소', sub: '금단의 실험실', theme: 'alchemy', bg: 'bg/s07_alchemy', tex: 'tex/tex_lab', tex2: 'tex/tex_brass', tileStyle: 'lab',
    music: 's07', level: 17, darkness: 0.45, liquid: 'poison', boss: 'b_chimera', rooms: S07, parTime: 330, relic: 'k_relic_3',
    enemies: ['slime', 'homunculus', 'flesh_golem', 'plague_doctor', 'acid_turret', 'flea_man'], docs: ['d13'], next: 's08', mapPos: { x: 0.64, y: 0.5 } }),
  s08: S({ id: 's08', chapter: 8, name: '지하 수로', sub: '검은 물의 회랑', theme: 'waterway', bg: 'bg/s08_waterway', tex: 'tex/tex_wet_stone', tex2: 'tex/tex_castle_stone', tileStyle: 'wet',
    music: 's08', level: 20, darkness: 0.55, liquid: 'water', boss: 'b_leviathan', rooms: S08, parTime: 360,
    enemies: ['merman', 'killer_fish', 'frog_demon', 'drowned', 'water_spirit', 'bat'], docs: ['d14'], next: 's09', mapPos: { x: 0.58, y: 0.74 } }),
  s09: S({ id: 's09', chapter: 9, name: '시계탑', sub: '멈추지 않는 톱니', theme: 'clock', bg: 'bg/s09_clocktower', tex: 'tex/tex_brass', tex2: 'tex/tex_wood', tileStyle: 'brass',
    music: 's09', level: 24, darkness: 0.4, boss: 'b_colossus', rooms: S09, parTime: 360, relic: 'k_relic_4',
    enemies: ['gear_golem', 'harpy', 'clockwork_soldier', 'cog_wheel', 'medusa_head', 'medusa_spawner', 'flea_man'], docs: ['d15', 'd16'], next: 's10', mapPos: { x: 0.74, y: 0.3 } }),
  s10: S({ id: 's10', chapter: 10, name: '얼어붙은 첨탑', sub: '구름 위의 빙벽', theme: 'spire', bg: 'bg/s10_spire', tex: 'tex/tex_ice', tex2: 'tex/tex_castle_stone', tileStyle: 'ice',
    music: 's10', level: 28, darkness: 0.35, boss: 'b_frostqueen', rooms: S10, parTime: 360,
    enemies: ['ice_golem', 'frost_wraith', 'snow_wolf', 'frozen_knight', 'ice_bat', 'harpy'], docs: ['d17'], next: 's11', mapPos: { x: 0.84, y: 0.18 } }),
  s11: S({ id: 's11', chapter: 11, name: '피의 예배당', sub: '타락한 성소', theme: 'chapel', bg: 'bg/s11_chapel', tex: 'tex/tex_blood_marble', tex2: 'tex/tex_marble', tileStyle: 'blood',
    music: 's11', level: 32, darkness: 0.5, liquid: 'blood', boss: 'b_death', rooms: S11, parTime: 390, relic: 'k_relic_5',
    enemies: ['succubus', 'blood_priest', 'bone_angel', 'death_knight', 'cursed_nun', 'phantom_sword'], docs: ['d18'], next: 's12', mapPos: { x: 0.8, y: 0.44 } }),
  s12: S({ id: 's12', chapter: 12, name: '드라큘라의 왕좌', sub: '영원한 밤의 정점', theme: 'throne', bg: 'bg/s12_throne', tex: 'tex/tex_blood_marble', tex2: 'tex/tex_marble', tileStyle: 'blood',
    music: 's12', level: 36, darkness: 0.45, boss: 'b_dracula', rooms: S12, parTime: 420,
    enemies: ['vampire_bride', 'demon_lord', 'bat_swarm', 'death_knight', 'royal_guard', 'bat'], docs: ['d19'], next: null, mapPos: { x: 0.9, y: 0.08 } }),
  s13: S({ id: 's13', chapter: 13, name: '심연의 역성', sub: '거꾸로 선 혼돈의 성', theme: 'abyss', bg: 'bg/s13_abyss', tex: 'tex/tex_abyss', tex2: 'tex/tex_blood_marble', tileStyle: 'abyss',
    music: 's13', level: 45, darkness: 0.55, liquid: 'lava', boss: 'b_chaos', rooms: S13, parTime: 480,
    enemies: ['chaos_spawn', 'hellhound', 'abyss_eye', 'shadow_hunter', 'void_demon', 'death_knight', 'demon_lord'], docs: ['d20'], next: null, mapPos: { x: 0.5, y: 0.12 },
    req: '드라큘라의 유물 5개를 모두 모으고 드라큘라를 쓰러뜨리면 열린다' }),
  // ── P2 stages s14–s15 (MAPS-P2-A) ──
  s14: S({ id: 's14', chapter: 14, part: 2, page: 1, name: '거울의 성', sub: '만경궁 — 비친 것이 먼저 움직이는 곳', theme: 'mirror', bg: 'bg/s14_mirror', tex: 'tex/tex_mirror', tex2: 'tex/tex_marble', tileStyle: 'mirror',
    music: 's14', level: 46, darkness: 0.35, darkColor: '#04060c', liquid: 'water', boss: 'b_narkissa', rooms: S14, parTime: 480,
    enemies: ['mirror_knight', 'glass_wraith', 'reflection', 'chandelier_fiend', 'phantom_sword', 'mimic'], docs: ['d21'], shard: 'k_star_1', heart: 'k_heart_1',
    gimmick: { kind: 'mirror', start: 'A', cooldown: 0.8 }, color: '#cfe8ff', next: 's15', mapPos: { x: 0.16, y: 0.74 }, req: '진정한 새벽 뒤, 에슈빌 하늘에 균열이 열리면 갈 수 있다' }),
  s15: S({ id: 's15', chapter: 15, part: 2, page: 1, name: '영겁의 용광로', sub: '쇳물이 차오르는 무쇠 지옥', theme: 'forge', bg: 'bg/s15_forge', tex: 'tex/tex_forge', tex2: 'tex/tex_brass', tileStyle: 'forge',
    music: 's15', level: 50, darkness: 0.3, darkColor: '#0c0402', liquid: 'lava', boss: 'b_moloch', rooms: S15, parTime: 510,
    enemies: ['forge_imp', 'slag_golem', 'chain_warden', 'bellows', 'hellhound', 'gear_golem', 'mimic'], docs: ['d22'], shard: 'k_star_2', heart: 'k_heart_2',
    gimmick: { kind: 'magma', mode: 'tide', low: 14, high: 12, period: 9, hold: 2.5, warn: 1.5 }, color: '#ff7a2a', next: 's16', mapPos: { x: 0.1, y: 0.4 } }),
  // ── P2 stages s16–s17 (MAPS-P2-B) ──
  s16: S({ id: 's16', chapter: 16, part: 2, page: 1, name: '가라앉은 성소', sub: '빛이 닿지 않는 심해 대성당', theme: 'sunken', bg: 'bg/s16_sunken', tex: 'tex/tex_coral', tex2: 'tex/tex_wet_stone', tileStyle: 'coral',
    music: 's16', level: 53, darkness: 0.55, darkColor: '#010812', liquid: 'deep', boss: 'b_dagon', rooms: S16, parTime: 540,
    enemies: ['abyss_angler', 'sunken_priest', 'coral_crab', 'siren', 'merman', 'killer_fish', 'mimic'], docs: ['d23'], shard: 'k_star_3', heart: 'k_heart_3',
    gimmick: { kind: 'deep' }, color: '#3ad0c8', next: 's17', mapPos: { x: 0.28, y: 0.12 } }),
  s17: S({ id: 's17', chapter: 17, part: 2, page: 1, name: '폭풍의 공중정원', sub: '구름 위에 떠 있는 잊힌 왕국', theme: 'sky', bg: 'bg/s17_sky', tex: 'tex/tex_sky_marble', tex2: 'tex/tex_marble', tileStyle: 'sky',
    music: 's17', level: 56, darkness: 0.15, darkColor: '#081020', liquid: 'water', boss: 'b_ziz', rooms: S17, parTime: 540,
    enemies: ['storm_harpy', 'gale_knight', 'thunder_roc', 'cloud_jelly', 'harpy', 'gargoyle', 'mimic'], docs: ['d24'], shard: 'k_star_4', heart: 'k_heart_4',
    gimmick: { kind: 'wind', dir: 1, force: 850, on: 2.4, off: 3.8 }, color: '#9fc8ff', next: 's18', mapPos: { x: 0.58, y: 0.06 } }),
  // ── P2 stages s18–s19 (MAPS-P2-C) ──
  s18: S({ id: 's18', chapter: 18, part: 2, page: 1, name: '악몽의 미궁', sub: '심장 소리에 맞춰 뒤바뀌는 꿈', theme: 'nightmare', bg: 'bg/s18_nightmare', tex: 'tex/tex_nightmare', tex2: 'tex/tex_blood_marble', tileStyle: 'flesh',
    music: 's18', level: 60, darkness: 0.7, darkColor: '#08020a', liquid: 'blood', boss: 'b_mara', rooms: S18, parTime: 570,
    enemies: ['puppeteer', 'faceless', 'dream_eater', 'puppet_maiden', 'cursed_nun', 'shadow_hunter', 'mimic'], docs: ['d25'], shard: 'k_star_5', heart: 'k_heart_5',
    gimmick: { kind: 'heartbeat', beat: 3.2, warn: 0.8 }, color: '#c060ff', next: 's19', mapPos: { x: 0.86, y: 0.2 } }),
  s19: S({ id: 's19', chapter: 19, part: 2, page: 1, name: '썩어가는 숲', sub: '포자가 눈처럼 내리는 세계수의 뿌리', theme: 'blight', bg: 'bg/s19_blight', tex: 'tex/tex_rotwood', tex2: 'tex/tex_mossy_stone', tileStyle: 'rot',
    music: 's19', level: 64, darkness: 0.45, darkColor: '#060a02', liquid: 'poison', boss: 'b_behemoth', rooms: S19, parTime: 570,
    enemies: ['rot_treant', 'plague_moth', 'fungal_husk', 'frog_demon', 'corpse_worm', 'slime', 'mimic'], docs: ['d26'], shard: 'k_star_6', heart: 'k_heart_6',
    gimmick: { kind: 'blight' }, color: '#9ad040', next: 's20', mapPos: { x: 0.88, y: 0.62 } }),
  // ── P2 stages s20 (MAPS-P2-D) ──
  s20: S({ id: 's20', chapter: 20, part: 2, page: 1, name: '태초의 공허', sub: '모든 것이 태어나기 전의 어둠', theme: 'void', bg: 'bg/s20_void', tex: 'tex/tex_void', tex2: 'tex/tex_abyss', tileStyle: 'void',
    music: 's20', level: 68, darkness: 0.5, darkColor: '#000000', liquid: 'lava', boss: 'b_nihil', rooms: S20, parTime: 600,
    enemies: ['void_herald', 'nihil_spawn', 'mirror_knight', 'slag_golem', 'abyss_angler', 'storm_harpy', 'faceless', 'rot_treant', 'fungal_husk'], docs: ['d27'], shard: null, heart: null,
    color: '#ffffff', next: null, mapPos: { x: 0.52, y: 0.46 }, req: '여섯 세계의 심장을 모두 되찾으면 공허로 가는 길이 열린다' }),
  // ── EX stage s21 (EX-MAP 맵 · EX-INTEG 통합) — 외전 「하늘 정원의 둥지」 (docs/specs/ex_s21.md). 2부 엔딩(p2_done) 뒤에 열린다.
  //    side: true = 외전 (이야기 진행 밖): 해금은 next 사슬이 아니라 세계 지도(town/worldmap.js — p2_done 이면 s21 을 열고 한 번 해금 연출),
  //    클리어해도 progress.chapter 를 올리지 않는다 (results.js). 세계 지도 2부 쪽에 17장 위로 갈라진 '외전' 노드로 그린다.
  //    대본 s21_intro · s21_t1 · s21_t2 · s21_outro · b_argen_* = data/story_ex.js ──
  s21: S({ id: 's21', chapter: 21, part: 2, page: 1, side: true, name: '하늘 정원의 둥지', sub: '용들이 잠들었던 구름 위의 성소', theme: 'sky', bg: 'bg/s17_sky', tex: 'tex/tex_sky_marble', tex2: 'tex/tex_marble', tileStyle: 'sky',
    music: 's17', level: 70, darkness: 0.15, darkColor: '#081020', liquid: 'water', boss: 'b_argen', rooms: S21, parTime: 600,
    enemies: ['storm_harpy', 'gale_knight', 'thunder_roc', 'cloud_jelly', 'void_herald', 'nihil_spawn', 'mimic'], docs: [], shard: null, heart: null,
    gimmick: { kind: 'wind', dir: 1, force: 850, on: 2.4, off: 3.8 }, color: '#c8e4ff', next: null, mapPos: { x: 0.8, y: 0 }, req: '2부의 끝을 본 뒤, 구름 위 하늘 정원에서 용의 울음이 들려오면 갈 수 있다' }),
  // ── EX stage s22 (EX2-MAP 맵 · EX2-INTEG 통합) — 외전 「이름 없는 언덕」 (docs/specs/ex_s22.md). 2부 엔딩(p2_done) 뒤에 열린다.
  //    side: true · page: 0 = 1부 지도(에슈빌 쪽)에서 2장 안개의 묘지로부터 갈라지는 외전 노드 (town/worldmap.js SIDE_FROM.s22 = 's02')
  //    해금은 s21 과 같은 세계 지도 고리 (p2_done 이면 s22 를 열고 한 번 해금 연출 — 처음 지도를 여는 2부 완주 세이브는 s21 · s22 연출이 차례로),
  //    클리어해도 progress.chapter 를 올리지 않는다 (results.js). 대본 s22_intro · s22_t1 · s22_t2 · s22_outro · b_nemain_* = data/story_ex.js ──
  s22: S({ id: 's22', chapter: 22, part: 2, page: 0, side: true, name: '이름 없는 언덕', sub: '안개의 묘지 너머, 이름 없는 칼들이 자란 곳', theme: 'graveyard', bg: 'bg/s02_graveyard', tex: 'tex/tex_mossy_stone', tex2: 'tex/tex_dirt', tileStyle: 'moss',
    music: 's02', level: 72, darkness: 0.5, darkColor: '#06020c', liquid: 'water', boss: 'b_nemain', rooms: S22, parTime: 600,
    enemies: ['crow', 'ghost', 'phantom_sword', 'shadow_hunter', 'faceless', 'wisp', 'mimic'], docs: [], shard: null, heart: null,
    gimmick: { kind: 'wind', dir: 'alt', force: 760, on: 2.2, off: 4.2 }, color: '#ff4a6a', next: null, mapPos: { x: 0.13, y: 0.55 },
    req: '2부의 끝을 본 뒤, 까마귀 결사의 소집령이 에슈빌에 날아들면 갈 수 있다' }),
  // ── EX stage s23 (EX3-MAP 맵·대본 · EX3-INTEG 통합) — 외전 「빈칸의 현상금」 (docs/specs/ex_s23.md). 2부 엔딩(p2_done) 뒤에 열린다.
  //    side: true · page: 0 = 1부 지도에서 10장 얼어붙은 첨탑으로부터 오른쪽 산맥으로 갈라지는 외전 노드 (town/worldmap.js SIDE_FROM.s23 = 's10')
  //    해금은 s21 · s22 와 같은 세계 지도 고리, 클리어해도 progress.chapter 를 올리지 않는다 (results.js). 보상은 동료 대신 신화 무기 일곱 (아웃트로 give).
  //    대본 s23_intro · s23_t1 · s23_t2 · s23_outro · b_hagen_* = data/story_ex.js ──
  s23: S({ id: 's23', chapter: 23, part: 2, page: 0, side: true, name: '늑대 고개', sub: '북쪽 설원, 사냥꾼들이 돌아오지 않는 고개', theme: 'spire', bg: 'bg/s10_spire', tex: 'tex/tex_ice', tex2: 'tex/tex_castle_stone', tileStyle: 'ice',
    music: 's10', level: 74, darkness: 0.35, darkColor: '#04080e', liquid: 'water', boss: 'b_hagen', rooms: S23, parTime: 600,
    enemies: ['snow_wolf', 'wolf', 'ice_bat', 'frost_wraith', 'frozen_knight', 'ice_golem', 'shadow_hunter', 'mimic'], docs: [], shard: null, heart: null,
    gimmick: { kind: 'wind', dir: 'alt', force: 800, on: 2.0, off: 4.4 }, color: '#ffcf6a', next: null, mapPos: { x: 0.95, y: 0.4 },   // 통합: 0.94·0.34 → 0.95·0.4 (phone2 에서 드라큘라의 왕좌 이름표가 숨겨져서, ex_s23.md §10)
    req: '2부의 끝을 본 뒤, 액수 칸이 빈 현상금 공고가 에슈빌에 날아들면 갈 수 있다' }),
  // ── EX stage s24 (EX4-MAP 맵·대본 · EX4-INTEG 통합) — 외전 「시드는 장미」 (docs/specs/ex_s24.md). 2부 엔딩(p2_done) 뒤에 열린다.
  //    side: true · page: 0 = 1부 지도에서 11장 피의 예배당으로부터 오른쪽 아래 남쪽 기슭으로 갈라지는 외전 노드 (town/worldmap.js SIDE_FROM.s24 = 's11')
  //    해금은 s21–s23 과 같은 세계 지도 고리, 클리어해도 progress.chapter 를 올리지 않는다 (results.js). 보상은 수호신 베스퍼 (아웃트로 recruit).
  //    대본 s24_intro · s24_t1 · s24_t2 · s24_outro · b_bride_* = data/story_ex.js ──
  s24: S({ id: 's24', chapter: 24, part: 2, page: 0, side: true, name: '장미 수녀원', sub: '남쪽 기슭, 백 년 동안 시들지 않은 장미 정원', theme: 'chapel', bg: 'bg/s11_chapel', tex: 'tex/tex_blood_marble', tex2: 'tex/tex_marble', tileStyle: 'blood',
    music: 's11', level: 76, darkness: 0.5, darkColor: '#0a0208', liquid: 'blood', boss: 'b_bride', rooms: S24, parTime: 600,
    enemies: ['bat', 'vampire_bride', 'cursed_nun', 'blood_priest', 'puppet_maiden', 'chandelier_fiend', 'mirror_knight', 'mimic'], docs: [], shard: null, heart: null,
    gimmick: { kind: 'heartbeat', beat: 3.4, warn: 0.9 }, color: '#ff6a8a', next: null, mapPos: { x: 0.88, y: 0.72 },   // mapPos 는 INTEG 가 겹침을 보고 고칠 수 있다 (ex_s24.md §5.1)
    req: '2부의 끝을 본 뒤, 장미 향 나는 붉은 봉랍의 편지가 에슈빌에 날아들면 갈 수 있다' }),
  // ── EX stage s25 (EX5-MAP 맵·대본 · EX5-INTEG 통합) — 외전 「불탄 목장의 밤」 (docs/specs/ex_s25.md). 2부 엔딩(p2_done) 뒤에 열린다.
  //    side: true · page: 0 = 1부 지도에서 1장 불타는 마을로부터 에슈빌 외곽 들판으로 갈라지는 외전 노드 (town/worldmap.js SIDE_FROM.s25 = 's01')
  //    해금은 s21–s24 와 같은 세계 지도 고리, 클리어해도 progress.chapter 를 올리지 않는다 (results.js). 보상은 탈것 모르겐 (아웃트로 recruit).
  //    대본 s25_intro · s25_t1 · s25_t2 · s25_outro · b_charon_* = data/story_ex.js ──
  s25: S({ id: 's25', chapter: 25, part: 2, page: 0, side: true, name: '불탄 목장', sub: '에슈빌 외곽, 밤마다 그날 밤으로 돌아가는 곳', theme: 'village', bg: 'bg/s01_village', tex: 'tex/tex_wood', tex2: 'tex/tex_dirt', tileStyle: 'wood',
    music: 's01', level: 78, darkness: 0.4, darkColor: '#0c0406', liquid: 'water', boss: 'b_charon', rooms: S25, parTime: 600,
    enemies: ['wisp', 'ghost', 'crow', 'wolf', 'skeleton', 'death_knight', 'chain_warden', 'hellhound', 'mimic'], docs: [], shard: null, heart: null,
    gimmick: { kind: 'magma', mode: 'tide', low: 18, high: 15.5, period: 10, hold: 1.8, warn: 1.6 }, color: '#ffb060', next: null, mapPos: { x: 0.05, y: 0.68 },   // mapPos 는 INTEG 가 겹침을 보고 고칠 수 있다 (ex_s25.md §5.1)
    req: '2부의 끝을 본 뒤, 그을린 고삐를 문 흑마가 여관 문을 두드리면 갈 수 있다' }),
  // ── EX stage s26 (CH26-A 맵·대본·보스 · CH26-WIRE 통합) — 외전 「파라켈의 지하 공방」 (docs/specs/ex_s26.md). **7장 클리어 뒤 열리는 첫 1부 외전**.
  //    side: true · part: 1 · page: 0 = 1부 지도에서 7장 연금술 연구소로부터 아래로 갈라지는 외전 노드 (town/worldmap.js SIDE_FROM.s26 = 's07', SIDE_GATE.s26)
  //    클리어해도 progress.chapter 를 올리지 않는다 (results.js). 보상: 보조무기 flask(r5 '@') · 장신구 u_paracel(보스 드롭) · 로어 l35(r3 '@')
  //    대본 s26_intro · s26_t1 · s26_t2 · s26_outro · b_paracel_* = data/story_ex26.js
  //    [ux-fix #1 · #12] sideLabel = 플레이어에게 보이는 장 표시 (「26장」 대신 「외전 Ⅰ」 — chapterLabel) · name = 지도·HUD 의 짧은 이름 (옆의 「지하 묘지」·「지하 수로」와 헷갈리지 않게)
  //    · fullName = 제목 카드(스테이지 첫 배너)의 온전한 이름
  s26: S({ id: 's26', chapter: 26, part: 1, page: 0, side: true, sideLabel: '외전 Ⅰ', name: '파라켈의 공방', fullName: '파라켈의 지하 공방', sub: '연구소 밑, 백 년 동안 불이 꺼지지 않은 곳', theme: 'alchemy', bg: 'bg/s07_alchemy', tex: 'tex/tex_lab', tex2: 'tex/tex_brass', tileStyle: 'lab',
    music: 's07', level: 30, darkness: 0.5, darkColor: '#08060a', liquid: 'poison', boss: 'b_paracel', rooms: S26, parTime: 420,
    enemies: ['slime', 'homunculus', 'flesh_golem', 'plague_doctor', 'acid_turret', 'flea_man', 'mimic'], docs: [], shard: null, heart: null,
    gimmick: null, color: '#d8c070', next: null, mapPos: { x: 0.71, y: 0.63 },   // mapPos 는 겹침을 보고 고칠 수 있다 (ex_s26.md §1)
    req: '7장 연구소를 지난 뒤, 편지를 안은 작은 호문쿨루스가 성당 문 밑으로 기어들면 갈 수 있다 (권장 Lv 28)' }),
  // ── EX stage s27 (Stage 7 EX-STAGE 맵·대본·등록 · EX-BOSS 보스) — 외전 Ⅱ 「돌아오지 못한 수문지기」 (docs/specs/ex_s27.md). **10장 클리어 뒤 열리는 둘째 1부 외전**.
  //    side: true · part: 1 · page: 0 = 1부 지도에서 8장 지하 수로로부터 아래로 갈라지는 외전 노드 (town/worldmap.js SIDE_FROM.s27 = 's08', SIDE_GATE.s27)
  //    클리어해도 progress.chapter 를 올리지 않는다 (results.js). 보상: 장신구 u_johan(보스 드롭) · 로어 l36(r3 '@') · 업적 st_s27
  //    대본 s27_intro · s27_t1 · s27_t2 · s27_outro · b_johan_* = data/story_ex27.js. 권장 Lv 35–41 (12장 → 13장 사이 빈 구간)
  s27: S({ id: 's27', chapter: 27, part: 1, page: 0, side: true, sideLabel: '외전 Ⅱ', name: '잠긴 수문', fullName: '돌아오지 못한 수문지기', sub: '지하 수로 밑, 끝내 닫히지 않은 셋째 수문', theme: 'waterway', bg: 'bg/s08_waterway', tex: 'tex/tex_wet_stone', tex2: 'tex/tex_castle_stone', tileStyle: 'wet',
    music: 's08', level: 37, darkness: 0.6, darkColor: '#030a0c', liquid: 'water', boss: 'b_johan', rooms: S27, parTime: 420,
    enemies: ['merman', 'killer_fish', 'frog_demon', 'drowned', 'water_spirit', 'bat', 'ice_bat', 'mimic'], docs: [], shard: null, heart: null,
    gimmick: null, color: '#9ad0e0', next: null, mapPos: { x: 0.50, y: 0.88 },   // mapPos 는 겹침을 보고 고칠 수 있다 (ex_s27.md §1)
    req: '10장 첨탑을 지난 뒤, 에슈빌의 우물이 검게 차오르면 갈 수 있다 (권장 Lv 35)' }),
  arena: S({ id: 'arena', chapter: 0, name: '피의 투기장', sub: '서바이벌 & 보스 러시', theme: 'arena', bg: 'bg/s_arena', tex: 'tex/tex_castle_stone', tex2: 'tex/tex_dirt', tileStyle: 'stone',
    music: 'arena', level: 10, darkness: 0.3, boss: null, rooms: ARENA, parTime: 600, intro: null, outro: null,
    enemies: [], next: null, mapPos: { x: 0.3, y: 0.3 } }),
};
for (const id in FOE) STAGES[id].foe = { ...FOE[id], stage: id };   // stage: 이 장의 이름표를 단 월드에만 걸린다 (foeDiff)
/** 1부 스테이지 (월드맵 첫 쪽, 서바이벌 적 풀 등 1부만 쓰는 곳) */
export const STAGE_ORDER_P1 = ['s01', 's02', 's03', 's04', 's05', 's06', 's07', 's08', 's09', 's10', 's11', 's12', 's13'];
/** 2부 스테이지 중 STAGES 에 실제로 있는 것만 (맵이 한 묶음씩 들어와도 모든 소비처가 그대로 동작). 끝의 s21 … s27 은 외전 (side: true; s26 · s27 은 part 1 — 7장 · 10장 클리어로 열린다).
 *  s26 · s27 은 1부 외전이지만 STAGE_ORDER_P1 (지도·서바이벌·탑·슬롯이 쓰는 1부 장 사슬) 에는 넣지 않는다 */
export const STAGE_ORDER_P2 = ['s14', 's15', 's16', 's17', 's18', 's19', 's20', 's21', 's22', 's23', 's24', 's25', 's26', 's27'].filter((id) => STAGES[id]);   // [hook:p2]
/** 외전 스테이지 (STAGES[id].side — 이야기 장 수·엔딩 판정에는 들지 않는다). s21–s25 는 2부 엔딩 뒤, s26 은 7장 클리어 뒤 세계 지도가 연다 */
export const SIDE_STAGES = STAGE_ORDER_P2.filter((id) => STAGES[id].side);
/** 2부 엔딩 뒤 열리는 외전 (s21–s25). s26 은 1부 외전 — 7장 클리어로 열린다 (docs/specs/ex_s26.md §1) */
export const SIDE_STAGES_P2 = SIDE_STAGES.filter((id) => (STAGES[id].part ?? 2) === 2);
/** 이 스테이지가 외전인가 */
export const isSideStage = (id) => !!STAGES[id]?.side;
const ROMAN_CH = ['', 'I', 'II', 'III', 'IV', 'V', 'VI', 'VII', 'VIII', 'IX', 'X', 'XI', 'XII', 'XIII', 'XIV', 'XV', 'XVI', 'XVII', 'XVIII', 'XIX', 'XX', 'XXI'];
/**
 * 플레이어에게 보이는 장 표시 — 장 번호를 보여 주는 모든 화면이 이 함수 하나로 만든다 (replay #1: 1부 외전 s26 이 7장 플레이어에게 「26장」으로 보였다).
 * stage.sideLabel(지금은 s26 의 「외전 Ⅰ」)이 있으면 어느 모양이든 그 이름을 쓰고, 없으면 화면마다 예전 표기 그대로다 (s01–s25 는 바뀌지 않는다).
 *  'ko'    : 「7장」 · 외전 「외전」              — 세계 지도 접힌 막대 · 성당 악몽 토벌 칸 · 명예의 전당
 *  'num'   : 「7장」 · 외전도 「21장」           — 스테이지 HUD 왼쪽 위 줄
 *  'je'    : 「제7장」 · 외전 「외전」            — 아케이드 스테이지 연습 줄
 *  'en'    : 「CHAPTER 7」                     — 스테이지 첫 배너 · 일시정지 정보 카드
 *  'roman' : 「CHAPTER VII」 · 외전 「SIDE STORY · 외전」 (sideLabel 이 있으면 「SIDE STORY · 외전 Ⅰ」) — 세계 지도 정보판
 * 투기장(chapter 0) 등 장 번호가 없으면 ''.
 */
export function chapterLabel(stage, form = 'ko') {
  if (!stage) return '';
  const sl = stage.sideLabel;
  if (form === 'roman') return stage.side ? `SIDE STORY · ${sl ?? '외전'}` : stage.chapter ? `CHAPTER ${ROMAN_CH[stage.chapter] ?? stage.chapter}` : '';
  if (sl) return sl;
  if (form === 'en') return stage.chapter ? `CHAPTER ${stage.chapter}` : '';
  if ((form === 'ko' || form === 'je') && stage.side) return '외전';
  if (form === 'je') return stage.chapter ? `제${stage.chapter}장` : '';
  return stage.chapter ? `${stage.chapter}장` : '';
}
/** 제목 카드에 쓰는 온전한 이름 (fullName 이 없으면 name) */
export const stageTitle = (stage) => stage?.fullName ?? stage?.name ?? '';
/** 전체 스테이지 순서 (1부 + 있는 2부). 1부만 필요한 곳은 STAGE_ORDER_P1 을 쓴다 (MASTER_PLAN §1.14) */
export const STAGE_ORDER = [...STAGE_ORDER_P1, ...STAGE_ORDER_P2];
export const RELICS = ['k_relic_1', 'k_relic_2', 'k_relic_3', 'k_relic_4', 'k_relic_5'];
/** 2부 별의 조각 (s14~s19 각 1개) · 세계의 심장 (s14~s19 각 1개, 6개를 모두 되찾으면 s20 이 열린다) */
export const SHARDS = ['k_star_1', 'k_star_2', 'k_star_3', 'k_star_4', 'k_star_5', 'k_star_6'];   // [hook:p2]
export const HEARTS = ['k_heart_1', 'k_heart_2', 'k_heart_3', 'k_heart_4', 'k_heart_5', 'k_heart_6'];   // [hook:p2]
