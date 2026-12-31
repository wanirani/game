#!/usr/bin/env node
// tools/motion_probe.mjs — 공을 다루는 동작마다 연속 사진과 숫자를 내는 측정기 (animprobe.mjs 의 길을 잇는다). src 는 읽기만 한다. 담당 tools.
//
//   node tools/motion_probe.mjs --list                                   각본 이름과 묶음
//   node tools/motion_probe.mjs --only pass,shot_run [--rigs generic,hero] [--foot L,R] [--out 폴더] [--json 파일]
//   node tools/motion_probe.mjs --only header --bodies small,tall,broad,yi_sunsin,heracles,jeanne_darc --gate
//   node tools/motion_probe.mjs --real "kind=kick,sub=ground,band=3" [--take 3] [--n 30]      로봇끼리의 진짜 경기에서 그 순간을 찾아 찍는다
//   node tools/motion_probe.mjs --stats [--n 30]                          각도 띠와 한 경기의 번 수 (motion_probe_sim.mjs)
//
// --only 는 묶음 이름(pass turned long shot header volley trap dribble duel gait special gk cele)이나 각본 이름, 또는 all.
// --rigs generic = 일반 선수(작은 · 큰 · 넓은 몸), hero = 이순신 · 헤라클레스 · 잔 다르크. 숫자는 몸마다, 사진은 몸 묶음마다 첫 몸 하나 (--strips all 이면 모두, none 이면 없음).
// --foot R,L: L 은 장면을 좌우로 뒤집은 것 (반대쪽으로, 반대 발로).
// 사진: 위 = 차는 발 쪽 옆에서 가까이, 아래 = 그 틱의 경기 카메라(1000×609)에서 배우 둘레를 1.5배로 오린 것. 빨간 테 = 공이 떠나는(닿는) 틱.
// 숫자: 닿을 자리와 공 겉면의 사이(m, − 는 공 속으로 들어감) · 진짜로 가장 가까운 자리 · 몸/골반과 공이 떠나는 방향의 각 · 발이 휘두르는 방향과의 각 ·
//       디딤발의 옆 거리와 미끄러짐 · 그림을 끌어 맞춘 거리 · 관절의 끝값과 한계를 넘은 틱 · 팔다리가 몸통에 든 깊이 · 땅 밑 · 틱 사이의 튐.
// --gate: 문턱(LIMITS)을 넘은 것이 있으면 끝 코드 1.
// 틱마다는 그리지 않고 자세만 적어 두었다가, 접촉 틱을 안 뒤에 고른 틱만 그린다. 한 묶음에 1분쯤.

import fs from 'node:fs';
import path from 'node:path';
import { createHash } from 'node:crypto';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import { pageProbe } from './motion_probe_page.js';
import { matchIntent, statsIn, bandOf } from './motion_probe_sim.mjs';

const HERE = path.dirname(fileURLToPath(import.meta.url)), ROOT = path.resolve(HERE, '..');
const ARGS = ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--autoplay-policy=no-user-gesture-required'];

/** 문턱 (만드는 사람이 넘어야 할 것) */
export const LIMITS = Object.freeze({
  gap: [-0.07, 0.06],        // 닿을 자리 — 공의 겉면 (m)
  nearSlack: 0.05,           // 엉뚱한 자리가 닿을 자리보다 이만큼 넘게 가까우면 틀림
  seen: 0.10,                // 접촉 그림(히트스톱이 붙드는)에서 그려진 공 겉면과의 사이
  bestAt: 1,                 // 발이 공에 가장 가까운 틱이 접촉 틱에서 벗어난 틱
  hipAng: 70, swingAng: 45,  // 골반 · 휘두르는 발과 공의 방향 (도)
  plantSide: [0.10, 0.50], plantSlip: 0.10, plantY: [-0.03, 0.06],
  over: 5,                   // 관절이 한계를 넘은 각
  inside: 0.035,             // 팔다리가 몸통에 든 깊이
  under: -0.03,              // 발이 땅 밑
  pop: 60,                   // 도/틱²
  nudge: 0.25,               // 끌어 맞춘 거리
});

function parse(argv) {
  const o = { only: null, rigs: ['generic', 'hero'], bodies: null, foot: ['R'], out: '.work/motion_probe', json: null, gate: false, list: false, strips: 'first', real: null, take: 2, n: 30, stats: false, quality: 'mid', quiet: false, full: false, tile: 300, at: null, tag: '' };
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i], v = () => { if (i + 1 >= argv.length) throw new Error(a + ' 에 값이 없음'); return argv[++i]; };
    if (a === '--only') o.only = v().split(','); else if (a === '--rigs') o.rigs = v().split(','); else if (a === '--bodies') o.bodies = v().split(','); else if (a === '--foot') o.foot = v().split(',');
    else if (a === '--out') o.out = v(); else if (a === '--json') o.json = v(); else if (a === '--gate') o.gate = true; else if (a === '--list') o.list = true; else if (a === '--strips') o.strips = v();
    else if (a === '--real') o.real = v(); else if (a === '--take') o.take = Number(v()); else if (a === '--n') o.n = Number(v()); else if (a === '--stats') o.stats = true; else if (a === '--quality') o.quality = v();
    else if (a === '--quiet') o.quiet = true; else if (a === '--full') o.full = true; else if (a === '--tile') o.tile = Number(v()); else if (a === '--at') o.at = v().split(',').map(Number); else if (a === '--tag') o.tag = v();
    else if (a === '-h' || a === '--help') { console.log(fs.readFileSync(fileURLToPath(import.meta.url), 'utf8').split('\n').slice(1, 22).map((l) => l.replace(/^\/\/ ?/, '')).join('\n')); process.exit(0); } else throw new Error('모르는 인자: ' + a);
  }
  return o;
}

