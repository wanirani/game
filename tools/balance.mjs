// 밸런스 시뮬레이터: 스테이지별 예상 레벨/장비로 일반 적·보스 처치 타수와 받는 피해 비율을 표로 출력
// 사용: node tools/balance.mjs [difficulty=normal] [charId=kael] [--check] [--strict] [--json] [--acc] [--docs] [--no-quests] [--seed N] [--k …]
//   --check : 2부 행(s14–s20)을 world2 §15 목표와 비교해 벗어난 칸을 나열하고, 하나라도 벗어나면 종료 코드 1.
//             카엘은 표의 범위 그대로. 다른 영웅은 "1부 기준 보정" 범위: 카엘 범위 × (그 영웅 ÷ 카엘, s11–s13 평균 비율) ±30%.
//             1부에서 이미 정해진 영웅 개성(예: 브란 가디언 피해 감소 25%, 빅터·리아 무방비)은 2부 데이터로 바꿀 수 없으므로
//             2부 데이터가 모든 영웅에게 같은 난이도 곡선을 주는지를 본다. 레벨(진입 시)은 영웅과 무관 → 표 범위 그대로.
//   --strict: 다른 영웅도 카엘 범위를 ±30% 넓힌 범위로 판정 (world2 §15 문구 그대로 — 1부 직업 설계상 브란/빅터/리아/세라는 통과 불가)
//   --json  : 표 대신 JSON 한 덩어리 (다른 도구가 읽기용)
//   --acc   : 장신구 2칸(반지·목걸이, 같은 단계·희귀도)도 장착한 기준 (기준 실행은 무기·몸통·머리·망토 4칸)
//   --docs  : 지난 스테이지의 비전서 능력치(d01 질풍보 등)를 반영
//   --no-quests: 메인 퀘스트 보상 경험치를 빼고 잰다 (BAL-TUNE 전의 기준 실행). 기본은 더한다 — 메인 퀘스트 20개는 모두 auto 라
//             스테이지를 깨면 누구나 받는다 (game/quests.js check(), bal_audit.md §3).
//             --ng 는 예외: ngplus.md §3.4 모형 그대로 회차 실행·1회차 기준 실행 모두 퀘스트 경험치 없이 (상한을 그 모형으로 맞췄다; --quests 로 넣는다).
//   --job ID: 그 2차 직업의 길로 간 영웅 (기본은 10/25 레벨에서 첫 갈래)
//   --money : 돈의 흐름 표 (팔지 않는 영웅의 장마다 수입 · 가게 한 벌 값 · 남는 돈)
//   --foes  : (--json 과 함께) 줄마다 적 종류별 타수·받는 피해 foes: [{ id, n, hits(소수), taken }] — 장의 보정(stages.js FOE)을 맞출 때
//   --seed N: 옵션(affix) 추첨 시드 (기본 1). 같은 데이터 → 같은 표.
//   --k 'bexp=0.4,eatk=0.9,bexp.b_chaos=0.5' : 데이터 조정 가정(what-if) 배율. 이름만 쓰면 2부 스테이지(s14–s20)의
//             모든 적/보스에, 이름.id 를 쓰면 그 적/보스 하나에(1부 포함) 적용. 이름: eexp ehp eatk (일반 적 경험치·체력·공격),
//             bexp bhp batk (보스 경험치·체력·공격). 데이터 파일은 바꾸지 않는다 — FIX-DATA 요청 값을 고르는 용도.
//   --ng N  : 회차 「피의 윤회」 N(1–9, 세기는 3 에서 멈춤)의 표 (docs/specs/ngplus.md §3.4). 영웅 모형 = 1회차 끝 상태:
//             N = 1 은 Lv 70 시작 · 강화 +12, N ≥ 2 는 Lv 99 · +15 (7장마다 +1, ≤ 15), 7단계 희귀도 4 · 장신구 둘 · 비전서 전부
//             (--acc/--docs 와 상관없이; 시드는 설계 시뮬레이션과 같은 레벨 기준). 적·보스 값은 게임과 같은 NG.ngWorld()
//             (src/game/ngplus.js — 공식을 여기에 복사하지 않는다), elv = 회차 적 레벨, enh = 그 행의 무기 강화.
//             --check 와 함께면 모든 난이도에서 (world2 §15 목표 대신): 회차 행(s01–s20, 외전 제외)의 최댓값 ÷ 같은 영웅·난이도
//             1회차 기준 실행의 2부(s14–s20) 최댓값 — 받는 피해(bossTaken·takenMed) ≤ 1.15 / 1.45 / 1.65 (N = 1 / 2 / 3 이상; bossTaken 의 N = 1 은 1.21),
//             보스 타수(bossHits) ≤ 1.15, 표의 숫자가 모두 유한. 하나라도 벗어나면 종료 코드 1.
//   --nm [all|<영웅>,…] : 「악몽의 군주」 25 악몽 (Stage 5 P3b, tools/qa/lib/balance_nm.mjs — 기본 표는 계산하지 않는다). 위치 인자 난이도(normal | hard | …)로.
//             영웅 = 위치 인자 영웅(기본 kael) · 'all' = 일곱 영웅 모두. 권장 레벨(이야기 + 10) 영웅의 보스 타수 ÷ 이야기 보스 타수, 보스 1타(모션 1.2) %,
//             이야기 대비 1타(vsStory), 비틀기 위험 1타 %, 넘친 레벨 열 r20 · r40 · r99 (권장 + 20 · 권장 + 40 · Lv 99 영웅의 타수 비),
//             진짜 NmDirector 를 가짜 월드에서 120초 돌린 빈 길 통계 (laneMax · warnMin). --check (모든 난이도에서 쓴다, 카엘 기준 — 다른 영웅 ±30%):
//             타수 비 1.3–1.9 밖 · 1타 > 쉬움 12.5 / 보통 25 / 어려움 28% · 이야기 대비 > 1.25 · 권장+20 타수 비 < 0.9 · Lv99 타수 비 가운데값 > 2.5 ·
//             laneMax > 1 · warnMin < 0.6 → 종료 코드 1 (NM-TUNE: p3_verify MAJOR-1·2 결정). --json · --secs S
//   --asc all|t3|hidden|<id>[,<id>] : 초월 28 · 비전 7 을 그 2차 직업과 견준다 (classes_t3 §2.8 · §11.2; 기본 표는 계산하지 않는다).
//             본체는 tools/qa/lib/balance_asc.mjs (+ Node 결투장 tools/qa/lib/asc_arena.mjs — 진짜 Player·hitTarget·특성 훅).
//             ① §2.8 자료 예산 ② 능력치 층(닫힌 식: Δ공격 효율 ≤ +12 %, ΔeHP ≤ +15 %, Lv 70/75) ③ 특성 층(대본 싸움 mob/pack/boss/kill/calm/siege:
//             sig = asc ÷ (asc − 특성 항목), stat, tot, siege eHP) ④ 시련 14개 길이 모형. 위치 인자 영웅(예: normal kael --asc all)을 주면 그 영웅만.
//             --check: ①·② 위반 · 특성 오류/경고 · 지속 sig > +20 % (비전 +30 %) · 시련 보스를 못 쓰러뜨림 · 시련 처치 시간 비율이
//             Ⅰ/Ⅱ 목표(balance_asc.mjs TRIAL_TARGET)의 ×0.75–×1.33 밖 · 특성 문구 숫자가 N 표에 없음(⑤) → 종료 코드 1 (나머지는 경고).
//             난이도 위치 인자(normal | hard | …)는 결투장·시련 모형에 그대로 쓴다 (예: node tools/balance.mjs hard --asc all --check).
//             --md FILE: 마크다운 표 · --seeds N (기본 3) · --secs S (기본 40) · --modes mob,pack,… · --no-trials · --json
//
// 기준 실행 (world2 §15): 보통 난이도, 1레벨에서 시작해 스테이지마다 일반 적 85% + 보스 처치 경험치 + 메인 퀘스트 경험치를 쌓는다.
// 장비 = tierForLevel(레벨) 단계(최대 7) 상위형 베이스, 희귀도 min(4, 1+floor(i/4)), 강화 min(12, floor(i*0.8))
// (몸통 ×0.7, 머리 ×0.5, 망토 0). 직업은 10/25 레벨에서 첫 번째 갈래. 옵션 추첨은 시드 5개 평균.
//
// 열: hitsMed/hitsMax/bossHits = 기본기 1타(모션 배율 1.0) 기준 타수 — §15 목표의 단위.
//     bossSec = 지상 기본 콤보(모션 배율 × feel_hit.js MV_SCALE, 다단히트 포함)를 쉬지 않고 넣을 때 보스 처치 시간(초, 참고용;
//     공격 속도 스탯·스킬·필살기 제외). 머리글의 mvHit = 그 콤보의 1타 평균 배율 (채찍 MV_SCALE 상향이 여기에 보인다).
//     bossSec 와 타수·받는 피해 열은 무속성 — §15 목표와 --check 는 이 값으로 본다 (속성을 넣으면 띠가 영웅·무기마다 움직인다).
//     el / elMul / bossSecEl = 장착한 기준 무기의 속성을 넣은 값 (BAL-TUNE, bal_audit.md 권고 3): 콤보 동작마다 속성 = 동작의 element
//     (지팡이 기본기는 신성) 또는 무기 element, 배율 = (1 + 영웅 속성 %) × 보스 약점 1.6 / 저항 0.5 / 면역 0 (combat.js computeDamage 와 같다).
//     el = 콤보의 속성(섞이면 a/b), elMul = 무속성 대비 콤보 피해 배율, bossSecEl = bossSec ÷ elMul. 실제 엔진에서는 속성이 싸움 길이를
//     2배까지 바꾼다 (신성 채찍 카엘 하겐 31초 · 무속성 58초) — 보스를 맞출 때는 두 값을 함께 본다.
//     bossTakenMag = 같은 세기의 보스 술법 한 번. 1~7장 보스(bosses_a.js)의 술법만 type 'mag' 라 마법 저항으로 막고, 8장 뒤 보스의 술법은 모두 방어력으로 막는다
//       (tools/qa/boss_hits.mjs 로 스물다섯 장을 돌려 확인) × 보스의 spell.k. 2026-12-22 까지는 모든 보스를 마법 저항으로 세어 11·12장에 실제로는 없는 혹(리아 29·30%)이 보였다.
//       그 옛 값(정말 마법이라면)은 --json 의 ifRes 에 남긴다. --check: 9~25장 ≤ 25% · 11·12장 ≤ 10·13장 평균 × 1.15 (일곱 영웅 모두)
//     takenMed / bossTaken = 적 1타(보스는 모션 1.2) 피해가 최대 HP 에서 차지하는 %.
import { STAGES, STAGE_ORDER } from '../src/data/stages.js';
import { ENEMIES } from '../src/data/enemies.js';
import { BOSSES } from '../src/data/bosses.js';
import { BOSSES_A } from '../src/data/bosses_a.js';
import { QUESTS } from '../src/data/quests.js';
import { getDiff, DIFF, foeDiff } from '../src/data/difficulty.js';
import { enemyStats } from '../src/game/enemy.js';
import { computeStats, expToNext } from '../src/game/stats.js';
import { newHero } from '../src/game/progression.js';
import { makeItem, baseIdFor, tierForLevel } from '../src/data/items.js';
import { CHARACTERS } from '../src/data/characters.js';
import { CLASSES } from '../src/data/classes.js';
import { MOVESETS } from '../src/data/movesets.js';
import { MV_SCALE } from '../src/data/feel_hit.js';
import { DOCS as ALL_DOCS } from '../src/data/lore.js';
import * as NG from '../src/game/ngplus.js';

