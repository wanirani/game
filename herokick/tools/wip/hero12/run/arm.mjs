// arm.mjs — 갈래 하나를 한 묶음에서 뛴다. node arm.mjs --arm 이름 --tier 1 --role FW --from 0 --tag a [--every 2 --at 0] [--seed 0]
import fs from 'node:fs';
import { P, play, readCfg } from './lib.mjs';
import { dress } from './arms.mjs';
import { ARMS } from './list.mjs';
const arg = (n, d) => { const i = process.argv.indexOf('--' + n); return i < 0 ? d : process.argv[i + 1]; };
const tier = +arg('tier', 1), role = arg('role', 'FW'), from = arg('from', '0'), tag = arg('tag', 'a'), every = +arg('every', 1), at = +arg('at', 0), S = +arg('seed', 0);
for (const name of arg('arm', '').split(',')) {
  const A = ARMS[name]; if (!A) throw new Error('모르는 갈래 ' + name);
  const rows = [];
  readCfg(tier, role, `${tag}.${from}`).forEach((x, i) => {
    if (i % every !== at) return;
    const cfgs = A.cfg ? A.cfg(x) : x; const list = A.heroes ? A.heroes(cfgs, tier) : [];
    if (list === null) return;
    const d = dress(cfgs, list), cfg = S ? { ...d.cfg, seed: (d.cfg.seed + S * 7919) >>> 0 } : d.cfg;
    rows.push(JSON.stringify({ arm: name, id: x.id, sd: S, t: tier, r: role, h: d.seats, ...play(cfg, x) }));
  });
  if (rows.length) fs.appendFileSync(`${P}/out/arm.${name}.T${tier}.${role}.jsonl`, rows.join('\n') + '\n');
}