// ───────────────────────── 경기 열기 ─────────────────────────

const COL = (p, s) => ({ primary: p, secondary: s, accent: s });
export const BODIES = Object.freeze({
  small: { page: 'G', id: 1, rig: 'generic' }, tall: { page: 'G', id: 2, rig: 'generic' }, broad: { page: 'G', id: 3, rig: 'generic' }, normal: { page: 'G', id: 4, rig: 'generic' },
  yi_sunsin: { page: 'H', id: 1, rig: 'hero' }, heracles: { page: 'H', id: 2, rig: 'hero' }, jeanne_darc: { page: 'H', id: 3, rig: 'hero' }, achilles: { page: 'H', id: 4, rig: 'hero' },
});
const RIG = { generic: ['tall', 'small', 'broad'], hero: ['yi_sunsin', 'heracles', 'jeanne_darc'] };
/** 발동 동작 열하나의 임자 (경기 S1 · S2) */
export const LAUNCHES = { spin: ['S1', 1, 'uldolmok_whirlpool'], header: ['S1', 2, 'atlas_burden'], flying: ['S1', 3, 'orleans_dawn'], overhead: ['S1', 4, 'pelian_spear'], stomp: ['S1', 6, 'rolands_breach'], charge: ['S1', 7, 'toulon_cannonade'], volley: ['S1', 8, 'vanishing_arrow'], heel: ['S1', 9, 'trojan_horse_gift'], summon: ['S1', 1, 'turtle_ship_charge'], rapid: ['S2', 4, 'musketeer_lunge'], skyfall: ['S2', null, null] };
/** 필살 돌파(sd_) · 수비(sg_) · 세이브(sv_): [경기, 자리, 기술] */
export const SKILLS = {
  sd_dash: ['S1', 3, 'banner_charge'], sd_blink: ['S1', 8, 'greenwood_hide_and_seek'], sd_ride: ['S1', 7, 'alps_crossing'], sd_whirl: ['S2', 2, 'la_volta'], sd_clone: ['S2', 4, 'all_for_one'],
  sg_wall: ['S1', 1, 'hagikjin'], sg_pull: ['S1', 2, 'nemean_grapple'], sg_shock: ['S1', 6, 'oliphant_blast'], sg_freeze: ['S1', 7, 'austerlitz_mist'], sg_rush: ['S2', 4, 'gascon_riposte'],
  sv_roar: ['S1', 0, 'gwiju_whirlwind'], sv_palm: ['S1', 5, 'bear_sumo_palm'], sv_rampart: ['S2', 0, 'twelve_paladins'], sv_vortex: ['S2', 5, 'nelson_touch'],
};
const SIDES = {
  H: [['gang_gamchan', 'yi_sunsin', 'heracles', 'jeanne_darc', 'achilles'], ['kintaro', 'roland', 'napoleon', 'robin_hood', 'odysseus']],
  S2: [['charlemagne', 'xiang_yu', 'elizabeth_i', 'romulus', 'dartagnan'], ['nelson', 'spartacus', 'leonardo_da_vinci', 'gwanggaeto', 'alexander']],
};
SIDES.S1 = SIDES.H;
export async function intentOf(kind, half = 240) {
  const humans = [{ team: 0, device: 'kb' }], options = { hazards: false, golden: false, intro: false, cutin: 'short', autoSwitch: 'off', replay: 'off' };
  if (kind === 'G') {
    const it = await matchIntent(0, half), L = it.config.home.lineup, set = (i, height, build, atkStyle) => Object.assign(L[i], { height, build, ...(atkStyle ? { atkStyle } : null) });
    set(0, 1.86, 1.0); set(1, 1.63, 0.94, 'kick'); set(2, 1.94, 1.0, 'fist'); set(3, 1.78, 1.2, 'fist'); set(4, 1.78, 1.0, 'kick');
    return { type: 'match', context: it.context, config: { ...it.config, humans, seed: 7, options: { ...it.config.options, ...options } } };
  }
  const [a, b] = SIDES[kind];
  return { type: 'match', context: null, config: { home: { id: 'mp_a', name: '붉은 편', colors: COL('#D8342C', '#FFFFFF'), lineup: a, captain: a[1] }, away: { id: 'mp_b', name: '푸른 편', colors: COL('#2456C8', '#FFE14D'), lineup: b, captain: b[1] }, pitch: 'grass', halfSeconds: half, difficulty: ['normal', 'normal'], seed: 7, humans, mode: 'quick', options } };
}