const argv = process.argv.slice(2);
const flag = (n) => argv.includes('--' + n);
const optv = (n, d) => { const i = argv.indexOf('--' + n); return i >= 0 && argv[i + 1] && !argv[i + 1].startsWith('--') ? argv[i + 1] : d; };
const pos = argv.filter((a, i) => !a.startsWith('--') && !(i > 0 && ['--seed', '--k', '--ng', '--asc', '--md', '--seeds', '--secs', '--modes', '--nm', '--job'].includes(argv[i - 1])));
const diffId = pos[0] || 'normal', charId = pos[1] || 'kael';
const CHECK = flag('check'), STRICT = flag('strict'), JSON_OUT = flag('json'), ACC = flag('acc'), DOCS = flag('docs');
const SEED = Number(optv('seed', 1)) || 1;
const SEEDS = 5, FOES = flag('foes');
// --job <2차 직업 id>: 첫 갈래 대신 그 직업의 길로 간다 (직업마다의 맷집·화력 표 — docs/specs/balance_2026_12.md §3)
const JOB = optv('job', null);
if (JOB && !CLASSES[JOB]) { console.error(`알 수 없는 직업: ${JOB}`); process.exit(2); }
const nextJob = (c) => c.next.find((n) => JOB && (n === JOB || CLASSES[n].next?.includes(JOB))) ?? c.next[0];
const NG_N = flag('ng') ? Number(optv('ng', NaN)) : 0;   // 회차 (docs/specs/ngplus.md §3.4)
// 메인 퀘스트 경험치: 1회차 표는 기본 포함 (BAL-TUNE). --ng 는 ngplus.md §3.4 모형 그대로(퀘스트 경험치 없음 — 상한 1.15/1.45/1.65 를 그 모형으로 맞췄다), --quests 로 넣는다
const QUESTS_ON = NG_N ? flag('quests') : !flag('no-quests');
if (flag('ng') && !(Number.isInteger(NG_N) && NG_N >= 1 && NG_N <= 9)) { console.error(`--ng 는 1–9 정수 (${optv('ng', '')})`); process.exit(2); }
// getDiff 는 모르는 id 를 보통으로 바꾼다 — 오타(예: hardd)가 보통 난이도 표를 'hardd' 라는 이름으로 내지 않게 막는다
if (!DIFF[diffId]) { console.error(`알 수 없는 난이도: ${diffId} (${Object.keys(DIFF).join(', ')})`); process.exit(2); }
const diff = getDiff(diffId);
if (!CHARACTERS[charId]) { console.error(`알 수 없는 영웅: ${charId} (${Object.keys(CHARACTERS).join(', ')})`); process.exit(2); }
// ── 초월·비전 (--asc): 기본 표 대신 tools/qa/lib/balance_asc.mjs (게임 모듈은 이때만 불러온다 — 기본 실행은 그대로) ──
const ASC_SEL = flag('asc') ? optv('asc', 'all') : null;
if (ASC_SEL) {
  // 난이도: 결투장 월드·허수아비(Enemy diff)·시련 보스(prepareTrial 의 그 난이도 bossHp × 시련 배율)·s20 기준이 같은 난이도 (능력치 층은 난이도와 무관)
  const { runAsc } = await import('./qa/lib/balance_asc.mjs');
  const modes = optv('modes', '') ? optv('modes', '').split(',').map((x) => x.trim()).filter(Boolean) : undefined;
  try {
    process.exitCode = await runAsc({
      sel: ASC_SEL, charFilter: pos[1] ?? null, check: CHECK, mdPath: optv('md', null), json: JSON_OUT, diff: diffId,
      seeds: Math.max(1, Number(optv('seeds', 3)) || 3), secs: Math.max(5, Number(optv('secs', 40)) || 40), modes, trials: !flag('no-trials'),
    });
  } catch (e) { console.error(String(e?.message ?? e)); process.exitCode = 2; }
}
// ── 돈의 흐름 (--money): 장마다 버는 골드와 그때 가게의 가장 좋은 한 벌 값 (tools/qa/lib/balance_money.mjs) ──
if (flag('money')) { const { runMoney } = await import('./qa/lib/balance_money.mjs'); process.exit(runMoney({ diff, diffId, wtype: CHARACTERS[charId].weaponType, json: JSON_OUT })); }
// ── 「악몽의 군주」 (--nm): 기본 표 대신 tools/qa/lib/balance_nm.mjs (악몽 목표는 난이도마다 같은 띠 — --check 를 모든 난이도에서 쓴다) ──
const NM_SEL = flag('nm') ? optv('nm', '') || charId : null;
// world2 §15 목표는 보통 난이도 기준 실행에만 있다 (MASTER_PLAN §5.1: hard/inferno 는 --check 없이 표만 검토)
if (!ASC_SEL && !NM_SEL && CHECK && !NG_N && diffId !== 'normal') { console.error(`--check 는 normal 난이도에서만 쓴다 (world2 §15 목표 = 보통 난이도 기준). ${diffId} 는 --check 없이 표로 검토하세요.`); process.exit(2); }
const KNOBS = {};
for (const part of String(optv('k', '')).split(',').map((s) => s.trim()).filter(Boolean)) {
  const [name, v] = part.split('=');
  if (!/^(eexp|ehp|eatk|bexp|bhp|batk)(\.[a-z0-9_]+)?$/.test(name) || !Number.isFinite(Number(v))) { console.error(`--k 형식 오류: ${part}`); process.exit(2); }
  // 이름.id 의 id 오타는 아무 데도 적용되지 않은 채 조용히 넘어가므로 막는다 (e* = 일반 적, b* = 보스)
  const [kind, id] = name.split('.');
  if (id && !(kind[0] === 'b' ? BOSSES[id] : ENEMIES[id])) { console.error(`--k 의 ${kind[0] === 'b' ? '보스' : '적'} id 가 없음: ${part}`); process.exit(2); }
  KNOBS[name] = Number(v);
}
const P2_IDS = new Set(['s14', 's15', 's16', 's17', 's18', 's19', 's20']);
/** what-if 배율: 이름.id 가 먼저, 그다음 2부 스테이지 전체 배율 */
const knob = (name, id, sid) => KNOBS[`${name}.${id}`] ?? (P2_IDS.has(sid) ? KNOBS[name] ?? 1 : 1);
const med = (a) => { const s = [...a].sort((x, y) => x - y); return s[Math.floor(s.length / 2)] ?? 0; };
const MAIN_EXP = {};   // 스테이지 → 메인 퀘스트 보상 경험치
for (const q of Object.values(QUESTS)) if (q.kind === 'main' && q.goal?.type === 'clear') MAIN_EXP[q.goal.stage] = (MAIN_EXP[q.goal.stage] ?? 0) + (q.reward?.exp ?? 0);
/** [ch26_verify] 1부 외전 → 권장 진입 지점 (그 장을 막 깬 영웅으로 행을 센다): s26 = 「9장 뒤 (권장 하한) Lv 28」 (docs/specs/ex_s26.md §2.3) */
const P1_SIDE_AFTER = Object.freeze({ s26: 's09', s27: 's11' });   // s27 = 「11장 뒤 (권장 하한) Lv 35」 (docs/specs/ex_s27.md §2.3)

