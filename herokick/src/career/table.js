// src/career/table.js — 순위표 (CAREER_SPEC 5.4). 담당 career.
//# allFunctionsCalledOnLoad
// 저장의 한 줄은 [승, 무, 패, 득점, 실점]. 순위: 승점 → 골득실 → 다득점 → 맞대결 → 시드 추첨.

import { CB } from '../data/career/career_balance.js';
import { hash } from './rng.js';

export const emptyRow = () => [0, 0, 0, 0, 0];
export const points = (row) => row[0] * CB.table.win + row[1] * CB.table.draw;

/** 결과 하나를 두 줄에 더한다 (줄을 고친다) */
export function addResult(rows, home, away, gh, ga) {
  const H = rows[home];
  const A = rows[away];
  H[3] += gh; H[4] += ga; A[3] += ga; A[4] += gh;
  if (gh > ga) { H[0] += 1; A[2] += 1; } else if (gh < ga) { H[2] += 1; A[0] += 1; } else { H[1] += 1; A[1] += 1; }
}

/** 맞대결: 비긴 구단들끼리의 경기만 모은 승점과 골득실 */
function headToHead(group, games) {
  const rows = new Map(group.map((i) => [i, emptyRow()]));
  for (const g of games) {
    if (!rows.has(g[0]) || !rows.has(g[1])) continue;
    addResult({ [g[0]]: rows.get(g[0]), [g[1]]: rows.get(g[1]) }, g[0], g[1], g[2], g[3]);
  }
  return new Map(group.map((i) => { const x = rows.get(i); return [i, points(x) * 1000 + x[3] - x[4]]; }));
}

/**
 * 순위대로 선 줄: [{ i, club, rank, p, w, d, l, gf, ga, gd, pts }]
 * @param {string[]} clubs 구단 id (줄의 순서) @param {number[][]} rows @param {number[][]} games [홈 칸, 원정 칸, 홈 골, 원정 골] @param key 추첨 씨앗
 */
export function rankTable(clubs, rows, games, ...key) {
  const list = clubs.map((club, i) => {
    const [w, d, l, gf, ga] = rows[i];
    return { i, club, rank: 0, p: w + d + l, w, d, l, gf, ga, gd: gf - ga, pts: points(rows[i]) };
  });
  const main = (a, b) => b.pts - a.pts || b.gd - a.gd || b.gf - a.gf;
  list.sort(main);
  const out = [];
  for (let k = 0; k < list.length;) {
    let e = k + 1;
    while (e < list.length && main(list[k], list[e]) === 0) e += 1;
    const group = list.slice(k, e);
    if (group.length > 1) {
      const h2h = headToHead(group.map((x) => x.i), games);
      const lot = (x) => hash('lot', ...key, x.club);
      group.sort((a, b) => h2h.get(b.i) - h2h.get(a.i) || lot(a) - lot(b));
    }
    out.push(...group);
    k = e;
  }
  out.forEach((x, k) => { x.rank = k + 1; });
  return out;
}