export async function openPage(browser, base, o) {
  const page = await browser.newPage({ viewport: { width: 1000, height: 609 }, deviceScaleFactor: 1 }); page.errors = [];
  page.on('pageerror', (e) => page.errors.push(String(e.message || e))); page.on('console', (m) => { if (m.type() === 'error') page.errors.push(m.text().slice(0, 240)); });
  await page.goto(`${base}/?scene=uilab&quality=${o.quality}&seed=1&mute=1&hud=0`, { waitUntil: 'load' });
  await page.waitForFunction(() => window.__hk && (window.__hk.ready === true || document.documentElement.dataset.hk === 'ready'), null, { timeout: 90000 });
  await page.evaluate(pageProbe);
  return page;
}
export async function go(page, it) {
  await page.evaluate((x) => { window.__err = null; window.__hk.ctx.scenes.go('match', x).catch((e) => { window.__err = String((e && e.stack) || e); }); }, it);
  await page.waitForFunction(() => window.__err || (window.__hk.match && window.__hk.ctx.loop && window.__hk.chars && window.__hk.chars.actors.length === 10 && document.documentElement.dataset.hk === 'ready' && window.__hk.match.tick > 0), null, { timeout: 90000 });
  const err = await page.evaluate(() => window.__err); if (err) throw new Error(err);
  return page.evaluate(() => window.__MP.setup());
}

// ───────────────────────── 사진의 틱 · 카메라 ─────────────────────────

const AT = {
  pass: [-10, -6, -4, -2, -1, 0, 1, 3, 6, 12], turned: [-10, -6, -4, -2, -1, 0, 1, 3, 6, 12], long: [-10, -6, -4, -2, -1, 0, 1, 3, 6, 12], shot: [-14, -8, -5, -3, -1, 0, 1, 3, 7, 13],
  header: [-16, -10, -6, -3, -1, 0, 2, 5, 10, 18], volley: [-16, -10, -6, -3, -1, 0, 2, 5, 10, 18], trap: [-9, -5, -2, -1, 0, 1, 3, 6, 10, 16], duel: [-10, -6, -4, -2, 0, 2, 5, 9, 14, 22], special: [-46, -26, -14, -7, -3, 0, 3, 8, 16, 30], gk: [-12, -8, -4, -2, 0, 2, 6, 12, 20, 30],
};
const atOf = (R, sc) => (R.fam === 'gait' || sc.every ? Array.from({ length: 10 }, (_, i) => i * (sc.every || 3)) : R.fam === 'dribble' ? [-18, -14, -10, -6, -3, 0, 3, 6, 10, 14] : AT[R.fam] || AT.shot);

// ───────────────────────── 판정 ─────────────────────────

export function judge(R) {
  const L = LIMITS, F = [], H = R.hit, J = R.joints; if (!R.ok) return ['장면 안 됨'];
  if (H && R.want !== false && H.want) {
    if (H.wantGap > L.gap[1] || H.wantGap < L.gap[0]) F.push(`닿을 자리 ${H.wantAt || '-'} ${(H.wantGap * 100).toFixed(0)}cm`);
    if (H.wantGap - H.gap > L.nearSlack) F.push(`가장 가까운 곳은 ${H.near} ${(H.gap * 100).toFixed(0)}cm`);
    if (Math.abs(H.bestAt) > L.bestAt && H.best < H.wantGap - 0.03) F.push(`발이 공에 닿는 때 ${H.bestAt > 0 ? '+' : ''}${H.bestAt}틱`);
    if (H.seen > L.seen && H.kind !== 'trap') F.push(`보이는 틈 ${(H.seen * 100).toFixed(0)}cm (${H.freeze}틱 멈춤)`);
    if (H.hipAng !== undefined && H.plant && !/over/.test(R.name) && Math.abs(H.hipAng) > L.hipAng) F.push(`골반이 공과 ${H.hipAng}°`);
    if (H.swingAng !== undefined && H.swingAng !== null && Math.abs(H.swingAng) > L.swingAng && H.kind !== 'trap') F.push(`휘두르는 쪽이 공과 ${H.swingAng}°`);
    if (H.plant && !/over|scissor/.test(R.name)) { if (H.plant.side < L.plantSide[0] || H.plant.side > L.plantSide[1]) F.push(`디딤발 옆 ${H.plant.side}m`); if (H.plant.slip > L.plantSlip && !/scissor|volley|over/.test(R.name)) F.push(`디딤발 미끄럼 ${H.plant.slip}m`); if (H.plant.y > L.plantY[1] && !H.air) F.push(`디딤발이 뜸 ${H.plant.y}m`); }
    if (H.nudge > L.nudge) F.push(`그림을 끎 ${H.nudge}m`);
  }
  for (const [k, v] of Object.entries(J.over)) if (Math.abs(v.worst) > L.over) F.push(`${JN[k] || k}${v.s || ''} ${v.worst > 0 ? '+' : ''}${v.worst}° (${v.n}틱)`);
  for (const [k, v] of Object.entries(J.in)) if (v.d > L.inside) F.push(`${k} 속 ${(v.d * 100).toFixed(0)}cm (${v.n}틱)`);
  if (J.under < L.under) F.push(`발이 땅 밑 ${(J.under * 100).toFixed(0)}cm (${J.underAt}틱)`);
  if (J.sunkBone) F.push(`${J.sunkBone} 관절이 땅에 묻힘 ${(J.sunk * 100).toFixed(0)}cm (${J.sunkAt}틱)`);
  if (J.pop > L.pop) F.push(`튐 ${J.pop}°/틱² ${J.popBone} @${J.popAt}`);
  return F;
}
const JN = { knee: '무릎', elbow: '팔꿈치', hipFlex: '엉덩관절 앞뒤', hipAbd: '다리 벌림', ankle: '발목', wrist: '손목', spineTwist: '허리 비틀기', spineBend: '허리 굽힘', spineSide: '허리 옆', neckTwist: '목 돌림', neckBend: '목 굽힘', neckSide: '목 옆', kneeSide: '무릎 옆 꺾임', elbowBack: '팔꿈치 거꾸로' };

