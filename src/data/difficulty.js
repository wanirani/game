// 난이도 5단계
// enemyHp/enemyAtk: 적 체력·공격력 배율, enemySpeed: 적 이동/공격 속도, aggro: AI 공격 빈도 배율
// exp/gold/drop: 보상 배율, enhanceBonus: 강화 성공률 가산(%p), lives: 시작 목숨, continues: 스테이지당 컨티뉴
// healDrop: 회복 아이템 드롭 배율, elite: 정예 몬스터 출현 확률, scoreMult: 점수 배율
export const DIFFICULTIES = [
  {
    id: 'easy', name: '견습 헌터', eng: 'APPRENTICE', color: '#7ee07e',
    desc: '처음 악마성에 발을 들이는 이를 위한 난이도. 적이 약하고 회복 아이템이 넉넉합니다.',
    enemyHp: 0.6, enemyAtk: 0.5, enemySpeed: 0.85, aggro: 0.7,
    exp: 1.0, gold: 1.0, drop: 1.1, enhanceBonus: 10, lives: 5, continues: 99,
    healDrop: 1.6, elite: 0.0, scoreMult: 0.5, bossHp: 0.65,
  },
  {
    id: 'normal', name: '숙련 헌터', eng: 'HUNTER', color: '#e8c872', // 카엘의 기본 직업 '헌터'와 구분
    desc: '표준 난이도. 악마성 본연의 긴장감을 즐길 수 있습니다.',
    enemyHp: 1.0, enemyAtk: 1.0, enemySpeed: 1.0, aggro: 1.0,
    exp: 1.0, gold: 1.0, drop: 1.0, enhanceBonus: 0, lives: 3, continues: 9,
    healDrop: 1.0, elite: 0.04, scoreMult: 1.0, bossHp: 1.0,
  },
  {
    id: 'hard', name: '베테랑', eng: 'VETERAN', color: '#ffa640',
    desc: '적이 더 단단하고 공격적입니다. 정예 몬스터가 자주 나타납니다.',
    enemyHp: 1.45, enemyAtk: 1.4, enemySpeed: 1.1, aggro: 1.25,
    exp: 1.25, gold: 1.2, drop: 1.15, enhanceBonus: 0, lives: 3, continues: 5,
    healDrop: 0.8, elite: 0.1, scoreMult: 1.5, bossHp: 1.4,
  },
  {
    id: 'nightmare', name: '악몽', eng: 'NIGHTMARE', color: '#ff4a5a',
    desc: '악몽 같은 밤. 적의 공격 패턴이 강화되고 실수 하나가 치명적입니다.',
    enemyHp: 2.1, enemyAtk: 2.0, enemySpeed: 1.2, aggro: 1.5,
    exp: 1.6, gold: 1.5, drop: 1.35, enhanceBonus: -3, lives: 2, continues: 3,
    healDrop: 0.6, elite: 0.18, scoreMult: 2.5, bossHp: 2.0,
  },
  {
    id: 'inferno', name: '지옥', eng: 'INFERNO', color: '#c07cff',
    desc: '진정한 악마성. 모든 적이 광폭화하고 보스는 새 패턴을 사용합니다. 전설의 헌터만 도전하십시오.',
    enemyHp: 3.0, enemyAtk: 3.0, enemySpeed: 1.3, aggro: 1.8,
    exp: 2.2, gold: 2.0, drop: 1.6, enhanceBonus: -5, lives: 1, continues: 1,
    healDrop: 0.4, elite: 0.3, scoreMult: 4.0, bossHp: 2.8,
  },
];
export const DIFF = Object.fromEntries(DIFFICULTIES.map((d) => [d.id, d]));
export function getDiff(id) { return DIFF[id] || DIFF.normal; }
const NG_FOE_ATK = 0.9;   // 회차에서 장의 적 공격 보정이 넘지 못하는 값 (docs/specs/balance_2026_12.md §4, tools/balance.mjs --ng 의 받는 피해 상한 1.15 / 1.45 / 1.65)
/**
 * 장마다의 적 보정 (stages.js FOE → stage.foe). 난이도 표의 적 배율에 곱한 복사본을 돌려준다 — 보정이 없으면 받은 그대로.
 *  hpFloor / atkFloor : 바탕 값이 이보다 낮은 적(1장의 까마귀가 22장에 다시 나올 때)을 그 차이의 80% 만큼 끌어올린다 (종류 사이의 순서는 남는다)
 *  hpCeil             : 바탕 체력이 이보다 높은 적(골렘·거신조)을 그 차이의 80% 만큼 끌어내린다 (한 마리에 스무 번 넘게 때리지 않게)
 *  hp / atk           : 그 장의 모든 일반 적에 곱하는 배율
 * 회차(ngWorld 가 stage.ngFrom 을 적는다)에서는 atk 를 NG_FOE_ATK 로 묶는다: 9·11·16장의 atk 는 새 갑옷 단계를 막 입은 영웅에 맞춘 값인데 회차의 영웅은 처음부터 7단계 차림이다
 * 보스는 자기 표의 값만 쓴다. 게임(world.js spawnEnemy)과 표(tools/balance.mjs)가 이 함수 하나를 함께 쓴다
 */
export function foeDiff(diff, stage, def) {
  const ng = stage?.ngFrom != null, f = stage?.foe ?? (ng ? {} : null);
  if (!f || !def || def.ai === 'spawner' || (f.stage && f.stage !== stage.id)) return diff;   // 탑은 이 장의 방만 빌려 간 복사본(id 'tower') — 탑의 곡선 그대로
  const pull = (v, lo, hi) => { const to = v < lo ? lo : v > hi ? hi : v; return v > 0 ? (v + (to - v) * 0.8) / v : 1; };
  const hp = (f.hp ?? 1) * pull(def.hp, f.hpFloor ?? 0, f.hpCeil ?? Infinity), atk = Math.min(f.atk ?? 1, ng ? NG_FOE_ATK : Infinity) * pull(def.atk, f.atkFloor ?? 0, Infinity);
  return hp === 1 && atk === 1 ? diff : { ...diff, enemyHp: (diff?.enemyHp ?? 1) * hp, enemyAtk: (diff?.enemyAtk ?? 1) * atk };
}
/** [playb] 난이도 순서 (쉬움 0 → 지옥 4). 모르는 id 는 -1 */
export function diffRank(id) { return DIFFICULTIES.findIndex((d) => d.id === id); }
/**
 * [playb] 방 범례 적 칸의 난이도 범위: { id, minDiff?: 'hard', maxDiff?: 'normal' } — 지금 난이도가 범위 밖이면 그 적은 나오지 않는다.
 * 문자열 칸이나 범위가 없는 칸은 늘 나온다
 */
export function diffAllows(spec, id) {
  if (!spec || typeof spec !== 'object') return true;
  const r = Math.max(0, diffRank(id) < 0 ? diffRank('normal') : diffRank(id));
  if (spec.minDiff && diffRank(spec.minDiff) >= 0 && r < diffRank(spec.minDiff)) return false;
  if (spec.maxDiff && diffRank(spec.maxDiff) >= 0 && r > diffRank(spec.maxDiff)) return false;
  return true;
}
