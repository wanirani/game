// 돈의 흐름 (tools/balance.mjs --money): 물건을 하나도 팔지 않는 영웅이 장마다 버는 골드와, 그때 대장장이가 파는 가장 좋은 장비 값을 견준다.
//  번 돈 = 일반 적 85% × 55% × 평균 × (1 + 0.3 (Lv − 1)) + 촛불·촛대 85% + 내용이 정해지지 않은 상자 80% + 보스 500 × Lv + 메인 퀘스트 (loot.js · quests.js 의 식 그대로, 난이도 gold 배율은 적에게만)
//  쓸 돈 = 새 단계(또는 더 좋은 희귀도)의 「명품」 한 벌을 돈이 되는 첫 장에서 (무기 · 머리 · 갑옷 · 망토, 한 영웅) + 물약 두 개 + 무기 강화 한 단계(그 장의 기준 강화, 실패 몫 포함)
//  bag = 그 장을 마친 뒤 남는 돈, wear = 입고 있는 가게 한 벌의 단계/희귀도. best = 그 장에 살 수 있는 한 벌 값, afford = 그 장에 들어설 때 가진 돈 ÷ 한 벌 값
import { STAGES, STAGE_ORDER } from '../../../src/data/stages.js';
import { ENEMIES } from '../../../src/data/enemies.js';
import { QUESTS } from '../../../src/data/quests.js';
import { ITEMS, makeItem } from '../../../src/data/items.js';
import { smithStock, chapterTier, shopStock } from '../../../src/data/shop.js';
import { enhanceCost, ENHANCE_RATES } from '../../../src/game/enhance.js';

const avg = (a) => (a[0] + a[1]) / 2;
export function moneyRows({ diff, wtype = 'whip' }) {
  const rows = [];
  let bag = 0, owned = 0, ownedR = -1;
  for (const sid of STAGE_ORDER.filter((s) => !STAGES[s].side)) {
    const st = STAGES[sid], lv = st.level, ch = st.chapter;
    let foes = 0, candles = 0, chests = 0;
    for (const room of Object.values(st.rooms)) { let box = 0; for (const row of room.map) for (const c of row) {
      if (c >= '1' && c <= '9') { const sp = room.enemies?.[c], e = ENEMIES[typeof sp === 'string' ? sp : sp?.id]; if (e && e.ai !== 'spawner') foes += 0.55 * avg(e.gold ?? [1, 5]) * (1 + (lv - 1) * 0.3) * (diff.gold ?? 1); }
      else if (c === 'C') candles += 0.18 * 7.5 * lv;
      else if (c === 'T') candles += 0.25 * 20 * lv;
      else if (c === '$' && !room.chests?.[box++]) chests += 65 * lv;   // 내용이 정해진 상자(room.chests)는 골드가 없다
    } }
    let quest = 0;
    for (const q of Object.values(QUESTS)) if (q.kind === 'main' && q.goal?.stage === sid) quest += q.reward?.gold ?? 0;
    const income = Math.round(foes * 0.85 + candles * 0.85 + chests * 0.8 + 500 * lv + quest);
    // 이 장에 들어가기 전 마을: 가게는 앞 장까지 깬 것으로 열린다
    const stock = smithStock(ch - 1), T = chapterTier(ch - 1);
    const best = [`w_${wtype}_${T * 2}`, `a_head_${T * 2}`, `a_body_${T * 2}`, `a_cloak_${T * 2}`].map((id) => stock.find((x) => x.baseId === id)).filter(Boolean);
    const cost = best.reduce((a, x) => a + x.price, 0), r = best[0]?.rarity ?? 0;
    const enter = bag;
    let gear = 0;
    if ((T > owned || r > ownedR) && bag >= cost) { gear = cost; owned = T; ownedR = r; }
    const potion = shopStock(ch - 1).filter((x) => ['c_potion', 'c_hipotion'].includes(x.baseId)).at(-1)?.price ?? 0;
    const enh = Math.min(12, Math.floor((ch - 1) * 0.8)), en = enh > 0 ? enhanceCost(makeItem(`w_${wtype}_${T * 2}`, { rarity: r }), enh).gold / (ENHANCE_RATES[enh - 1] / 100) : 0;
    const spend = Math.round(gear + potion * 2 + en);
    bag += income - spend;
    rows.push({ stage: sid, lv, foes: Math.round(foes * 0.85), candles: Math.round(candles * 0.85), chests: Math.round(chests * 0.8), boss: 500 * lv, quest, income, shopTier: T, best: cost, enter, afford: cost ? +(enter / cost).toFixed(2) : 0, spend, wear: `${owned}/${ownedR}`, bag });
  }
  return rows;
}
export function runMoney({ diff, diffId, wtype, json }) {
  const rows = moneyRows({ diff, wtype });
  if (json) console.log(JSON.stringify({ diff: diffId, rows }, null, 1));
  else { console.log(`${diffId} · 돈의 흐름 (팔지 않고, 가게의 가장 좋은 한 벌을 나올 때마다 산다)`); console.table(rows); }
  return 0;
}
