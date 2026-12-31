// tools/motion_real.mjs — 진짜 경기를 통째로 돌며 공이 닿는 모든 순간을 잰다 (tools/motion_probe.mjs 의 각본과 사건 하나씩으로는 못 보던 것).
//   node tools/motion_real.mjs [--root 나무] [--m 0,1,…] [--gate] [--json 파일] [--list]
// 순간마다: 공에 가장 가까운 몸 부위(뜻한 부위인가) · 닿는 틱의 틈 · 멈춘 동안의 가장 큰 틈 · 차는 무릎의 각 · 공이 30 cm 떠났을 때 찬 발이 나아간 거리.
// 묶음: 헤딩은 준비 틱(0–3 · 4–8 · 9–14 · 15+)과 공 높이로, 킥은 종류로, 높은 공의 패스 · 슬라이딩 · 펀트 · 던지기 · 막기 · 받기는 따로. 문턱은 아래 GATE.
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { openPage, go } from './motion_probe.mjs';
import { matchIntent } from './motion_probe_sim.mjs';

const HERE = path.dirname(fileURLToPath(import.meta.url)), A = process.argv.slice(2), arg = (k, d) => { const i = A.indexOf('--' + k); return i < 0 ? d : A[i + 1] && !A[i + 1].startsWith('--') ? A[i + 1] : true; };
const ROOT = path.resolve(String(arg('root', path.join(HERE, '..')))), MS = String(arg('m', '0,1,2,3')).split(',').map(Number);
/** any = 부위를 따지지 않음 (굴려 주는 공은 엉덩이 옆을 스쳐 돌아 나온다). 묶음마다: 틈 cm(닿는 틱 · 멈춘 동안) · 무릎의 끝 · 발이 나아갈 cm · 어긋나도 되는 몫 */
export const GATE = Object.freeze({
  '헤딩': { gap: 6, hold: 8, off: 0.05 }, '발리': { gap: 6, hold: 8, off: 0.1 }, '슛': { gap: 6, hold: 8, knee: 70, go: 15, off: 0.05 }, '패스': { gap: 6, hold: 8, knee: 85, go: 12, off: 0.05 },
  '높은 패스': { gap: 6, hold: 8, off: 0.1 }, '슬라이딩': { gap: 6, hold: 8, off: 0.1 }, '펀트': { gap: 6, hold: 8, knee: 60, off: 0.1 }, '던지기': { gap: 12, any: true, off: 0.15 }, '막기': { gap: 8, off: 0.2 }, '받기': { gap: 8, off: 0.25 },
});

