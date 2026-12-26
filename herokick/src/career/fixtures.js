// src/career/fixtures.js — 한 번씩 만나는 리그 일정 (CAREER_SPEC 5.2). 담당 career. 저장하지 않는다: 시드로 다시 만든다.
//# allFunctionsCalledOnLoad

import { hashRng, shuffled, chance } from './rng.js';

/**
 * n 구단(짝수)의 한 번 돌아가기 일정 → rounds[라운드][경기] = [홈 칸, 원정 칸] (칸 = 구단 순서의 번호).
 * 같은 key 면 언제나 같은 일정. 홈 · 원정은 구단마다 되도록 번갈아 온다.
 */
export function roundRobin(n, ...key) {
  const r = hashRng('fixtures', ...key);
  const order = shuffled(r, Array.from({ length: n }, (_, i) => i));
  const flip = chance(r, 0.5) ? 1 : 0;
  const rounds = [];
  for (let k = 0; k < n - 1; k++) {
    const ring = (i) => order[1 + ((i + k) % (n - 1))];
    const list = [];
    const a = order[0];
    const b = ring(0);
    list.push((k + flip) % 2 ? [a, b] : [b, a]);
    for (let i = 1; i < n / 2; i++) {
      const x = ring(i);
      const y = ring(n - 1 - i);
      list.push((i + flip) % 2 ? [x, y] : [y, x]);
    }
    rounds.push(list);
  }
  return rounds;
}
