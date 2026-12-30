// replay_ref.mjs — ref12.json.gz 의 경기 70판을 그 안에 든 설정과 정의로 다시 뛰어 결과를 견준다. 커리어를 새로 만들지 않는다.
//   TREE=<sim12.diff 를 붙인 나무> node replay_ref.mjs [--put 새 파일]      다르면 어느 판인지 적고 1 로 끝난다. --put 이면 이 나무의 결과로 새 예를 쓴다
import fs from 'node:fs'; import zlib from 'node:zlib';
import { play } from './lib.mjs';
const REF = process.env.REF || '/tmp/claude-0/s/784790624879/scratchpad/t12/plan/ref12.json.gz', put = process.argv.indexOf('--put');
const L = JSON.parse(zlib.gunzipSync(fs.readFileSync(REF))); let bad = 0;
for (const x of L) {
  const lineup = x.cfg.home.lineup.slice(); x.seats.forEach((s, i) => { lineup[s] = x.defs[i]; });
  const r = play({ ...x.cfg, home: { ...x.cfg.home, lineup, captain: x.captain } }, { ...x, t: x.tier });
  if (JSON.stringify(r) !== JSON.stringify(x.res)) { bad += 1; console.log('다름', x.arm, x.id, JSON.stringify(x.res.s), JSON.stringify(r.s)); }
  x.res = r;
}
if (put > 0) fs.writeFileSync(process.argv[put + 1], zlib.gzipSync(JSON.stringify(L), { level: 9 }));
console.log(`${L.length}판, 다른 판 ${bad}`); process.exit(bad && put < 0 ? 1 : 0);
