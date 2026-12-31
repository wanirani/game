// src/gfx/shell.js — 진짜 경기 위에 씌우는 보기 전용 껍데기 (ARCHITECTURE 17.7절). 담당 gfx-core.
//# allFunctionsCalledOnLoad
// 골 장면 · 다시 보기 · 경기의 끝은 진짜 경기의 몇 칸만 바꾼 '보기 전용 경기'를 그린다.
// Object.create(진짜) 로 씌우면 안 된다: 엔진은 남의 원형(prototype)이 된 물건마다 모양을 따로 준다. 첫 골 뒤로 열 명의 모양이 열 가지로 갈라져
// 규칙 · 자세 · 화면의 모든 함수가 경기가 끝날 때까지 느린 길로 돈다 (짜 둔 빠른 코드도 그때마다 버려진다).
// 그래서 껍데기는 베낀 것이다. 그림마다 renew() 가 진짜의 값을 다시 옮기고, 껍데기에 따로 적은 칸은 그대로 둔다 (Object.create 와 같은 뜻).

const same = (a, b) => a === b || (a !== a && b !== b);

export class Shell {
  /** src 진짜 물건 · more 껍데기에만 있는 칸의 이름 (모두 같은 차례로 가져 모양이 하나다) */
  constructor(src, more = null) {
    this.src = src;
    const q = this.q = { ...src };
    if (more) for (let i = 0; i < more.length; i++) if (!(more[i] in q)) q[more[i]] = undefined;
    this.last = Object.values(src);
    this.mine = this.last.map(() => false);
  }

  /** 껍데기만의 값을 입힌다: 진짜와 우연히 같은 값이어도 이제부터 껍데기의 것이다 → 껍데기 */
  wear(values) {
    const keys = Object.keys(this.src);
    for (const k in values) { this.q[k] = values[k]; const i = keys.indexOf(k); if (i >= 0) this.mine[i] = true; }
    return this.q;
  }

  /** 진짜의 지금 값으로. 껍데기에서 고친 칸은 두고 간다 */
  renew() {
    const { src, q, last, mine } = this;
    let i = 0;
    for (const k in src) {
      if (i === last.length) { last.push(undefined); mine.push(false); }
      if (!mine[i]) {
        const v = src[k];
        if (!same(q[k], last[i])) mine[i] = true;
        else if (!same(v, last[i])) { last[i] = v; q[k] = v; }
      }
      i += 1;
    }
    return q;
  }
}

/** 선수의 껍데기에만 있는 칸 (골 장면의 몸짓: chars/party.js · chars/animmap.js 가 읽는다) */
export const ACTING = Object.freeze(['cheer', 'cheerK', 'cheerV', 'cheerT', 'cheerNo', 'tp']);
/** 경기의 껍데기에만 있는 칸 */
export const STAGED = Object.freeze(['goalScene', 'goalTick']);

// 껍데기와 다시 보기의 사본(replay.js)은 진짜와 같은 모양에서 갈라져 나온다. 그 갈래를 첫 골에서 처음 내고 진짜에서는 안 변하던 칸을 거기서 처음
// 고치면, 진짜의 모양을 믿던 함수 수백 개의 빠른 코드가 골의 순간에 버려진다. 막 뒤에서 한 번 해 둔다 (진짜의 값은 그대로다).
const OTHER = {};
function prime(src, more) {
  const q = new Shell(src, more).q;
  for (const k in q) { const v = q[k]; q[k] = typeof v === 'number' ? v + 1 : v === null || v === undefined ? OTHER : null; q[k] = v; }
}
export function primeShells(match) {
  prime(match, STAGED); prime(match.ball, null);
  for (const p of match.players) prime(p, ACTING);
  for (const t of match.teams) prime(t, null);
}