/** 페이지 안에서: 한 틱씩 걸으며 사건을 적는다 */
function inPage() {
  const MP = window.__MP, R = (window.__R = { all: [], open: [] }), r3 = (x) => +x.toFixed(3);
  const PART = (k) => (/^(forehead|headtop|face|headside|headback|neck)/.test(k) ? 'head' : /^(hand|forearm)/.test(k) ? 'hand' : /^(chest|belly|flank)/.test(k) ? 'chest' : /^thigh/.test(k) ? 'thigh' : /^(back|arm)/.test(k) ? 'body' : 'foot');
  const best = (o) => { const p = {}; for (const k in o.all) { const q = PART(k); if (!(o.all[k] >= p[q])) p[q] = o.all[k]; } return p; };
  const ball = () => { const b = MP.ctx.chars.ball.position; return [b.x, b.y, b.z]; }, d3 = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);
  const foot = (a, s) => { const w = a.rig.bones['foot' + s].bone.matrixWorld.elements; return [w[12], w[13], w[14]]; };
  const see = (a) => { a.root.updateMatrixWorld(true); return best(MP.contactOf(a, ball(), ['instep'], '')); };
  R.run = (n) => {
    while (n-- > 0) {
      const ev = MP.step(1), M = MP.hk.match; if (!M || M.phase === 'fulltime' || M.phase === 'ended') return -1;
      for (const o of R.open) {      // 멈춘 동안의 틈 · 공이 떠난 뒤의 다리
        o.n++; const a = MP.ctx.chars.actors[o.id], b = ball(), p = M.players[o.id];
        if (o.soft) { const s = see(a); if (s[o.want] < o.gap) { o.gap = o.hold = r3(s[o.want]); o.by = r3(Math.min(...Object.values(s))); o.near = Object.keys(s).find((k) => s[k] === Math.min(...Object.values(s))); } }      // 받기: 사건은 공이 몸 둘레에 든 틱이고, 살에 닿는 것은 그 뒤다
        else if (o.still && p.ts === 0 && M.ball.x === o.sx && M.ball.z === o.sz) {      // 공이 떠난 뒤에도 몸만 멈춰 있는 틱(태클)은 sim 의 몫이라 세지 않는다
          const s = see(a); o.h.push(r3(s[o.want])); } else o.still = false;
        if (!o.soft && o.go === null && d3(b, o.b0) >= 0.3) { a.root.updateMatrixWorld(true); o.go = r3(d3(foot(a, o.side), o.f0)); }
      }
      R.open = R.open.filter((o) => o.n < 16 && (o.soft || o.still || o.go === null));
      for (const e of ev) {
        const id = e.type === 'save' ? e.gk : e.by; if (!['kick', 'trap', 'save'].includes(e.type) || !(id >= 0) || M.phase !== 'play') continue;
        const p = M.players[id], a = MP.ctx.chars.actors[id]; if (!p || !a || !a.root.visible) continue;
        const c = a.animator.cur.name, act = p.act || {}, y = e.y ?? M.ball.y; let kind = '', want = 'foot';
        if (e.type === 'save') { if (e.kind === 'special' || /block/.test(e.kind || '')) continue; kind = '막기'; want = 'hand'; }
        else if (e.type === 'trap') { kind = '받기'; want = /chest/.test(e.kind) ? 'chest' : /thigh/.test(e.kind) ? 'thigh' : p.isGK ? 'hand' : 'foot'; }
        // 무릎 높이의 '헤딩'은 발로 받는다
        else if (p.state === 'aerial') { const h = /^(hd_|header)/.test(c) || (/^(header|diving)/.test(e.kind || p.sub || '') && !/^(vl_|k_)/.test(c)); kind = h ? '헤딩' : '발리'; want = h ? 'head' : 'foot'; }
        else if (p.state === 'special') continue;
        else if (e.kind === 'gkThrow') { kind = '던지기'; want = 'hand'; } else if (e.kind === 'gkPunt') kind = '펀트'; else if (p.state === 'slide' || e.kind === 'slide') kind = '슬라이딩';
        else if (e.kind === 'shot' || e.kind === 'clear') kind = '슛'; else kind = y > 0.5 ? '높은 패스' : '패스';
        for (const o of R.open) if (o.id !== id) { o.still = o.soft = false; o.h.length = Math.max(0, o.h.length - 4); }      // 공이 벌써 다른 사람에게 맞았다: 그림의 공이 그리로 옮겨 가던 틱은 빼고 센다
        const s = see(a), b = ball(), j = MP.joints(a), near = Object.keys(s).sort((x, z) => s[x] - s[z])[0], fl = foot(a, 'L'), fr = foot(a, 'R'), side = /^k_/.test(c) ? (/_l$/.test(c) ? 'L' : 'R') : d3(fl, b) < d3(fr, b) ? 'L' : 'R';
        const o = { kind, sub: e.kind || p.sub, tick: M.tick, id, clip: c, y: +y.toFixed(2), wind: act.contact ?? null, want, near, gap: r3(s[want]), hold: r3(s[want]), by: r3(s[near]), knee: Math.round(j['knee' + side]), go: null, side, b0: b, f0: side === 'L' ? fl : fr, n: 0, sx: M.ball.x, sz: M.ball.z, h: [], still: true, soft: e.type === 'trap' };
        R.all.push(o); if (e.type !== 'save') R.open.push(o);
      }
    }
    return MP.hk.match.tick;
  };
}