// ── 결정적 난수 (옵션 추첨용) — makeItem → rollAffixes 가 Math.random 을 쓴다
function mulberry32(a) { return () => { a |= 0; a = (a + 0x6D2B79F5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
const realRandom = Math.random;

// ── 지상 기본 콤보 모델 (요청 68: MV_SCALE 반영)
function comboModel(wtype) {
  const g = MOVESETS[wtype]?.ground ?? [];
  let sum = 0, n = 0, time = 0;
  const parts = [];   // 동작별 배율 몫 (속성 배율용): { w: 배율 × 타수, el: 동작 속성 (없으면 무기 속성) }
  g.forEach((m, i) => {
    const hits = m.rehit && m.hit ? 1 + Math.floor((m.hit[1] - m.hit[0]) / m.rehit) : 1;
    const w = (m.mv ?? 1) * (MV_SCALE[m.id] ?? 1) * hits;
    sum += w; n += hits; parts.push({ w, el: m.element ?? null });
    time += i < g.length - 1 ? (m.cancel ?? m.dur ?? 0.3) : (m.dur ?? 0.4);
  });
  return n ? { mvHit: sum / n, perSec: sum / Math.max(0.1, time), parts, sum } : { mvHit: 1, perSec: 3, parts: [{ w: 1, el: null }], sum: 1 };
}
/** 한 타의 속성 배율 (combat.js computeDamage 와 같은 순서: 영웅 속성 % → 약점 ×1.6 → 저항 ×0.5 → 면역 0). el 이 없으면 1 */
function elemMul(src, tgt, el) {
  if (!el) return 1;
  let k = 1 + (src[el] ?? 0) / 100;
  if (tgt.weak?.includes(el)) k *= 1.6;
  if (tgt.resist?.includes(el)) k *= 0.5;
  if (tgt.immune?.includes(el)) k = 0;
  return k;
}
/** 기본 콤보 전체의 속성 배율 (무속성 대비) — 동작 속성(지팡이 기본기 = 신성) 이 무기 속성(src.element)보다 먼저 (player.js makeAttack) */
function comboElem(combo, src, tgt) {
  const els = new Set();
  let w = 0;
  for (const p of combo.parts) { const el = p.el ?? src.element ?? null; if (el) els.add(el); w += p.w * elemMul(src, tgt, el); }
  return { el: els.size ? [...els].join('/') : '-', mul: combo.sum > 0 ? w / combo.sum : 1 };
}

function countEnemies(stage) {
  const ids = [];
  for (const room of Object.values(stage.rooms)) {
    for (const row of room.map) for (const c of row) if (c >= '1' && c <= '9') { const sp = room.enemies?.[c]; const id = typeof sp === 'string' ? sp : sp?.id; if (id && ENEMIES[id] && ENEMIES[id].ai !== 'spawner') ids.push(id); }
  }
  return ids;
}
function dmg(src, tgt, mv = 1, mag = false) {
  const power = mag ? src.mag : src.atk;
  let d = power * mv;
  const def = mag ? (tgt.res ?? 0) : (tgt.def ?? 0);
  d *= 100 / (100 + Math.max(0, def) * 1.2);
  if (tgt.dmgReduce) d *= 1 - Math.min(75, tgt.dmgReduce) / 100;
  const crit = Math.min(75, src.crit ?? 0) / 100;
  d *= 1 + crit * (0.5 + (src.critDmg ?? 0) / 100);
  return Math.max(1, d);
}

/** 한 영웅의 1~20 스테이지 기준 실행 (ng ≥ 1: 회차 — 1회차 끝 영웅 모형 + NG.ngWorld 세기, docs/specs/ngplus.md §3.4) */
function simulate(cid, ng = 0) {
  const ch = CHARACTERS[cid];
  const combo = comboModel(ch.weaponType);
  const mag = ch.weaponType === 'staff';
  const NG_HERO = ng ? { start: ng === 1 ? 70 : 99, enh: ng === 1 ? 12 : 15 } : null;   // §3.4 영웅 모형
  function heroOnce(level, stageIdx, docs, seed) {
    Math.random = mulberry32(seed);
    try {
      const h = newHero(cid, level);
      // 직업: 10/25 레벨에서 첫 번째 갈래
      let c = CLASSES[h.classId];
      while (c?.next?.length && level >= CLASSES[c.next[0]].reqLevel) { h.classId = nextJob(c); c = CLASSES[h.classId]; }
      const tier = NG_HERO ? 7 : Math.min(7, tierForLevel(level));   // 요청 20: 2부 7단계 장비
      const rar = NG_HERO ? 4 : Math.min(4, 1 + Math.floor(stageIdx / 4));
      const enh = NG_HERO ? Math.min(15, NG_HERO.enh + Math.floor(stageIdx / 7)) : Math.min(12, Math.floor(stageIdx * 0.8));   // world2 §15 (1부 행은 최대 9 라서 예전과 같다)
      const inv = [];
      const put = (slot, id, opts) => { const it = id && makeItem(id, opts); if (it) { inv.push(it); h.equip[slot] = it.uid; } };
      put('weapon', baseIdFor('weapon', tier, { wtype: ch.weaponType }), { rarity: rar, level: enh });
      put('body', baseIdFor('body', tier), { rarity: rar, level: Math.floor(enh * 0.7) });
      put('head', baseIdFor('head', tier), { rarity: rar, level: Math.floor(enh * 0.5) });
      put('cloak', baseIdFor('cloak', tier), { rarity: rar });
      if (ACC || NG_HERO) { put('acc1', baseIdFor('acc', tier, { variant: 0 }), { rarity: rar }); put('acc2', baseIdFor('acc', tier, { variant: 1 }), { rarity: rar }); }
      // arcade: true → 수호신 오라 제외 (기준 실행에는 동료가 없다)
      const state = { inventory: inv, heroes: { [cid]: h }, progress: { docs: NG_HERO ? Object.keys(ALL_DOCS) : DOCS ? docs : [] }, arcade: true };
      return { h, s: computeStats(state, h), tier, enh };
    } finally { Math.random = realRandom; }
  }
  /** 옵션 추첨 편차를 줄이려고 시드 여러 개의 능력치 평균 (회차는 설계 시뮬레이션처럼 레벨 기준 시드) */
  function heroAt(level, stageIdx, docs) {
    const runs = Array.from({ length: SEEDS }, (_, k) => heroOnce(level, stageIdx, docs, SEED * 1000 + (NG_HERO ? level : stageIdx) * 31 + k));
    const s = { ...runs[0].s };
    for (const k of Object.keys(s)) if (typeof s[k] === 'number') s[k] = runs.reduce((a, r) => a + (r.s[k] ?? 0), 0) / runs.length;
    return { h: runs[0].h, s, tier: runs[0].tier, enh: runs[0].enh };
  }
  let level = NG_HERO ? NG_HERO.start : 1, exp = 0, mainLevel = level;   // mainLevel = 이야기(외전 제외) 마지막 장(s20)을 마친 레벨 — END_LV 는 이것과 비교
  const docsSoFar = [];
  const rows = [];
  // [ch26_verify] 1부 외전(side · part 1 — s26)은 STAGE_ORDER 끝(s25 뒤)에 있지만 본편 사슬 밖의 샛길이다: 그 행은 권장 진입 지점
  //  (P1_SIDE_AFTER 의 장을 막 깬 영웅 — 레벨 · 장비 줄 · 비전서)으로 계산하고, 경험치는 본편 사슬에 더하지 않는다 (본편 행 · 끝 레벨은 s26 등록 전과 같다).
  //  p1side[sid] = { at, idx, plv, nextLv } — balance_nm.mjs 가 악몽 s26 의 「이야기 싸움」 기준 · 장비 줄 · 「막 깬 영웅」 레벨로 쓴다
  const snap = {}, p1side = {};
  STAGE_ORDER.forEach((sid, i) => {
    // 회차: 게임과 같은 계산 (적 레벨 · 배율 · 1부 초반 보정 · 상한) — 스테이지·난이도의 복사본
    const W = ng ? NG.ngWorld(STAGES[sid], diff, ng) : null;
    if (ng && !W) { console.error(`NG.ngWorld(${sid}, ${diffId}, ${ng}) 가 null — src/game/ngplus.js 가 아직 뼈대인가?`); process.exit(2); }
    const st = W ? W.stage : STAGES[sid], D = W ? W.diff : diff;
    const side1 = !!(STAGES[sid]?.side && (STAGES[sid].part ?? 2) === 1 && snap[P1_SIDE_AFTER[sid]]);
    const at = side1 ? snap[P1_SIDE_AFTER[sid]] : { level, idx: i, docs: docsSoFar };
    const { s: P, h: H, tier, enh } = heroAt(at.level, at.idx, at.docs);
    const ids = countEnemies(st);
    const es = ids.map((id) => {
      const s = enemyStats(ENEMIES[id], st.level, foeDiff(D, st, ENEMIES[id]), false);
      s.maxHp = Math.round(s.maxHp * knob('ehp', id, sid)); s.atk = Math.round(s.atk * knob('eatk', id, sid)); s.exp = Math.round(s.exp * knob('eexp', id, sid));
      return { id, s };
    });
    const hits = es.map((e) => Math.ceil(e.s.maxHp / dmg(P, e.s, 1.0, mag)));
    const taken = es.map((e) => dmg(e.s, { def: P.def, dmgReduce: P.dmgReduce, crit: 0 }, 1.0) / P.hp * 100);
    const b = BOSSES[st.boss];
    let bh = 0, bt = 0, btm = 0, btr = 0, bhp = 0, bsec = 0, bel = '-', belMul = 1;
    if (b) {
      const bid = b.id ?? st.boss;
      const bs = enemyStats({ ...b, lv: st.level }, st.level, { ...D, enemyHp: D.bossHp ?? D.enemyHp }, false);
      bs.atk = Math.round(bs.atk * knob('batk', bid, sid));
      bhp = Math.round(bs.maxHp * (b.hpMul ?? 1) * knob('bhp', bid, sid) * (1 + Math.max(0, 10 - (st.level - 1)) * 0.1) / (1 + Math.max(0, st.level - 24) * 0.035));
      const d1 = dmg(P, bs, 1.0, mag);
      bh = Math.ceil(bhp / d1);
      bsec = bhp / (d1 * combo.perSec);
      bt = dmg(bs, { def: P.def, dmgReduce: P.dmgReduce }, 1.2) / P.hp * 100;
      btr = dmg(bs, { def: P.res, dmgReduce: P.dmgReduce }, 1.2) / P.hp * 100;   // 마법 공격(type: 'mag')은 마법 저항으로 막는다
      btm = BOSSES_A[bid] ? btr : bt * (b.spell?.k ?? 1);
      ({ el: bel, mul: belMul } = comboElem(combo, P, bs));   // 장착한 기준 무기의 속성 (보고용 — --check 는 무속성)
    }
    rows.push({ stage: sid, elv: st.level, plv: at.level, cls: H.classId.replace(/^[a-z]+_/, ''), tier, ...(ng ? { enh } : {}), atk: Math.round(mag ? P.mag : P.atk), hp: Math.round(P.hp), def: Math.round(P.def), n: ids.length, eHP: med(es.map((e) => e.s.maxHp)), hitsMed: med(hits), hitsMax: Math.max(...hits, 0), takenMed: +med(taken).toFixed(1), bossHP: bhp, bossHits: bh, bossSec: Math.round(bsec), bossTaken: +bt.toFixed(1), bossTakenMag: +btm.toFixed(1), ...(JSON_OUT ? { ifRes: +btr.toFixed(1) } : {}), el: bel, elMul: +belMul.toFixed(2), bossSecEl: belMul > 0 ? Math.round(bsec / belMul) : Infinity });
    if (FOES) {
      const by = {};
      es.forEach((e, k) => { (by[e.id] ??= { id: e.id, n: 0, hits: +(e.s.maxHp / dmg(P, e.s, 1.0, mag)).toFixed(2), taken: +taken[k].toFixed(2) }).n++; });
      rows[rows.length - 1].foes = Object.values(by).sort((x, y) => y.hits - x.hits);
    }
    // 경험치 획득 (85% 처치 + 보스 [+ 메인 퀘스트])
    let gain = es.reduce((a, e) => a + e.s.exp, 0) * 0.85;
    if (b) gain += Math.round((b.exp ?? 400) * knob('bexp', b.id ?? st.boss, sid) * (1 + st.level * 0.35) * (D.exp ?? 1));
    if (QUESTS_ON) gain += MAIN_EXP[sid] ?? 0;
    if (side1) {   // 1부 외전: 그 진입 영웅이 이 장을 깨고 오를 레벨만 따로 센다 (본편 level · exp 는 그대로)
      let lv = at.level, x = at.exp + gain;
      while (lv < 99 && x >= expToNext(lv)) { x -= expToNext(lv); lv++; }
      p1side[sid] = { at: P1_SIDE_AFTER[sid], idx: at.idx, plv: at.level, nextLv: lv };
      return;
    }
    exp += gain;
    while (level < 99 && exp >= expToNext(level)) { exp -= expToNext(level); level++; }
    for (const d of st.docs || []) if (!docsSoFar.includes(d)) docsSoFar.push(d);
    snap[sid] = { level, exp, idx: i + 1, docs: [...docsSoFar] };   // 이 장을 막 깬 영웅 (다음 장 진입 = 장비 줄 i + 1)
    if (!st.side) mainLevel = level;   // 외전(s21 · s22, docs/specs/ex_s21.md · ex_s22.md)은 2부 엔딩 뒤 — 행만 보여 주고 끝 레벨 판정에는 넣지 않는다
  });
  return { rows, endLevel: mainLevel, sideEndLevel: level, combo, heroAt, p1side };   // heroAt: --nm (balance_nm.mjs) 이 같은 영웅 모형을 쓴다
}

// ── world2 §15 목표 (카엘 기준). plv = 메인 퀘스트 경험치를 받은 실제 진입 레벨 ±2 (BAL-TUNE, bal_audit.md 권고 4 — 예전 띠 39–43 … 60–65 는 퀘스트 경험치를 뺀 값)
// [2026-12] hitsMed 5–9 → 4–6 · hitsMax 20/22 → 14 · takenMed 6–14 → 5–9: 잡몹 여덟 대·골렘 스물한 대는 느리게 느껴졌고(docs/specs/balance_2026_12.md §3),
//   한 대 12–18% 인 영웅과 2% 인 영웅이 함께 있던 표를 3–10% 안으로 모았다. bossHits · bossTaken 띠는 그대로 (카엘은 그 안에 남는다)
const T = {
  s14: { plv: [44, 48], hitsMed: [4, 6], hitsMax: [0, 14], takenMed: [5, 9], bossHits: [110, 170], bossTaken: [12, 22] },
  s15: { plv: [47, 51], hitsMed: [4, 6], hitsMax: [0, 14], takenMed: [5, 9], bossHits: [110, 170], bossTaken: [12, 22] },
  s16: { plv: [51, 55], hitsMed: [4, 6], hitsMax: [0, 14], takenMed: [5, 9], bossHits: [110, 170], bossTaken: [12, 22] },
  s17: { plv: [54, 58], hitsMed: [4, 6], hitsMax: [0, 14], takenMed: [5, 9], bossHits: [115, 175], bossTaken: [12, 22] },
  s18: { plv: [58, 62], hitsMed: [4, 6], hitsMax: [0, 14], takenMed: [5, 9], bossHits: [120, 180], bossTaken: [13, 23] },
  s19: { plv: [61, 65], hitsMed: [4, 6], hitsMax: [0, 14], takenMed: [5, 9], bossHits: [130, 190], bossTaken: [13, 23] },
  s20: { plv: [65, 69], hitsMed: [4, 7], hitsMax: [0, 14], takenMed: [5, 9], bossHits: [180, 260], bossTaken: [14, 24] },
};
const END_LV = [70, 74];   // s20 을 마친 뒤 레벨 (메인 퀘스트 경험치 포함 — BAL-TUNE 이 plv 띠와 함께 실제 레벨 ±2 로 옮김; --no-quests 실행은 plv 가 띠 밖)
const ANCHOR = ['s11', 's12', 's13'];   // 1부 기준 보정 비율을 잴 스테이지
const round1 = (v) => Math.round(v * 10) / 10;

// ── 회차 (--ng N): 1회차 2부 최댓값 대비 비율 (docs/specs/ngplus.md §3.4) — world2 §15 목표 대신
if (NG_N && !ASC_SEL) {
  const ngRun = simulate(charId, NG_N);
  const base = simulate(charId, 0);
  const P2 = base.rows.filter((r) => P2_IDS.has(r.stage));
  const NGR = ngRun.rows.filter((r) => !STAGES[r.stage]?.side);   // s01–s20 (외전은 2부 엔딩 뒤 — 행만 보여 준다)
  const mx = (rows, k) => Math.max(...rows.map((r) => r[k]));
  // [2026-12] 보스 한 대의 2회차 상한만 1.15 → 1.21: 분모(1회차 2부의 가장 아픈 보스)가 얇은 영웅은 35~40% 낮아졌고 9·12장 보스는 올랐다.
  //  회차의 실제 한 대는 예전보다 가볍다 (악몽 2회차 리아 84 → 55%, 빅터 78 → 51%, 카엘 33 → 34%; 브란만 9 → 21%) — docs/specs/balance_2026_12.md §4
  const cyc = Math.min(NG_N, 3) - 1;
  const LIMIT = { taken: [1.15, 1.45, 1.65][cyc], boss: [1.21, 1.45, 1.65][cyc], hits: 1.15 };
  const KEYS = ['bossTaken', 'takenMed', 'bossHits'];
  const limOf = (k) => (k === 'bossHits' ? LIMIT.hits : k === 'bossTaken' ? LIMIT.boss : LIMIT.taken);
  const base1 = Object.fromEntries(KEYS.map((k) => [k, mx(P2, k)])), max = Object.fromEntries(KEYS.map((k) => [k, mx(NGR, k)]));
  const ratios = Object.fromEntries(KEYS.map((k) => [k, base1[k] > 0 ? +(max[k] / base1[k]).toFixed(3) : NaN]));
  const at = (k) => NGR.find((r) => r[k] === max[k])?.stage ?? '?';
  const fails = KEYS.filter((k) => !(ratios[k] <= limOf(k))).map((k) => ({ key: k, ratio: ratios[k], limit: limOf(k), at: at(k) }));
  const bad = ngRun.rows.flatMap((r) => Object.entries(r).filter(([, v]) => typeof v === 'number' && !Number.isFinite(v)).map(([k]) => `${r.stage}.${k}`));
  if (bad.length) fails.push({ key: 'finite', ratio: NaN, limit: null, at: bad.join(' ') });
  const label = `${NG_N + 1}회차 (--ng ${NG_N}${NG_N > NG.NG_RULES.cap ? `, 세기 = ${NG.NG_RULES.cap + 1}회차` : ''})`;
  const hero = { start: NG_N === 1 ? 70 : 99, enh: NG_N === 1 ? 12 : 15, rarity: 4, tier: 7, acc: true, docs: Object.keys(ALL_DOCS).length };
  if (JSON_OUT) {
    console.log(JSON.stringify({ diff: diffId, char: charId, ng: NG_N, knobs: KNOBS, hero, combo: { mvHit: +ngRun.combo.mvHit.toFixed(3), perSec: +ngRun.combo.perSec.toFixed(2) }, endLevel: ngRun.sideEndLevel, base1, max, ratios, limits: LIMIT, rows: ngRun.rows, fails }, null, 1));
  } else {
    console.log(`${diffId} · ${charId} (${CHARACTERS[charId].weaponType}) · ${label} — 영웅 모형 Lv ${hero.start} 시작 · ${hero.tier}단계 희귀도 ${hero.rarity} · 강화 +${hero.enh}(7장마다 +1, ≤ 15) · 장신구 둘 · 비전서 ${hero.docs} · 적·보스 = NG.ngWorld`);
    console.table(ngRun.rows);
    console.log(`끝 레벨 ${ngRun.sideEndLevel} · 회차 행(s01–s20) 최댓값 ÷ 1회차 2부(s14–s20) 최댓값: 받는 피해 bossTaken ×${ratios.bossTaken} (${at('bossTaken')}) · takenMed ×${ratios.takenMed} (${at('takenMed')}) ≤ ${LIMIT.boss} / ${LIMIT.taken} · 보스 타수 ×${ratios.bossHits} (${at('bossHits')}) ≤ ${LIMIT.hits}`);
    if (CHECK) {
      if (!fails.length) console.log(`✓ 회차 세기 상한 안 (ngplus.md §3.4, ${label})`);
      else {
        console.log(`✗ 회차 세기 상한 밖 ${fails.length}칸 (${label}):`);
        for (const f of fails) console.log(`   ${f.key} ×${f.ratio}  (상한 ${f.limit ?? '유한'}, ${f.at})`);
      }
    }
  }
  if (CHECK && fails.length) process.exitCode = 1;
}

if (NM_SEL && !ASC_SEL && !NG_N) {
  // [ch26_verify] 스테이지 id(s26 …)를 섞으면 그 악몽 줄만 보인다 (줄 판정 · 감독 시뮬레이션도 그 줄만 — 일곱 영웅 가운데값 같은 전체 판정은 그대로 모든 줄)
  //  영웅을 따로 적지 않고 스테이지만 적으면 일곱 영웅 모두 (예: --nm s26 · --nm s26,kael)
  const toks = String(NM_SEL).split(',').map((x) => x.trim()).filter(Boolean);
  const stageToks = toks.filter((x) => /^s\d\d$/.test(x)), heroToks = toks.filter((x) => !/^s\d\d$/.test(x));
  const heroes = heroToks.includes('all') || (!heroToks.length && stageToks.length) ? Object.keys(CHARACTERS) : heroToks;
  const bad = heroes.filter((h) => !CHARACTERS[h]);
  if (bad.length) { console.error(`--nm: 알 수 없는 영웅 ${bad.join(',')} (${Object.keys(CHARACTERS).join(', ')} | all)`); process.exit(2); }
  const { runNm } = await import('./qa/lib/balance_nm.mjs');
  const { NM: NM_TABLE } = await import('../src/data/nightmare.js');
  const badStage = stageToks.filter((s) => !NM_TABLE['nm_' + s]);
  if (badStage.length) { console.error(`--nm: 악몽 줄이 없는 스테이지 ${badStage.join(',')}`); process.exit(2); }
  try { process.exitCode = await runNm({ simulate, dmg, D: diff, diffId, heroes, check: CHECK, json: JSON_OUT, secs: Math.max(20, Number(optv('secs', 120)) || 120), only: stageToks.length ? new Set(stageToks.map((s) => 'nm_' + s)) : null }); }
  catch (e) { console.error(String(e?.stack ?? e)); process.exitCode = 2; }
}
const run = NG_N || ASC_SEL || NM_SEL ? null : simulate(charId);
let ratio = null;   // 영웅 ÷ 카엘 (1부 s11–s13 평균)
if (run && charId !== 'kael' && !STRICT) {
  const k = simulate('kael');
  ratio = {};
  for (const key of ['hitsMed', 'hitsMax', 'takenMed', 'bossHits', 'bossTaken']) {
    const rs = ANCHOR.map((s) => { const a = run.rows.find((r) => r.stage === s)?.[key], b = k.rows.find((r) => r.stage === s)?.[key]; return a > 0 && b > 0 ? a / b : null; }).filter((x) => x != null);
    ratio[key] = rs.length ? rs.reduce((a, b) => a + b, 0) / rs.length : 1;
  }
}
function band(key, [lo, hi]) {
  if (charId === 'kael' || key === 'plv') return [lo, hi];
  if (STRICT) return [lo === 0 ? 0 : round1(lo * 0.7), round1(hi * 1.3)];
  const r = ratio[key] ?? 1;   // 1부 기준 보정 후 §15 의 ±30% 허용폭
  return [lo === 0 ? 0 : round1(lo * r * 0.7), round1(hi * r * 1.3)];
}
const fails = [];
for (const r of run?.rows ?? []) {
  const t = T[r.stage];
  if (!t) continue;
  for (const [k, b] of Object.entries(t)) {
    const [lo, hi] = band(k, b);
    const v = r[k];
    if (v < lo || v > hi) fails.push({ stage: r.stage, key: k, value: v, lo, hi, dir: v < lo ? 'low' : 'high' });
  }
}
if (run && !(run.endLevel >= END_LV[0] && run.endLevel <= END_LV[1])) fails.push({ stage: 'end', key: 'plv', value: run.endLevel, lo: END_LV[0], hi: END_LV[1], dir: run.endLevel < END_LV[0] ? 'low' : 'high' });
const mode = charId === 'kael' ? 'kael' : STRICT ? 'strict ±30%' : '1부 기준 보정';

// ── [play-fix #2] 1부 외전 줄 검사 (s26 파라켈 — ex_s27 W20 부터 s27 요한도, 아래 SIDE_P1) — Fold 리플레이 #2: 모형은 한 대 15% 라 보았는데 실제 패턴 배율(0.5–1.0)이 낮아 2–6% 였다.
//  P1_SIDE_AFTER 진입 영웅(9장을 막 깬 영웅 · 그 장비 줄)으로 센 s26 줄을 같은 영웅의 s07–s10 줄과 견준다 (영웅마다 자기 띠 — 1부 직업 설계 그대로):
//   ① 타수 · 모형 시간 · 보스 1타(모션 1.2) = 그 영웅 s07–s10 의 [가장 작은 값 × 0.85, 가장 큰 값 × 1.2] 안. 카엘은 명세 목표도 (ex_s26.md §2.3: 106타 · 16초 · 15.2% →
//      타수 90–120 · 보스 1타 13–18%)
//   ② 실제 패턴 표 (data/bosses_e.js PARACEL_MV — e_paracel.js 가 쓰는 표): 가장 무거운 한 방 ÷ 모형 1타 = 0.9–1.3 (모션 1.08–1.56) ·
//      이어지는 피해(모션 < 0.5)를 뺀 한 방들의 가운데값 ≥ 0.7 × 모형 1타 (모션 0.84) — 한 대가 다시 「작은 한 방들」로 줄면 실패
//   ③ 넘친 레벨: Lv 34 영웅(그 레벨에 처음 닿은 장의 장비) — 타수 ≤ 진입 × 0.85 · 보스 1타 ≤ 진입 × 0.7 (권장 상한에서 쉬워진다)
//   ④ 첫 장비 (카엘만 — 시작 무기·몸통 1단계, 희귀도 0 · 강화 0, tools/fixtures/save_ch6_nocmp 의 차림) Lv 28: 무거운 한 방 ≤ 40%
//      (세 대는 버틴다) · 타수 ≤ 진입 × 3.0 (s07–s10 의 같은 비교 1.8–2.6) — 어렵되 가망 없지는 않게
// [ex_s27 W20] 1부 외전이 둘(s26 · s27)이 되어 표를 외전마다 둔다 — s26 줄은 예전 SIDE_S26 그대로 (같은 칸 · 같은 판정).
//  s27 (요한, ex_s27.md §2.3): 진입 = 11장을 막 깬 영웅 · 띠 = 그 영웅의 s11–s12 줄 [가장 작은 값 × 0.85, 가장 큰 값 × 1.2] · 패턴 표 JOHAN_MV ·
//   넘친 레벨 = 권장 상한 Lv 41 (타수 ≤ 진입 × 0.85 · 보스 1타 ≤ 진입 × 0.9 — 진입 Lv 36 과 5레벨 차, 6단계 장비 전이라 s26 의 0.7 은 너무 빡빡하다). 카엘 명세 칸 · 첫 장비 칸은 없다 (s27 명세가 정한 숫자 목표가 아니다 — 띠 · 패턴 표로만 본다)
const SIDE_P1 = {
  s26: { peers: ['s07', 's08', 's09', 's10'], lo: 0.85, hi: 1.2, kael: { bossHits: [90, 120], bossTaken: [13, 18] }, kaelNote: 'ex_s26.md §2.3', heavy: [0.9, 1.3], typ: 0.7, overLv: 34, over: { bossHits: 0.85, bossTaken: 0.7 }, starterLv: 28, starter: { heavy: 40, hits: 3.0 }, mvName: 'PARACEL_MV' },
  s27: { peers: ['s11', 's12'], lo: 0.85, hi: 1.2, kael: null, heavy: [0.9, 1.3], typ: 0.7, overLv: 41, over: { bossHits: 0.85, bossTaken: 0.9 }, starterLv: 0, starter: null, mvName: 'JOHAN_MV' },
};
const SIDE_S26 = SIDE_P1.s26;   // 옛 이름 (다른 도구가 읽을 수 있게)
/** 1부 외전 보스 한 판 (simulate 의 보스 줄과 같은 식 — 아래 ①에서 진입 영웅 줄과 같은 값이 나오는지 함께 본다) */
function sideFight(sid, P, mag) {
  const st = STAGES[sid], b = BOSSES[st?.boss];
  if (!st || !b) return null;
  const bid = b.id ?? st.boss, bs = enemyStats({ ...b, lv: st.level }, st.level, { ...diff, enemyHp: diff.bossHp ?? diff.enemyHp }, false);
  bs.atk = Math.round(bs.atk * knob('batk', bid, sid));   // --k 가정도 simulate 와 같이
  const bhp = Math.round(bs.maxHp * (b.hpMul ?? 1) * knob('bhp', bid, sid) * (1 + Math.max(0, 10 - (st.level - 1)) * 0.1) / (1 + Math.max(0, st.level - 24) * 0.035));
  const d1 = dmg(P, bs, 1.0, mag);
  const hit = (mv) => dmg(bs, { def: P.def, dmgReduce: P.dmgReduce }, mv) / P.hp * 100;
  return { bossHits: Math.ceil(bhp / d1), bossTaken: +hit(1.2).toFixed(1), hit };
}
const s26Fight = (P, mag) => sideFight('s26', P, mag);   // 옛 이름
/** 첫 장비 영웅 (시작 무기 · 몸통 1단계, 희귀도 0, 강화 0 — 머리 · 망토 · 장신구 없음), 직업은 기준 실행처럼 첫 갈래 */
function starterHero(cid, level) {
  const h = newHero(cid, level);
  let c = CLASSES[h.classId];
  while (c?.next?.length && level >= CLASSES[c.next[0]].reqLevel) { h.classId = c.next[0]; c = CLASSES[h.classId]; }
  const inv = [];
  for (const [slot, id] of [['weapon', baseIdFor('weapon', 1, { wtype: CHARACTERS[cid].weaponType })], ['body', baseIdFor('body', 1)]]) {
    const it = id && makeItem(id, { rarity: 0, level: 0 });
    if (it) { inv.push(it); h.equip[slot] = it.uid; }
  }
  return computeStats({ inventory: inv, heroes: { [cid]: h }, progress: { docs: [] }, arcade: true }, h);
}
const side = [];   // { sid, key, value, lo, hi, note, ok } — 모든 1부 외전 줄 (JSON 의 side; s26 칸은 예전과 같다)
const sideRows = {};   // sid → 표의 줄
for (const [sid, T] of Object.entries(SIDE_P1)) {
  const sideRow = run?.rows.find((r) => r.stage === sid);
  if (!(run && sideRow && run.p1side?.[sid])) continue;
  sideRows[sid] = sideRow;
  const R = Object.fromEntries(run.rows.map((r) => [r.stage, r]));
  const mag = CHARACTERS[charId].weaponType === 'staff';
  const add = (key, value, lo, hi, note = '') => side.push({ sid, key, value: +(+value).toFixed(2), lo: +lo.toFixed(2), hi: +hi.toFixed(2), note, ok: value >= lo && value <= hi });
  for (const k of ['bossHits', 'bossSec', 'bossTaken']) {
    const v = T.peers.map((p) => R[p]?.[k]).filter(Number.isFinite);
    if (v.length) add(k, sideRow[k], Math.min(...v) * T.lo, Math.max(...v) * T.hi, `${T.peers.join('–')} ${v.join('/')}`);
  }
  if (charId === 'kael' && T.kael) for (const [k, [lo, hi]] of Object.entries(T.kael)) add(`${k}(명세)`, sideRow[k], lo, hi, T.kaelNote ?? '');
  // 같은 식인지 (진입 영웅을 다시 세어 표의 줄과 같아야 한다)
  const P1 = run.heroAt(sideRow.plv, run.p1side[sid].idx, []).s, f1 = sideFight(sid, P1, mag);
  if (f1) add('식 일치(타수)', f1.bossHits, sideRow.bossHits, sideRow.bossHits, 'sideFight = simulate');
  // ② 패턴 표
  const MVT = BOSSES[STAGES[sid].boss]?.mv ?? {};
  const mvs = Object.values(MVT).filter((x) => typeof x === 'number');
  const strikes = mvs.filter((x) => x >= 0.5).sort((a, b) => a - b);
  const heavy = mvs.length ? Math.max(...mvs) : 0, typ = strikes.length ? strikes[Math.floor(strikes.length / 2)] : 0;
  const heavyPct = sideRow.bossTaken * heavy / 1.2;
  add('패턴 최대 1타%', heavyPct, sideRow.bossTaken * T.heavy[0], sideRow.bossTaken * T.heavy[1], `모션 ${heavy} (${T.mvName})`);
  add('패턴 가운데 1타%', sideRow.bossTaken * typ / 1.2, sideRow.bossTaken * T.typ, Infinity, `모션 ${typ} · 한 방 ${strikes.length}개`);
  // ③ 넘친 레벨
  const gi = run.rows.findIndex((r) => !Object.hasOwn(run.p1side, r.stage) && r.plv >= T.overLv);
  const Po = run.heroAt(T.overLv, gi >= 0 ? gi : run.rows.length - 1, []).s, fo = sideFight(sid, Po, mag);
  if (fo) {
    add(`Lv${T.overLv} 타수`, fo.bossHits, 0, sideRow.bossHits * T.over.bossHits, `진입 ${sideRow.bossHits}`);
    add(`Lv${T.overLv} 보스 1타%`, fo.bossTaken, 0, sideRow.bossTaken * T.over.bossTaken, `진입 ${sideRow.bossTaken}`);
  }
  // ④ 첫 장비 (카엘 · 표에 starter 가 있는 외전만)
  if (charId === 'kael' && T.starter) {
    const Ps = starterHero(charId, T.starterLv), fs = sideFight(sid, Ps, mag);
    if (fs) {
      add(`첫 장비 Lv${T.starterLv} 최대 1타%`, fs.hit(heavy), 0, T.starter.heavy, `HP ${Math.round(Ps.hp)} · 방어 ${Math.round(Ps.def)}`);
      add(`첫 장비 Lv${T.starterLv} 타수 비`, fs.bossHits / sideRow.bossHits, 1, T.starter.hits, `${fs.bossHits}타`);
    }
  }
}
const sideFails = side.filter((c) => !c.ok);

if (!run) { /* --ng: 위에서 출력했다 */ } else if (JSON_OUT) {
  console.log(JSON.stringify({ diff: diffId, char: charId, acc: ACC, docs: DOCS, quests: QUESTS_ON, knobs: KNOBS, mode, ratio, combo: { mvHit: +run.combo.mvHit.toFixed(3), perSec: +run.combo.perSec.toFixed(2) }, endLevel: run.endLevel, rows: run.rows, fails, side }, null, 1));
} else {
  const ch = CHARACTERS[charId];
  const extra = [ACC && '장신구 포함', DOCS && '비전서 포함', QUESTS_ON && '메인 퀘스트 경험치 포함', Object.keys(KNOBS).length && `가정 ${Object.keys(KNOBS).length}개`].filter(Boolean).join(' · ');
  console.log(`${diffId} · ${charId} (${ch.weaponType}) — 기본 콤보 1타 평균 배율 mvHit ${run.combo.mvHit.toFixed(2)}, 초당 배율 ${run.combo.perSec.toFixed(2)}${extra ? ' · ' + extra : ''}`);
  console.table(run.rows);
  console.log(`s20 클리어 후 레벨 ${run.endLevel}${run.sideEndLevel !== run.endLevel ? ` (외전 ${STAGE_ORDER.filter((id) => STAGES[id]?.side).join(" · ")} 까지 ${run.sideEndLevel})` : ''}`);
  if (CHECK) {
    if (ratio) console.log(`1부 기준 보정 비율 (${charId} ÷ kael, ${ANCHOR.join('/')} 평균): ` + Object.entries(ratio).map(([k, v]) => `${k} ×${v.toFixed(2)}`).join(', '));
    if (!fails.length) console.log(`✓ world2 §15 목표 안 (2부 s14–s20, ${mode})`);
    else {
      console.log(`✗ world2 §15 목표 밖 ${fails.length}칸 (${mode}):`);
      for (const f of fails) console.log(`   ${f.stage} ${f.key} = ${f.value}  (목표 ${f.lo}–${f.hi}, ${f.dir === 'low' ? '낮음' : '높음'})`);
    }
  }
  for (const [sid, sideRow] of Object.entries(sideRows)) {
    const T = SIDE_P1[sid], cs = side.filter((c) => c.sid === sid), bad = cs.filter((c) => !c.ok);
    const bname = BOSSES[STAGES[sid]?.boss]?.name ?? STAGES[sid]?.boss ?? '';
    console.log(`1부 외전 ${sid} (${bname}, 진입 Lv ${sideRow.plv}): ` + cs.map((c) => `${c.ok ? '' : '✗'}${c.key} ${c.value}`).join(' · '));
    if (CHECK) {
      if (!bad.length) console.log(`✓ 1부 외전 ${sid} 목표 안 (${cs.length}칸 — ${T.peers[0]}–${T.peers[T.peers.length - 1]} 띠 · 패턴 표 · Lv ${T.overLv}${T.starter ? ` · ${charId === 'kael' ? '첫 장비' : '첫 장비는 카엘만'}` : ''})`);
      else {
        console.log(`✗ 1부 외전 ${sid} 목표 밖 ${bad.length}칸:`);
        for (const c of bad) console.log(`   ${sid} ${c.key} = ${c.value}  (목표 ${c.lo}–${c.hi === Infinity ? '∞' : c.hi}${c.note ? ', ' + c.note : ''})`);
      }
    }
  }
}
// [2026-12] 일곱 영웅 사이의 띠 (docs/specs/balance_2026_12.md §0) — 1부 기준 보정은 「2부가 1부와 같은 비율인가」만 보아 영웅 사이가 아홉 배로 벌어져도 통과했다.
//  --check 이면 (일곱 영웅을 모두 세어) 영웅마다 보스 한 대 %, 가장 약한 : 가장 단단한 ≤ 3, 보스전 길이 = 일곱 평균 ±20% (1–3장 ±30%: 타수가 한 자리라 한 대 차이가 크다), 일반 적 띠를 본다
const HERO_TAKEN = { kael: [13, 16.5], sera: [18, 22.5], victor: [19, 23.5], bran: [8, 10], lia: [20, 25], azel: [14, 20], isolde: [16, 20] };   // s09–s25 (보스 1타 %)
let sevenFails = [];
if (run && CHECK && !JOB && !ACC && !DOCS && !Object.keys(KNOBS).length) {
  const R7 = Object.fromEntries(Object.keys(HERO_TAKEN).map((h) => [h, h === charId ? run.rows : simulate(h).rows]));
  const bad = (sid, what) => sevenFails.push(`${sid} ${what}`);
  run.rows.forEach((r0, i) => {
    const sid = r0.stage, n = Number(sid.slice(1)), all = Object.keys(R7).map((h) => [h, R7[h][i]]);
    const mean = all.reduce((a, [, r]) => a + r.bossSec, 0) / all.length, tk = all.map(([, r]) => r.bossTaken);
    if (Math.max(...tk) / Math.min(...tk) > 3) bad(sid, `보스 1타 벌어짐 ${(Math.max(...tk) / Math.min(...tk)).toFixed(2)} > 3`);
    for (const [h, r] of all) {
      const [lo, hi] = n >= 9 ? HERO_TAKEN[h] : [9, 23];
      if (r.bossTaken < lo || r.bossTaken > hi) bad(sid, `${h} bossTaken ${r.bossTaken} (${lo}–${hi})`);
      const w = n <= 3 ? 0.3 : 0.2, d = r.bossSec / mean - 1;
      if (Math.abs(d) > w + 0.5 / mean) bad(sid, `${h} bossSec ${r.bossSec} = 평균 ${mean.toFixed(1)} 의 ${d > 0 ? '+' : ''}${Math.round(d * 100)}%`);   // 0.5초 = 표의 반올림 몫
      if (n >= 9 && n <= 25 && r.bossTakenMag > 25) bad(sid, `${h} bossTakenMag ${r.bossTakenMag} > 25`);   // [FIX4] 보스 술법 한 번
      if (sid === 's11' || sid === 's12') {
        const at = (x) => R7[h].find((q) => q.stage === x)?.bossTakenMag ?? NaN, lim = (at('s10') + at('s13')) / 2 * 1.15;
        if (r.bossTakenMag > lim) bad(sid, `${h} bossTakenMag ${r.bossTakenMag} > 10·13장 평균 × 1.15 = ${lim.toFixed(1)}`);
      }
      if (r.takenMed < 3 || r.takenMed > 10) bad(sid, `${h} takenMed ${r.takenMed} (3–10)`);
      if (r.hitsMax > 14) bad(sid, `${h} hitsMax ${r.hitsMax} > 14`);
      if (n >= 5 && (r.hitsMed < 3 || r.hitsMed > (sid === 's20' ? 6 : 5))) bad(sid, `${h} hitsMed ${r.hitsMed} (3–${sid === 's20' ? 6 : 5})`);
    }
  });
  if (!JSON_OUT) {
    if (!sevenFails.length) console.log(`✓ 일곱 영웅의 띠 안 (${run.rows.length}개 장 — 보스 1타 · 벌어짐 ≤ 3 · 보스전 ±20% · 일반 적 3–5타 · 3–10%)`);
    else { console.log(`✗ 일곱 영웅의 띠 밖 ${sevenFails.length}칸:`); for (const f of sevenFails) console.log('   ' + f); }
  }
}
// 「피의 유물」 세트 (Stage 6 — tools/qa/lib/balance_sets.mjs): 세트 한 벌 + 최대 보너스가 같은 단계 일반 장비의 사이드그레이드~업그레이드이고
//  한 단계 위 일반 장비가 따라잡는지 (영웅·난이도와 무관한 장비 데이터 검사라 기본 표 --check 에서만 한 번)
let setFails = [];
if (run && CHECK) {
  const { checkSets } = await import('./qa/lib/balance_sets.mjs');
  const cs = checkSets();
  setFails = cs.fails;
  if (!JSON_OUT) {
    if (!setFails.length) console.log(`✓ 「피의 유물」 세트 ${cs.rows.length}개 띠 안 (` + cs.rows.map((r) => `${r.set} D ${r.D}/${r.Dband}${r.Dup != null ? '/' + r.Dup : ''} · O ${r.O}/${r.Oband}${r.Oup != null ? '/' + r.Oup : ''}`).join(' · ') + ')');
    else { console.log(`✗ 「피의 유물」 세트 띠 밖 ${setFails.length}건:`); for (const f of setFails) console.log('   ' + f); }
  }
}
if (run && CHECK && (fails.length || sideFails.length || setFails.length || sevenFails.length)) process.exitCode = 1;