export function lineOf(R) {
  const H = R.hit, J = R.joints; if (!R.ok) return '장면이 되지 않음 ' + (R.why || '') + JSON.stringify(R.states).slice(0, 120); const s = [];
  if (H) {
    s.push(`${H.kind} 공높이 ${H.y} · 닿을 ${H.wantAt} ${(H.wantGap * 100).toFixed(0)}cm · 가까운 ${H.near} ${(H.gap * 100).toFixed(0)}cm · 제일 ${(H.best * 100).toFixed(0)}cm@${H.bestAt} · 보이는 틈 ${(H.seen * 100).toFixed(0)}cm(멈춤 ${H.freeze}틱)`);
    if (H.bodyAng !== undefined) s.push(`공과의 각 몸 ${H.bodyAng} 골반 ${H.hipAng} 가슴 ${H.chestAng} 발휘두름 ${H.swingAng}`);
    if (H.plant) s.push(`디딤 옆${H.plant.side} 앞뒤${H.plant.ahead} 미끄럼${H.plant.slip} · 무릎 ${H.kickKnee} 젖힘 ${H.windHip}/${H.windKnee}`); if (H.arch !== undefined && !H.plant) s.push(`뜀 ${H.py}m 젖힘 ${H.arch} 몸통 ${H.trunk} 목 ${H.neck}`);
    if (H.bend !== undefined && Math.abs(H.bend) > 2) s.push(`휨 ${H.bend}°`); s.push(`발 sim ${H.simFoot} 그림 ${H.drawFoot}`); if (H.nudge > 0.02) s.push(`끌기 ${H.nudge}`);
  }
  s.push(`준비 ${R.wind}틱 · 튐 ${J.pop}@${J.popAt} ${J.popBone}`); return s.join(' | ');
}

// ───────────────────────── 돌리기 ─────────────────────────

