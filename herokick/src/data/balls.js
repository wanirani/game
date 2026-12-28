// src/data/balls.js — 공 도감: 월드컵 시대를 떠올리게 하는 독자 디자인 12개 + 지금의 기본 공. 담당 gfx-chars (순수 자료, 들여오는 것 없음).
//# allFunctionsCalledOnLoad
//
// 저작권 · 상표: 실제 공인구의 이름 · 만든 회사 · 로고 · 상표 · 무늬 그림을 쓰지도, 따라 그리지도 않는다. 각 시대의 일반적인 특징
// (짓는 법, 조각 수와 배치, 색의 갈래, 무늬의 결)만 빌려 새로 지은 무늬다. 이름은 "연도 + 특징" 의 설명으로만 짓는다.
//
// look — 그림. tools/blender/balls.py 가 이 표를 읽어 조각 배치(구면 보로노이)와 무늬를 절차로 그려
//        assets/balls/<id>.webp (색, 1024 × 512 등장방형 — 40 KB 에 들지 않으면 768 × 384) · <id>_h.webp (높이, 512 × 256, 이음매 홈 · 바늘땀 · 끈) ·
//        <id>_icon.webp (128 × 128 미리보기, 투명 배경) 을 굽는다. 런타임(src/gfx/chars/ballskin.js)은 roughness · sheen 을 재질에 쓴다.
//   layout  'strips12' 끈 가죽 (정육면체 면 × 띠 2) · 'strips18' 띠 가죽 (면 × 띠 3, 배구공처럼 엇갈림) · 'trunc32' 오각 12 + 육각 20 ·
//           'panel14' 6 + 8 · 'octa8' 삼각 8 · 'cube6' 6 · 'dodeca12' 오각 12.  twist > 0 이면 이음매가 바람개비처럼 휜다
//   motif   조각 위의 무늬 (balls.py 의 MOTIFS).  base · panel2 바탕 두 색, accents 무늬 색, seam 이음매 어둡기 0…1,
//           seamW 이음매 반폭(밀리라디안), stitch 바늘땀, roughness · sheen(겉칠 광택 0…1), wear 낡음 0…1, grain 겉면 결 0…1
//
// phys — 물리 성격. **아직 시뮬레이션이 읽지 않는다** (SIM_READS_BALL_PHYS = false — 연결 요청은 아래 주석과 보고서).
//        모두 BALANCE.ball 의 지금 값에 곱하는 배율이고 1 ± BALL_PHYS_RANGE(12%) 안이다. 가죽 시대는 무겁고 덜 휘며 덜 튀고,
//        매끈한 현대 공은 가볍고 무회전으로 더 흔들린다.
//   mass    질량 배율 — 같은 발길질의 초속도 ÷ √mass (규칙은 이것 하나: 1.12 → 초속도 −5.5 %) · 몸에 맞고 튀는 힘 ÷ √mass
//   drag    공기 저항 배율 — k = pitch.airDrag × drag (k 에만 — 휘는 힘에는 넣지 않는다)
//   magnus  휘는 힘 배율 — mk = BALANCE.ball.magnus × magnus × (pitch.airDrag / airDragStd) (감아차기 · 커브). drag 를 mk 에 넣으면
//           가죽 공(drag 1.10)이 오히려 2010 공보다 더 휘어 뜻이 뒤집힌다 — 가죽 0.88 · 현대 1.06 의 차이가 그대로 보여야 한다
//   knuckle 무회전 흔들림 배율 — 무회전 슛이 들어오면 그 흔들림 세기 × knuckle (지금 시뮬레이션에는 흔들림이 없다)
//   bounce  반발 배율 — surface.ballBounce × bounce (바운스 수직 속도)
//
// 연결 요청 (sim 담당이 할 일 — 여기서는 고치지 않는다):
//   경기 설정 cfg.ball(공 id)을 받아 getBall(id).phys 를 match.core 에 한 번 담고, physics.js 의 envOf() 에서
//   k = pitch.airDrag × P.drag, mk = BALANCE.ball.magnus × P.magnus × (pitch.airDrag / BALANCE.ball.airDragStd) (P.drag 는 k 에만),
//   bounce() 의 e × P.bounce, ballKick 의 초속도 ÷ √P.mass 로 쓴다. 합친 효과의 한계: 같은 슛의 사거리 · 체공 시간이
//   classic 대비 ±12 % 안 (simtest 에 공마다 같은 슛 · 로빙 · 감아차기를 쏘아 재는 경우를 넣는다 — 넘으면 표를 줄인다).
//   리플레이 · 결정론: 공 id 는 경기 설정의 일부여야 한다 (같은 시드 + 같은 공 = 같은 경기).