export function report(all, list = false) {
  const G = {}, put = (k, e) => (G[k] = G[k] || []).push(e), out = []; let fail = 0;
  for (const e of all) {
    if (e.h && e.h.length) e.hold = Math.max(e.gap, ...e.h);
    put(e.kind, e);
    if (e.kind === '헤딩') { const w = e.wind ?? 0; put('  헤딩 · 준비 ' + (w <= 3 ? '0–3' : w <= 8 ? '4–8' : w <= 14 ? '9–14' : '15+'), e); put('  헤딩 · 공 ' + (e.y < 1.5 ? '1.5 m 아래' : e.y < 1.9 ? '1.5–1.9' : e.y < 2.3 ? '1.9–2.3' : '2.3 위'), e); }
    else if (e.kind === '슛') put('  슛 · ' + e.clip.replace(/_l$/, ''), e);
  }
  const q = (v, p) => { v = v.filter((x) => x !== null && Number.isFinite(x)).sort((a, b) => a - b); return v.length ? v[Math.min(v.length - 1, Math.floor(v.length * p))] : NaN; }, cm = (x) => (Number.isFinite(x) ? (x * 100).toFixed(0) : '·').padStart(4);
  for (const k of Object.keys(G).sort((a, b) => a.trim().localeCompare(b.trim(), 'ko'))) {
    const v = G[k], g = GATE[v[0].kind], bad = v.filter((e) => (e.miss = [e.gap * 100 > g.gap && '틈', g.hold && e.hold * 100 > g.hold && '붙듦', !g.any && e.near !== e.want && e.by < e.gap - 0.01 && '부위:' + e.near, g.knee && e.knee > g.knee && '무릎', g.go && e.go !== null && e.go * 100 < g.go && '다리'].filter(Boolean)).length), top = !k.startsWith(' ');
    const no = bad.length > Math.max(1, v.length * g.off); if (no && top) fail++;
    out.push(`${top ? (no ? 'FAIL ' : 'PASS ') : '     '}${k.padEnd(20)} ${String(v.length).padStart(4)}번 · 어긋남 ${String(bad.length).padStart(3)} · 틈 cm 50/90/끝 ${cm(q(v.map((e) => e.gap), 0.5))}${cm(q(v.map((e) => e.gap), 0.9))}${cm(q(v.map((e) => e.gap), 1))} · 붙듦 90 ${cm(q(v.map((e) => e.hold), 0.9))} · 무릎 50/90 ${q(v.map((e) => e.knee), 0.5)}/${q(v.map((e) => e.knee), 0.9)} · 나아감 10/50 ${cm(q(v.map((e) => e.go), 0.1))}${cm(q(v.map((e) => e.go), 0.5))}`);
    if (list && top) for (const e of bad.slice(0, 12)) out.push(`        m${e.m} t${e.tick} id${e.id} ${e.sub} ${e.clip} 공 ${e.y} m 준비 ${e.wind} 틈 ${cm(e.gap)} 붙듦 ${cm(e.hold)} 무릎 ${e.knee} 나아감 ${cm(e.go)} [${e.miss.join(' ')}]`);
  }
  return { text: out.join('\n'), fail };
}

const isMain = process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url);
if (isMain) {
  let all = [];
  if (arg('from', '')) for (const f of String(arg('from')).split(',')) all.push(...JSON.parse(fs.readFileSync(f, 'utf8')));
  else {
    const require = createRequire(import.meta.url); let pw; try { pw = require('playwright'); } catch { pw = createRequire('/usr/lib/node_modules/')('playwright'); }
    const { startServer } = await import(pathToFileURL(path.join(ROOT, 'tools/serve.mjs')).href), srv = await startServer({ port: 0, root: ROOT, quiet: true });
    const br = await pw.chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
    for (const m of MS) {
      const page = await openPage(br, srv.url.replace(/\/$/, ''), { quality: 'low' });
      try { await go(page, await matchIntent(m)); await page.evaluate('(' + inPage.toString() + ')()'); await page.evaluate(() => { const g = window.__MP.stage; if (g) g.render = () => {}; });
        for (;;) { const t = await page.evaluate(() => window.__R.run(300)); if (t < 0 || t > 20000) break; }
        const r = await page.evaluate(() => window.__R.all.map(({ b0, f0, still, soft, sx, sz, n, ...e }) => e)); for (const e of r) all.push({ m, ...e }); console.error('경기', m, r.length);
      } catch (e) { console.error('ERR', m, String(e.message).slice(0, 300)); process.exitCode = 1; }
      if (page.errors && page.errors.length) console.error('오류', page.errors.slice(0, 3)); await page.close();
    }
    await br.close(); await srv.close();
  }
  if (arg('json', '')) fs.writeFileSync(String(arg('json')), JSON.stringify(all));
  const R = report(all, !!arg('list', false)); console.log(R.text); console.log(R.fail ? `어긋난 묶음 ${R.fail}` : '모두 통과'); if (arg('gate', false) && R.fail) process.exitCode = 1;
}