async function main() {
  const o = parse(process.argv.slice(2));
  if (o.stats) { const { spawnSync } = await import('node:child_process'); process.exit(spawnSync(process.execPath, [path.join(HERE, 'motion_probe_sim.mjs'), '--n', String(o.n), ...(o.json ? ['--json', o.json] : [])], { stdio: 'inherit' }).status || 0); }
  const { startServer } = await import('./serve.mjs'); const { chromium } = createRequire(import.meta.url)('playwright');
  const srv = await startServer({ port: 0, root: ROOT, quiet: true }), base = srv.url.replace(/\/$/, ''), browser = await chromium.launch({ args: ARGS });
  const all = []; let code = 0; const t0 = Date.now(), log = (...a) => { if (!o.quiet) console.log(...a); };
  fs.mkdirSync(o.out, { recursive: true });
  const saveStrip = async (page, R, sc, name, extra = {}) => {
    const H = R.hit, side = H && H.drawFoot === 'L' ? 1 : -1;
    const r = await page.evaluate((x) => window.__MP.strip(x), { at: o.at || atOf(R, sc), side, title: `${name} — ${R.desc} · ${R.who.replace(/^kr\w+\./, '일반 ')} ${Math.round(R.h * 100)}cm`, line: lineOf(R), tile: o.tile, full: o.full, plain: R.fam === 'gait' || R.fam === 'cele', ...VIEW[R.fam], ...extra });
    if (!r) return; const f = path.join(o.out, name + '.jpg'); fs.writeFileSync(f, Buffer.from(r.strip.split(',')[1], 'base64')); if (r.full) fs.writeFileSync(path.join(o.out, name + '_full.jpg'), Buffer.from(r.full.split(',')[1], 'base64')); R.file = f;
  };
  const note = (R, name) => { R.id = name; R.fail = judge(R); all.push(R); log(`${R.fail.length ? 'FAIL' : ' ok '} ${name.padEnd(34)} ${lineOf(R)}${R.fail.length ? '\n        ↳ ' + R.fail.join(' · ') : ''}`); if (R.touches) log('        터치 ' + R.touches.map((t) => `${t.near} ${(t.foot * 100).toFixed(0)}cm(제일 ${(t.best * 100).toFixed(0)}@${t.late})`).join(' · ')); };
  try {
    if (o.real) await realRun(o, browser, base, saveStrip, note, log);
    else {
      const page0 = await openPage(browser, base, o), list = await page0.evaluate(() => window.__MP.list()); await page0.close();
      const fams = [...new Set(list.map((s) => s.fam))];
      if (o.list) { for (const f of [...fams, 'gk', 'special', 'cele']) console.log(f.padEnd(9), f === 'special' ? Object.keys(LAUNCHES).map((k) => 'sp_' + k).join(' ') : f === 'cele' ? Object.keys(CELES).join(' ') : [...list.filter((s) => s.fam === f).map((s) => s.name), ...Object.keys(REAL).filter((k) => REAL[k].fam === f)].join(' ')); return; }
      const only = o.only || ['all'], hit = (s) => only.includes('all') || only.includes(s.fam) || only.includes(s.name);
      const bodies = o.bodies || o.rigs.flatMap((r) => RIG[r] || []), scenes = list.filter(hit);
      for (const kind of ['G', 'H']) {
        const B = bodies.filter((b) => BODIES[b] && BODIES[b].page === kind); if (!B.length || !scenes.length) continue;
        const page = await openPage(browser, base, o), info = await go(page, await intentOf(kind)); if (process.env.MP_DEBUG) log(JSON.stringify(info));
        for (const s of scenes) for (const foot of o.foot) for (const b of B) {
          if (s.fam === 'gait' && foot === 'L' && !/cut/.test(s.name)) continue;
          const name = `${s.name}${foot === 'L' ? '_m' : ''}__${b}${o.tag}`;
          let R; try { R = await page.evaluate(([n, id, m]) => { window.__MP.mir = m; return window.__MP.film(n, id); }, [s.name, BODIES[b].id, foot === 'L' ? -1 : 1]); } catch (e) { log('ERR ' + name + ' ' + String(e.message).split('\n')[0]); continue; }
          if (R.ok && (o.strips === 'all' || (o.strips === 'first' && b === B[0]))) await saveStrip(page, R, s, name);
          note(R, name);
        }
        if (page.errors.length) log('화면 오류: ' + page.errors.slice(0, 5).join(' / ')); await page.close();
      }
      await specialRun(o, only, browser, base, saveStrip, note, log); await celeRun(o, only, browser, base, saveStrip, note, log);
      for (const [k, g] of Object.entries(REAL)) if (hit({ fam: g.fam, name: k })) for (const rig of o.rigs) await realRun({ ...o, real: g.q + ',odd=' + (rig === 'hero' ? 1 : 0), take: 1, n: 90, name: k + '__' + rig, fam: g.fam, want: g.want, ev: g.ev || (g.fam === 'gk' ? 'save' : 'kick'), desc: g.desc }, browser, base, saveStrip, note, log);
    }
  } finally { await browser.close(); await srv.close(); }
  if (o.json) fs.writeFileSync(o.json, JSON.stringify({ limits: LIMITS, list: all }, null, 1));
  const bad = all.filter((R) => R.fail.length); log(`\n${all.length}가지 가운데 ${bad.length}가지가 문턱을 넘음 · ${((Date.now() - t0) / 1000).toFixed(0)}초 · ${o.out}`);
  if (o.gate && bad.length) code = 1; process.exitCode = code;
}

const VIEW = { header: { look: 1.2, h: 1.6, d: 5 }, volley: { look: 1.1, h: 1.5, d: 5 }, duel: { d: 5, lead: 0.4 }, special: { d: 6, h: 1.8, fov: 38, zoom: 0.5 }, cele: { az: 25, d: 4.6, lead: 0, h: 1.5, zoom: 0.31, whole: true }, gait: { d: 4.4, lead: 0.1 }, gk: { az: 20, d: 5.4, lead: 0, h: 1.5 } };