export const BALL_DEFAULT = 'classic';
export const BALL_PHYS_RANGE = 0.12;
export const SIM_READS_BALL_PHYS = true;

const P = (mass, drag, magnus, knuckle, bounce) => Object.freeze({ mass, drag, magnus, knuckle, bounce });
const L = (o) => Object.freeze({ twist: 0, panel2: o.base, accents: [], seam: 0.5, seamW: 6, stitch: false, roughness: 0.5, sheen: 0, wear: 0, grain: 0, ...o, accents: Object.freeze([...(o.accents || [])]) });

/** 목록의 차례 = 보여 줄 차례 (기본 공이 먼저, 그다음 연도순) */
export const BALLS = Object.freeze([
  Object.freeze({
    id: 'classic', name: '풍운 기본 공', year: 0, era: '기본',
    desc: '풍운 리그의 기본 공입니다. 짙은 남색과 흰 조각이라 어느 시점에서도 회전이 잘 보입니다.',
    look: L({ layout: 'glb', motif: 'none', base: '#f2f2ee', panel2: '#1d1f26', seam: 0.4, roughness: 0.85 }),
    phys: P(1, 1, 1, 1, 1), asset: null,
  }),
  Object.freeze({
    id: 'laced_1930', name: '1930 끈 가죽 공', year: 1930, era: '가죽 · 끈',
    desc: '굵은 가죽끈으로 입구를 꿰맨 갈색 띠 가죽공입니다. 무겁고 덜 휘며 덜 튑니다.',
    look: L({ layout: 'strips12', motif: 'lace', base: '#a8703f', panel2: '#74462a', accents: ['#eadcbc', '#2e1a0e'], seam: 0.8, seamW: 7, stitch: true, roughness: 0.74, sheen: 0.06, wear: 0.85, grain: 0.9 }),
    phys: P(1.12, 1.10, 0.89, 0.88, 0.89),   // magnus 0.88 → 0.89: 휨이 classic 의 −12.4% 로 한계를 넘어 줄임 (FOOTBALL2 6.4 의 5번, simtest ballphys BL2)
  }),
  Object.freeze({
    id: 'leather18_1954', name: '1954 18조각 가죽 공', year: 1954, era: '가죽 · 띠 18',
    desc: '띠 모양 가죽 18조각을 엇갈려 이은 호박색 공입니다. 끈이 사라진 1950년대의 모양입니다.',
    look: L({ layout: 'strips18', motif: 'valve', base: '#d6984c', panel2: '#a86a30', accents: ['#4a2c14', '#f3d9a6'], seam: 0.75, seamW: 6, stitch: true, roughness: 0.64, sheen: 0.14, wear: 0.6, grain: 0.75 }),
    phys: P(1.09, 1.07, 0.90, 0.90, 0.93),
  }),
  Object.freeze({
    id: 'bw32_1970', name: '1970 흑백 32면 공', year: 1970, era: '흑백 32면',
    desc: '검은 오각 12조각과 흰 육각 20조각입니다. 흑백 중계 화면에서도 공이 잘 보이게 한 모양입니다.',
    look: L({ layout: 'trunc32', motif: 'none', base: '#ede4cf', panel2: '#22211f', seam: 0.6, seamW: 5, stitch: true, roughness: 0.52, sheen: 0.18, wear: 0.3, grain: 0.35 }),
    phys: P(1.05, 1.04, 0.95, 0.92, 0.96),
  }),
  Object.freeze({
    id: 'curvtri_1978', name: '1978 곡선 삼각 공', year: 1978, era: '곡선 삼각',
    desc: '흰 육각마다 굽은 변의 검은 삼각을 찍은 32면 공입니다. 구르면 삼각이 바퀴처럼 돕니다.',
    look: L({ layout: 'trunc32', motif: 'reuleaux', base: '#f4f1ea', panel2: '#f4f1ea', accents: ['#17181d', '#f4f1ea'], seam: 0.4, seamW: 4.5, stitch: true, roughness: 0.5, sheen: 0.22, wear: 0.22, grain: 0.25 }),
    phys: P(1.04, 1.03, 0.96, 0.93, 0.97),
  }),
  Object.freeze({
    id: 'lattice_1990', name: '1990 흑백 격자 공', year: 1990, era: '흑백 격자',
    desc: '두 줄 검은 띠가 그물처럼 엮인 흑백 문양 공입니다. 합성 가죽이라 물을 덜 먹습니다.',
    look: L({ layout: 'trunc32', motif: 'lattice', base: '#f5f4ef', accents: ['#131418', '#f5f4ef', '#6d7079'], seam: 0.32, seamW: 4, stitch: true, roughness: 0.46, sheen: 0.28, wear: 0.12, grain: 0.15 }),
    phys: P(1.02, 1.02, 0.98, 0.95, 0.99),
  }),
  Object.freeze({
    id: 'stars_1998', name: '1998 별 고리 공', year: 1998, era: '별 · 고리',
    desc: '남색 별을 빨강과 금빛 고리로 두른 32면 공입니다. 공에 세 가지 색이 처음 오른 시대의 모양입니다.',
    look: L({ layout: 'trunc32', motif: 'rings3', base: '#f6f6f2', accents: ['#1d2f72', '#c9202f', '#d8a632'], seam: 0.3, seamW: 4, stitch: true, roughness: 0.42, sheen: 0.32, wear: 0.08, grain: 0.1 }),
    phys: P(1.00, 1.00, 1.02, 0.97, 1.01),
  }),
  Object.freeze({
    id: 'swirl_2002', name: '2002 금빛 소용돌이 공', year: 2002, era: '금빛 소용돌이',
    desc: '오각 자리마다 금빛 소용돌이 팔과 가운데 붉은 점을 찍은 공입니다. 반발이 크고 빠릅니다.',
    look: L({ layout: 'trunc32', motif: 'swirl5', base: '#f7f5ee', accents: ['#d6a419', '#b3132f', '#2b2b30'], seam: 0.25, seamW: 3.5, roughness: 0.38, sheen: 0.4, wear: 0.05, grain: 0.06 }),
    phys: P(0.99, 0.98, 1.05, 1.00, 1.04),
  }),
  Object.freeze({
    id: 'panel14_2006', name: '2006 14조각 공', year: 2006, era: '14조각',
    desc: '굽은 날개 6조각과 작은 삼각 8조각을 열로 붙인 공입니다. 이음매가 적어 더 둥급니다.',
    look: L({ layout: 'panel14', twist: 0.55, motif: 'wing', base: '#f8f8f6', panel2: '#18191e', accents: ['#2f6fc0', '#f8f8f6'], seam: 0.35, seamW: 3.5, roughness: 0.38, sheen: 0.42, wear: 0.03, grain: 0.05 }),
    phys: P(0.98, 0.97, 1.06, 1.06, 1.04),
  }),
  Object.freeze({
    id: 'smooth8_2010', name: '2010 8조각 매끈 공', year: 2010, era: '8조각 매끈',
    desc: '매끈한 8조각에 얕은 홈을 판 공입니다. 회전 없이 차면 흔들리며 날아갑니다.',
    look: L({ layout: 'octa8', motif: 'wave2', base: '#fafaf8', accents: ['#123f8f', '#ff6a3c', '#26b27a'], seam: 0.45, seamW: 3.2, roughness: 0.32, sheen: 0.55, wear: 0, grain: 0.08 }),
    phys: P(0.97, 0.94, 1.02, 1.12, 1.06),
  }),
  Object.freeze({
    id: 'pinwheel6_2014', name: '2014 6조각 바람개비 공', year: 2014, era: '6조각 바람개비',
    desc: '바람개비 모양 6조각에 겉면이 오돌토돌한 공입니다. 앞 시대의 매끈한 공보다 덜 흔들리고 곧게 납니다.',
    look: L({ layout: 'cube6', twist: 0.9, motif: 'arc3', base: '#f9f9f6', accents: ['#00a3c4', '#e2307f', '#93c42c', '#1b1d24'], seam: 0.5, seamW: 3.2, roughness: 0.4, sheen: 0.38, wear: 0, grain: 0.3 }),
    phys: P(0.99, 0.98, 1.03, 0.98, 1.02),
  }),
  Object.freeze({
    id: 'pixel_2018', name: '2018 픽셀 모자이크 공', year: 2018, era: '픽셀 모자이크',
    desc: '6조각 위에 네모 점을 모자이크로 흩뿌린 공입니다. 멀리서도 회전이 또렷합니다.',
    look: L({ layout: 'cube6', twist: 0.6, motif: 'pixels', base: '#f8f8f5', accents: ['#0f2a5e', '#3a7bd6', '#9ac5ff', '#e2b23a'], seam: 0.45, seamW: 3.2, roughness: 0.36, sheen: 0.45, wear: 0, grain: 0.12 }),
    phys: P(0.99, 0.97, 1.04, 1.06, 1.03),
  }),
  Object.freeze({
    id: 'speed_2022', name: '2022·2026 고속 매끈 공', year: 2022, era: '고속 매끈',
    desc: '얇은 판을 붙이고 잔홈을 새긴 고속 공입니다. 빠르고, 무회전이면 잘 흔들립니다.',
    look: L({ layout: 'dodeca12', twist: 0.6, motif: 'streaks', base: '#fbfbf9', accents: ['#00bcd6', '#7a3cff', '#ff3d7f', '#ffcf2e'], seam: 0.35, seamW: 3, roughness: 0.3, sheen: 0.58, wear: 0, grain: 0.2 }),
    phys: P(0.98, 0.95, 1.06, 1.08, 1.04),
  }),
].map((b) => (b.asset === null ? b : Object.freeze({ ...b, asset: Object.freeze({ albedo: 'balls/' + b.id + '.webp', bump: 'balls/' + b.id + '_h.webp', icon: 'balls/' + b.id + '_icon.webp' }) }))));

const BY_ID = new Map(BALLS.map((b) => [b.id, b]));

/** → 공 하나 (모르는 id · 빈 값이면 기본 공). UI 의 공 고르기와 렌더가 같이 쓴다 */
export function getBall(id) { return BY_ID.get(typeof id === 'string' ? id : '') || BY_ID.get(BALL_DEFAULT); }

/** → 모든 공 (보여 줄 차례) */
export function listBalls() { return BALLS; }

/** id 가 도감에 있는가 */
export function hasBall(id) { return typeof id === 'string' && BY_ID.has(id); }

/** → 미리보기 그림의 assets/ 아래 경로. 기본 공도 balls/classic_icon.webp 가 있다 */
export function ballIcon(id) { const b = getBall(id); return b.asset ? b.asset.icon : 'balls/' + b.id + '_icon.webp'; }
