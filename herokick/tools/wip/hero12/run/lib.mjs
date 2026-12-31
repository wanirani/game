// lib.mjs — 재기의 바탕: 나무를 부르고, 경기 하나를 뛰어 한 줄로 줄인다. real_sim.mjs 의 run() 과 같은 설정이다 (humans: [], headless, 우리 팀도 'normal')
import "./pre.mjs";
import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';
import { fileURLToPath, pathToFileURL } from 'node:url';
export const P = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
export const ROOT = path.resolve(process.env.TREE || path.join(P, "herokick"));
export const load = (p) => import(pathToFileURL(path.join(ROOT, p)).href);
export const DATA = await load('src/data/index.js');
await DATA.loadData();
export const PD = await load('src/data/playerdef.js');
export const sim = await load('src/sim/index.js');
const CN = await load('src/career/counter.js');
const { rateAll } = await load('src/career/match.js');
export const CB = (await load('src/data/career/career_balance.js')).CB;
export const gz = (t) => zlib.gzipSync(t, { level: 4 }), ungz = (f) => zlib.gunzipSync(fs.readFileSync(f)).toString('utf8');
export const cfgFile = (t, role, tag) => path.join(P, 'cfg', `${tag}.T${t}.${role}.jsonl.gz`);
export const readCfg = (t, role, tag) => ungz(cfgFile(t, role, tag)).split('\n').filter(Boolean).map((l) => JSON.parse(l));
export const r2 = (x) => Math.round(x * 100) / 100;

/** 경기 하나 → 짧은 줄. x = { cfg, my, half, ace, t } */
export function play(cfg, x, full = false) {
  const m = sim.createMatch({ ...cfg, humans: [], headless: true, difficulty: ['normal', cfg.difficulty[1]] });
  const n = full ? CN.newCounter({ slot: x.my, half: x.half, star: x.ace }) : null, sp = [], T = { all: 0, stop: 0, slow: 0, play: 0 }; let guard = 0;
  while (m.phase !== 'ended' && guard++ < 400000) {
    sim.step(m, []); if (n) CN.feed(n, m);
    if (m.phase === 'play') { T.play += 1; if (m.time.hitStop > 0) T.stop += 1; else if (m.time.scale < 1) T.slow += 1; }
    for (let i = 0; i < m.events.length; i++) {
      const e = m.events[i];
      if (e.type === 'special' && e.phase === 'cutin') {
        const other = m.spx.live.some((R) => R.team !== e.team && R.by !== e.by && R.phase !== 'done');
        sp.push([m.tick, 0, e.by, e.kind[0] === 'd' ? e.kind.slice(0, 2) : e.kind[0], other ? 1 : 0, 0]);
      } else if (e.type === 'specialResult') { for (let k = sp.length - 1; k >= 0; k--) if (sp[k][2] === e.by && !sp[k][1]) { sp[k][1] = m.tick; sp[k][5] = e.ok ? 1 : 0; break; } }
    }
  }
  const s = sim.summarize(m), R = rateAll(s, x.half, x.t), rec = s.players.map((p) => p.rec);
  // near = 앞 필살기의 결과 뒤 3초(180틱) 안에(또는 끝나기 전에) 시작한 것. ans = 그 가운데 상대의 살아 있는 필살기에 맞선 것(세이브 · 수비)
  let near = 0, ans = 0;
  for (let i = 1; i < sp.length; i++) if (sp[i][0] - (sp[i - 1][1] || sp[i - 1][0]) < 180) { near += 1; if (sp[i][4]) ans += 1; }
  return {
    s: s.score, sh: [s.teams[0].shots, s.teams[1].shots], on: [s.teams[0].onTarget, s.teams[1].onTarget], po: r2(s.teams[0].possession), kd: [s.teams[0].knockdowns, s.teams[1].knockdowns],
    g: rec.slice(0, 5).map((r) => r.goals), a: rec.slice(0, 5).map((r) => r.assists), S: rec.slice(0, 5).map((r) => r.shots), sv: [rec[0].saves, rec[5].saves],
    rt: R.list.slice(0, 5).map((r) => r2(r.rate)), mvp: R.mvp, sp: sp.map((q) => [q[2], q[3], q[5]]), near, ans, T: [T.play, T.stop, T.slow],
    ...(full ? { raw: { ...s, mis: CN.countsAt(n) } } : null),
  };
}