/** 각본으로는 잘 안 되는 것 — 로봇끼리의 진짜 경기에서 찾는다 (경기의 씨가 같으니 늘 같은 순간). n = 뒤져 볼 경기 수 */
const HANDS = ['handL', 'handR'];
export const REAL = {
  header_run: { fam: 'header', q: 'kind=aerial,sub=header,minspd=3', want: ['forehead'], desc: '달려들며 헤딩' }, header_dive: { fam: 'header', q: 'kind=aerial,sub=diving', want: ['forehead'], desc: '몸을 날리는 헤딩' }, header_give: { fam: 'header', q: 'kind=aerial,sub=headerPass', want: ['forehead'], desc: '헤딩 패스' },
  scissor: { fam: 'volley', q: 'kind=aerial,sub=scissor', want: ['instep'], desc: '가위차기' }, volley_real: { fam: 'volley', q: 'kind=aerial,sub=volley', want: ['instep'], desc: '발리' }, overhead_real: { fam: 'overhead', q: 'kind=aerial,sub=overhead', want: ['instep'], desc: '오버헤드' },
  trap_run: { fam: 'trap', q: 'kind=trap,sub=foot,minspd=3', ev: 'trap', want: ['inside', 'instep', 'outside', 'sole'], desc: '달리며 받기' }, trap_chest_real: { fam: 'trap', q: 'kind=trap,sub=chest', ev: 'trap', want: ['chest'], desc: '가슴 받기' },
  pass_side: { fam: 'turned', q: 'kind=kick,sub=ground,band=2', want: ['inside', 'outside', 'instep'], desc: '60~90° 옆으로 주는 패스' }, pass_back: { fam: 'turned', q: 'kind=kick,sub=ground,band=3', want: ['inside', 'outside', 'instep', 'heel'], desc: '90~135° 뒤로 주는 패스' }, pass_behind: { fam: 'turned', q: 'kind=kick,sub=ground,band=4', want: ['inside', 'outside', 'heel', 'sole'], desc: '135~180° 등 뒤로 주는 패스' },
  dive_low_L: { fam: 'gk', q: 'kind=gkDive,sub=L,h=low', want: HANDS, ev: 'save', desc: '왼쪽으로 낮게 몸 날리기' }, dive_low_R: { fam: 'gk', q: 'kind=gkDive,sub=R,h=low', want: HANDS, ev: 'save', desc: '오른쪽으로 낮게 몸 날리기' },
  dive_high_L: { fam: 'gk', q: 'kind=gkDive,sub=L,h=!low', want: HANDS, ev: 'save', desc: '왼쪽으로 높게 몸 날리기' }, dive_high_R: { fam: 'gk', q: 'kind=gkDive,sub=R,h=!low', want: HANDS, ev: 'save', desc: '오른쪽으로 높게 몸 날리기' },
  strafe: { fam: 'gait', q: 'kind=loco,sub=side,gk=false', want: [], ev: 'real', every: 4, desc: '옆걸음' }, backpedal: { fam: 'gait', q: 'kind=loco,sub=back,gk=false', want: [], ev: 'real', every: 4, desc: '뒷걸음' }, gk_side: { fam: 'gk', q: 'kind=loco,sub=side,gk=true', want: [], ev: 'real', every: 4, desc: '골키퍼의 옆걸음' },
  gk_catch: { fam: 'gk', q: 'kind=save,sub=catch', want: ['handL', 'handR', 'chest', 'belly'], ev: 'save', desc: '잡기' }, gk_parry: { fam: 'gk', q: 'kind=save,sub=parry', want: HANDS, ev: 'save', desc: '쳐내기' },
  gk_throw: { fam: 'gk', q: 'kind=kick,sub=gkThrow', want: HANDS, ev: 'kick', desc: '던지기' }, gk_punt: { fam: 'gk', q: 'kind=kick,sub=gkPunt', want: ['instep'], ev: 'kick', desc: '차 내기' },
};

async function specialRun(o, only, browser, base, saveStrip, note, log) {
  const names = Object.keys(LAUNCHES).filter((n) => LAUNCHES[n][2] && (only.includes('all') || only.includes('special') || only.includes('sp_' + n)));
  for (const kind of ['S1', 'S2']) {
    const L = names.filter((n) => LAUNCHES[n][0] === kind); if (!L.length) continue;
    for (const n of L) {
      const page = await openPage(browser, base, o); { const it = await intentOf(kind); it.config.humans = []; await go(page, it); }      // 필살은 하나마다 새 쪽 (앞의 것이 골이 되거나 잠긴다)
      const [, T, id] = LAUNCHES[n]; let R;
      try { R = await page.evaluate(([name, sid, who]) => { const M = window.__MP; M.mir = 1; M.special(sid, name, '필살 ' + name + ' (' + sid + ')'); return M.film(name, who, { ticks: 420 }); }, ['sp_' + n, id, T]); } catch (e) { log('ERR ' + n + ' ' + String(e.message).split('\n')[0]); await page.close(); continue; }
      if (R.ok && o.strips !== 'none') await saveStrip(page, R, {}, 'sp_' + n); note(R, 'sp_' + n); await page.close();
    }
  }
  const S = Object.keys(SKILLS).filter((n) => only.includes('all') || only.includes('skill') || only.includes(n));
  for (const kind of ['S1', 'S2']) {
    const L = S.filter((n) => SKILLS[n][0] === kind); if (!L.length) continue;
    for (const n of L) {
      const page = await openPage(browser, base, o); { const it = await intentOf(kind); it.config.humans = []; await go(page, it); }
      const [, T, id] = SKILLS[n]; let R;
      try { R = await page.evaluate(([name, sid, who]) => { const M = window.__MP; M.mir = 1; M.skill(sid, name, '필살 ' + sid); return M.film(name, who, { ticks: 420 }); }, [n, id, T]); } catch (e) { log('ERR ' + n + ' ' + String(e.message).split('\n')[0]); await page.close(); continue; }
      if (R.ok && o.strips !== 'none') await saveStrip(page, R, {}, n, { at: [-20, -12, -6, -2, 0, 4, 9, 15, 22, 32] }); note(R, n); await page.close();
    }
  }
}

