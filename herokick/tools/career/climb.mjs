// tools/career/climb.mjs — 떡케이크 리그부터 그 위 리그의 첫 홈 경기 앞에 선 저장을 만든다. 담당 나(리그와 세기).
//   import { climb } from './career/climb.mjs';  const doc = await climb(2);        2 = 떡케이크(시민 운동장), 3 = 핫케이크(큰 경기장의 저녁), 4 = 컵케이크, 5 = 케이크. 컵의 날은 쉬고 지나간다
// 옛 저장 표본(saves/t7.json 의 FW_end)에서 출발해 규칙 그대로 올라간다. 씨앗이 정해져 있어 늘 같은 저장이 나온다. steady.mjs · hitch.mjs 가 쓴다.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { OPEN_TIER } from '../../src/data/career/leagues.js';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');

/** 도구의 장면(steady.mjs) · 길(hitch.mjs)의 이름과 단계. 그 리그가 열린 판에서만 나온다 */
export const CLIMBS = Object.freeze([['civic', 2], ['lit', 3], ['cupcake', 4], ['cake', 5]].filter(([, t]) => t <= OPEN_TIER));

export async function climb(tier) {
  const g = (f) => import(pathToFileURL(path.join(ROOT, f)).href);
  const [S, M, T, SE, R, GR, bot, C] = await Promise.all(['src/career/state.js', 'src/career/match.js', 'src/career/transfer.js', 'src/career/season.js', 'src/career/rng.js', 'src/career/growth.js', 'tools/career/bot.mjs', 'src/career/cup.js'].map(g));
  const league = (s) => C.restCup(s).state;                    // 컵의 날이면 쉬고 리그의 날로. 아니면 그대로다
  const play = (s, skill, r) => { const pre = M.preview(s), k = M.kickoff(s); return M.applySummary(k.state, bot.playBot(k.intent, pre, skill, r, { goal: tier }), k.intent.context.career).state; };
  const year = (s, r) => { while (!SE.seasonOver(s)) { s = play(league(s), 'good', r); if (s.me.ap > 0) s = GR.spendAp(s, GR.recommendAp(s)).state; } return s; };
  let s = S.migrate(JSON.parse(fs.readFileSync(path.join(ROOT, 'tools/career/saves/t7.json'), 'utf8')).FW_end).doc;
  for (let t = 2; t <= tier; t++) {
    let end = SE.seasonOver(s) ? s : null;
    for (let i = 0; !end && i < 300; i++) { const y = year(s, R.hashRng('up', i)); if (y.season.end.offers.some((o) => o.tier === t)) end = y; }
    s = T.acceptOffer(end, end.season.end.offers.findIndex((o) => o.tier === t)).state;
    s = league(s);
    while (!M.preview(s).home) s = league(play(s, 'normal', R.hashRng('h', t)));
  }
  return s;
}