/** 안기는 홀수째 골, 손 마주치기는 짝수째 골에만 나온다: hug_a,five_a,hug_b · hug_h,five_h 를 이 차례로 함께 찍는다 (must = 그 클립이 안 나오면 실패). */
/** 세리머니: 상점의 것(id) · 일반 선수의 버릇 열하나(pool) · 영웅의 것(hero = 그 경기의 자리) · 곁의 동료(by = 넣는 사람) · 아쉬워하기(sad) · 끝난 뒤(end) */
export const CELES = {
  ...Object.fromEntries(['ce_fist', 'ce_hop', 'ce_clap', 'ce_punch', 'ce_tea', 'ce_photo', 'ce_baby', 'ce_point', 'ce_stroll', 'ce_ring', 'ce_phone', 'ce_slide', 'ce_fold', 'ce_wide', 'ce_flip', 'ce_spin', 'ce_zen'].map((id) => [id, { id, desc: '상점의 세리머니 ' + id }])),
  ...Object.fromEntries(['주먹 당기기', '귀에 손', '하늘 가리키기', '가슴 치기', '으쓱하기', '뛰어오르며 주먹', '제자리 도약', '두 팔 벌리기', '손 짚고 앞돌기', '비행기', '춤'].map((d, i) => ['pool_' + i, { pool: i, desc: '일반 선수의 축하 — ' + d }])),
  cele_before: { pool: 0, at: 4, desc: '골이 된 바로 뒤 (화면이 넘어가기 전)' },
  hero_yi_sunsin: { hero: 1, desc: '영웅의 축하' }, hero_heracles: { hero: 2, desc: '영웅의 축하' }, hero_jeanne_darc: { hero: 3, desc: '영웅의 축하' }, hero_achilles: { hero: 4, desc: '영웅의 축하' }, hero_minamoto: { hero: 4, who: 'minamoto_yoshitsune', desc: '영웅의 축하 (공중제비)' }, hero_king_arthur: { hero: 2, who: 'king_arthur', desc: '영웅의 축하 (칼)' }, hero_napoleon: { hero: 1, who: 'napoleon', desc: '영웅의 축하 (경례)' },
  mate_a: { T: 1, by: 4, at: 30, every: 14, desc: '넣은 선수에게 달려가는 동료' }, mate_b: { T: 2, by: 4, at: 100, every: 14, desc: '골 뒤의 동료 (포옹)' }, mate_c: { T: 3, by: 4, at: 100, every: 14, desc: '골 뒤의 동료' },
  hug_a: { T: 2, by: 4, must: 'joy_hug', id: 'ce_photo', at: 146, every: 8, view: { show: true, az: 90, d: 3.6, look: 1.1 }, desc: '안는 두 동료를 옆에서 (홀수째 골)' }, five_a: { T: 2, by: 4, must: 'joy_five', id: 'ce_photo', at: 146, every: 5, view: { show: true, az: 90, d: 3.6, look: 1.1 }, desc: '손바닥을 마주치는 두 동료 (짝수째 골)' },
  hug_b: { T: 1, by: 4, must: 'joy_hug', id: 'ce_photo', at: 146, every: 8, view: { show: true, az: 0, d: 3.6, look: 1.1 }, desc: '안는 두 동료를 앞에서' },
  hug_h: { hero: 2, by: 1, mate: 3, must: 'joy_hug', id: 'ce_photo', at: 146, every: 8, view: { show: true, az: 90, d: 3.8, look: 1.1 }, desc: '안는 두 영웅' }, five_h: { hero: 3, by: 1, mate: 2, must: 'joy_five', id: 'ce_photo', at: 146, every: 5, view: { show: true, az: 90, d: 3.8, look: 1.1 }, desc: '손바닥을 마주치는 두 영웅 (짝수째 골)' },
  ...Object.fromEntries(['joy_sad_hips', 'joy_sad_head', 'joy_sad_bend', 'joy_sad_arm', 'joy_sad_down'].map((c) => [c, { sad: c, T: 7, by: 4, at: 20, every: 14, desc: '골을 내준 선수 — ' + c }])), sad_gk: { T: 5, by: 4, at: 20, every: 14, desc: '골을 내준 골키퍼' },
  end_win: { T: 2, end: 'win', at: 20, every: 14, desc: '이긴 편' }, end_lose: { T: 2, end: 'lose', at: 20, every: 9, desc: '진 편' },
};
async function celeRun(o, only, browser, base, saveStrip, note, log) {
  const names = Object.keys(CELES).filter((n) => only.includes('all') || only.includes('cele') || only.includes(n));
  // --bodies 를 주면 넣은 선수의 축하(상점 · 버릇)를 그 몸마다 찍는다
  const jobs = names.flatMap((n) => { const c = CELES[n]; return o.bodies && !c.hero && (c.sad || (!c.by && !c.end && !c.at)) ? o.bodies.filter((b) => BODIES[b]).map((b) => [n, BODIES[b].page, BODIES[b].id, '__' + b]) : [[n, c.hero ? 'H' : 'G', c.hero || c.T || 4, '']]; });
  for (const kind of ['G', 'H']) {
    const N = jobs.filter((j) => j[1] === kind); if (!N.length) continue;
    let page = await openPage(browser, base, o); await go(page, await intentOf(kind, 600));
    let used = false; // 끝난 뒤의 장면은 점수가 남아 있지 않은 새 경기에서
    const fresh = async () => { await page.close(); page = await openPage(browser, base, o); await go(page, await intentOf(kind, 600)); };
    for (const [n, , T, tail] of N) {
      const c = CELES[n]; let R; if (c.end && used) await fresh(); used = true;
      try {
        R = await page.evaluate(async ([name, c, T]) => {
          const M = window.__MP, P = await import('/src/gfx/chars/party.js'); M.mir = 1; let who = c.who;
          for (let i = 0; i < 400 && !who && (c.pool !== undefined || c.sad); i++) { const w = 'p' + i; if (c.sad ? P.sadOf(w, 0) === c.sad : P.pickOf(w, 11) === c.pool) who = w; }
          const sadWho = c.sad ? (k) => { for (let i = 0; ; i++) if (P.sadOf('p' + i, k) === c.sad) return 'p' + i; } : null;
          if (c.sad && T < 5) c = { ...c, by: 7 }; const own = c.pool !== undefined || (c.hero && !c.by), must = c.must || c.sad || (own && !(c.at < 26) ? P.partyOf(who || name.slice(5)).clip.replace(/_l$/, '') : c.id && !c.by ? 'joy_' + (c.id === 'ce_hop' ? 'hopin' : c.id.slice(3)) : undefined);
          M.cele(name, { ...c, who, sadWho, must, bare: own }); return M.film(name, T);
        }, [n, c, T]);
      } catch (e) { log('ERR ' + n + ' ' + String(e.message).split('\n')[0]); continue; }
      const name = (/^(ce|cele)_/.test(n) ? '' : 'cele_') + n + tail + (o.tag || '');
      if (R.ok && o.strips !== 'none') await saveStrip(page, R, { every: c.every || 12 }, name, c.view); note(R, name);
      if (c.end) { await fresh(); used = false; }
    }
    await page.close();
  }
}

/** 진짜 경기에서 조건에 맞는 순간을 찾아 찍는다 */
let CACHE = null;
async function realRun(o, browser, base, saveStrip, note, log) {
  const Q = Object.fromEntries(o.real.split(',').map((s) => { const [k, v] = s.split('='); return [k, v]; }));
  if (!CACHE || CACHE.n < o.n) {
    const h = createHash('sha1'); for (const f of fs.readdirSync(path.join(ROOT, 'src/sim')).sort()) if (f.endsWith('.js')) h.update(fs.readFileSync(path.join(ROOT, 'src/sim', f)));
    const file = path.join(ROOT, '.work', `motion_probe_${h.digest('hex').slice(0, 8)}_${browser.version().split('.')[0]}_${o.n}_b.json`);
    if (fs.existsSync(file)) CACHE = { n: o.n, L: JSON.parse(fs.readFileSync(file, 'utf8')) };
    else { const pg = await openPage(browser, base, o); CACHE = { n: o.n, L: await statsIn(pg, o.n) }; await pg.close(); fs.mkdirSync(path.dirname(file), { recursive: true }); fs.writeFileSync(file, JSON.stringify(CACHE.L)); }
  }
  const ok = (x) => Object.entries(Q).every(([k, v]) => (k === 'band' ? bandOf(x.ang ?? 0) === Number(v) : k === 'odd' ? x.m % 2 === Number(v) : k === 'minv' ? (x.speed || 0) >= Number(v) : k === 'minspd' ? (x.spd0 ?? x.spd ?? 0) >= Number(v) : k === 'foot' ? x.foot === v : v.startsWith('!') ? String(x[k]) !== v.slice(1) : String(x[k]) === v));
  const L = CACHE.L.filter((x) => ok(x) && x.tick > 200), pick = []; if (o.take === 1) L.sort((a, b) => a.tick - b.tick || a.m - b.m); const stepN = Math.max(1, Math.floor(L.length / o.take)); for (let i = 0; i < L.length && pick.length < o.take; i += stepN) pick.push(L[i]);
  log(`— ${o.real}: ${L.length}번 (${CACHE.n}경기) 가운데 ${pick.length}번을 찍는다`);
  for (const x of pick) {
    const page = await openPage(browser, base, o); await go(page, await matchIntent(x.m));
    const D = { fam: o.fam || (x.kind === 'aerial' ? (/header|diving/.test(x.sub) ? 'header' : 'volley') : x.kind === 'trap' ? 'trap' : x.sub === 'shot' ? 'shot' : 'pass'), ev: o.ev || (x.kind === 'aerial' ? 'kick' : x.kind), want: o.want || (x.kind === 'aerial' ? (/header|diving/.test(x.sub) ? ['forehead'] : ['instep']) : x.sub === 'shot' ? ['instep', 'inside'] : x.kind === 'trap' ? (x.sub === 'chest' ? ['chest'] : ['inside', 'instep', 'sole']) : ['inside', 'instep']) };
    const name = o.name && o.take === 1 ? o.name + (o.tag || '') : (o.name || 'real_' + (x.sub || x.kind) + (Q.band !== undefined ? '_b' + Q.band : '')) + `_m${x.m}t${x.tick}` + (o.tag || '');
    let R; try { R = await page.evaluate(([e, p]) => window.__MP.filmReal(e, p), [x, { ...D, name, desc: `${o.desc || x.kind + ' ' + (x.sub || '')} (진짜 경기 ${x.m}, 틱 ${x.tick}${x.ang !== undefined ? ', 몸과 공 ' + x.ang + '°' : ''})`, before: 45, after: 40 }]); } catch (e) { log('ERR ' + name + ' ' + String(e.message).split('\n')[0]); await page.close(); continue; }
    if (R.error) { log(name + ' ' + R.error); await page.close(); continue; }
    if (R.ok && o.strips !== 'none') await saveStrip(page, R, {}, name); note(R, name); await page.close();
  }
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) main().catch((e) => { console.error(e); process.exit(2); });
