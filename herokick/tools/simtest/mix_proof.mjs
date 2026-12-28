#!/usr/bin/env node
// tools/simtest/mix_proof.mjs — 섞은 세기 options.aiMix 와 색깔의 세기 options.stylePow 의 증명 (docs/TOP_SPEC.md 6.1 · 6.2, 18.1 의 0-6). 주인: 합치는 사람.
//   node tools/simtest/mix_proof.mjs      칸이 없을 때의 경기가 앞 판과 같은가는 tools/career/ability_same.mjs --base <앞 판의 나무> 가 본다
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { careerConfig } from '../career/ability_same.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const load = (p) => import(pathToFileURL(path.join(ROOT, 'src', p)).href);
const D = await load('data/index.js'); await D.loadData();
const { createMatch, step } = await load('sim/index.js'), { worldHash } = await load('sim/debug.js');
const A = D.BALANCE.ai, N = A.difficulty.normal, H = A.difficulty.hard;
let pass = 0, fail = 0;
const ok = (what, x, more = '') => { if (x) pass += 1; else { fail += 1; console.log(`FAIL ${what} ${more}`); } };
const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);
const base = { ...(await careerConfig(ROOT, 1, 0, 20)), difficulty: ['normal', 'normal'] };
const make = (options, more = {}) => createMatch({ ...base, ...more, options: { ...base.options, foeStyle: undefined, ...options } });
const play = (m) => { let h = 0; while (m.phase !== 'ended') { step(m, []); if (m.tick % 30 === 0) h = `${h}`.length + worldHash(m) + h; if (h.length > 4000) h = worldHash(m) + h.slice(0, 64); } return worldHash(m) + m.score.join(':') + m.tick + h.slice(0, 64); };

// ── 칸 ───────────────────────────────────────────────────────────────────────
for (const [name, bad] of [['모두 0', [0, 0, 0]], ['길이 2', [0.1, 0.1]], ['1 보다 큼', [0, 1.05, 0]], ['0 보다 작음', [-0.05, 0, 0]], ['눈금 밖', [0, 0.12, 0]], ['글자', ['0.1', 0, 0]], ['배열이 아님', 0.15], ['NaN', [NaN, 0.1, 0.1]]]) {
  const m = make({ aiMix: bad });
  ok(`aiMix ${name}: 칸이 없다`, !('aiMix' in m.cfg.options) && !('lateRow' in m.core) && !('mateRow' in m.core) && same(m.core.diffRow, [N, N]));
}
ok('aiMix 의 눈금을 고른다', same(make({ aiMix: [0.15, 0.30000000000000004, 0.6] }).cfg.options.aiMix, [0.15, 0.3, 0.6]));
for (const [w, style, there] of [[1, 'press', false], [0, 'press', false], [2.5, 'press', false], ['1.25', 'press', false], [1.25, undefined, false], [1.25, 'press', true]]) ok(`stylePow ${w} ${style}`, 'stylePow' in make({ stylePow: w, foeStyle: style }).cfg.options === there);

// ── 줄 ───────────────────────────────────────────────────────────────────────
/** 줄을 손으로 섞은 값: 잎마다 (칸의 이름, 보통, 어려움) */
const leaves = (n, h, at = '') => Object.keys(n).flatMap((k) => (typeof n[k] === 'object' ? leaves(n[k], h[k], `${at}${k}.`) : [[at + k, n[k], h[k]]]));
const get = (row, name) => name.split('.').reduce((o, k) => o[k], row);
const L = leaves(N, H).filter(([k]) => k !== 'name'), differ = L.filter(([, a, b]) => a !== b).map(([k]) => k);
console.log(`보통과 어려움이 다른 칸 ${differ.length}: ${differ.join(' ')}`);
{
  const full = make({ aiMix: [1, 1, 1] }), rows = [full.core.diffRow[0], full.core.diffRow[1], full.core.lateRow[0], full.core.lateRow[1], full.core.mateRow];
  rows.forEach((r, i) => ok(`[1, 1, 1] 의 줄 ${i}`, L.every(([k, a, b]) => get(r, k) === (A.mix.keep.includes(k) ? a : b))));
  const m = make({ aiMix: [0.15, 0.3, 0.6] });
  const want = (s) => (r) => L.every(([k, a, b]) => { const w = A.mix.keep.includes(k) || a === b ? a : A.mix.whole.includes(k.split('.').pop()) ? Math.round(a + (b - a) * s) : a + (b - a) * s; return get(r, k) === w || (w === 0 && get(r, k) === 0); });
  ok('첫째 몫은 우리 팀', want(0.15)(m.core.diffRow[0]) && want(0.15)(m.core.lateRow[0]) && want(0.15)(m.core.mateRow));
  ok('둘째 몫은 상대의 전반, 셋째는 후반', want(0.3)(m.core.diffRow[1]) && want(0.6)(m.core.lateRow[1]));
  ok('0.3 의 몇 칸', m.core.diffRow[1].reactionTicks === 13 && m.core.diffRow[1].passReact === 18 && m.core.diffRow[1].tackle.chargeReact === 24 && Math.abs(m.core.diffRow[1].tackleChance - 0.51) < 1e-9 && m.core.diffRow[1].pressers === 1 && m.core.diffRow[1].comboMax === 2 && m.core.diffRow[1].markDist === 1.5);
  ok('-0 이 없다', !m.core.diffRow.concat(m.core.lateRow).some((r) => L.some(([k]) => Object.is(get(r, k), -0))));
  ok('데이터의 줄은 그대로다', N.reactionTicks === 15 && H.reactionTicks === 9);
  const away = make({ aiMix: [0.15, 0.3, 0.6] }, { humans: [{ team: 1, device: 'kb' }] });
  ok('사람이 1번 팀이면 상대는 0번 팀', want(0.3)(away.core.diffRow[0]) && want(0.15)(away.core.diffRow[1]));
  ok('두 사람의 경기는 섞지 않는다', !('lateRow' in make({ aiMix: [0.15, 0.3, 0.6] }, { humans: [{ team: 0, device: 'kb' }, { team: 1, device: 'kb' }] }).core));
  const easy = make({ aiMix: [0.15, 0.3, 0.3] }, { difficulty: ['easy', 'easy'] });
  ok("'쉬움' 의 상대는 섞지 않고 우리 동료는 섞는다", same(easy.core.diffRow, [A.difficulty.easy, A.difficulty.easy]) && want(0.15)(easy.core.mateRow));
  ok('사람이 없는 경기의 동료는 0번 팀의 줄로 섞인다', (() => { const x = make({ aiMix: [0.15, 0.3, 0.3] }, { humans: [] }); return x.core.mateRow === null && want(0.15)(x.core.diffRow[0]) && want(0.3)(x.core.diffRow[1]); })());
}
// ── 색깔 ─────────────────────────────────────────────────────────────────────
for (const id of Object.keys(A.style)) {
  const one = make({ foeStyle: id }).core.diffRow[1], pow = make({ foeStyle: id, stylePow: 1.25 }).core.diffRow[1], C = A.styleCap;
  const bad = leaves(N, one).filter(([k]) => k !== 'name').filter(([k, a, b]) => {
    const top = k.split('.')[0], raw = a + (b - a) * 1.25;
    if (a === b) return get(pow, k) !== a;
    if (C[top] && (b === C[top][0] || b === C[top][1])) return get(pow, k) !== b && k !== 'pressers';                     // 이미 상한에 닿은 칸
    const w = A.mix.whole.includes(k) ? Math.round(raw) : raw;
    return Math.abs(get(pow, k) - (C[top] ? Math.max(C[top][0], Math.min(C[top][1], w)) : w)) > 1e-9;
  });
  ok(`색깔 ${id} 의 1.25배`, !bad.length, JSON.stringify(bad)); ok(`색깔 ${id} 의 버릇은 그대로`, same(one.play, pow.play)); ok(`색깔 ${id}: 우리 팀은 그대로`, same(make({ foeStyle: id, stylePow: 1.25 }).core.diffRow[0], N));
  ok(`색깔 ${id}: 정수인 칸`, Number.isInteger(pow.comboMax) && Number.isInteger(pow.pressers) && Number.isInteger(pow.decisionTicks) && Number.isInteger(pow.passReact));
}
{
  const m = make({ aiMix: [0, 0.4, 0.4], foeStyle: 'trick' }).core.diffRow[1];
  ok('섞기 → 색깔 → 상한', Math.abs(m.dodgeChance - Math.min(0.95, (0.2 + 0.25 * 0.4) * 2)) < 1e-9 && Math.abs(m.passError - (0.75 - 0.05 * 0.4) * 1.2) < 1e-9);
}
// ── 경기 ─────────────────────────────────────────────────────────────────────
{
  const h = play(make({})), zero = play(make({ aiMix: [0, 0, 0], stylePow: 1 })), half = play(make({ aiMix: [0, 0, 1] })), first = play(make({ aiMix: [0, 1, 0] })), mate = play(make({ aiMix: [1, 0, 0] }));
  ok('[0, 0, 0] 과 stylePow 1 의 경기는 칸이 없는 경기와 같다', h === zero); ok('몫이 있으면 경기가 다르다 (전반만 · 후반만 · 동료만)', new Set([h, half, first, mate]).size === 4);
  const s = { foeStyle: 'press' }; ok('색깔의 세기가 경기에 닿는다', play(make(s)) !== play(make({ ...s, stylePow: 1.25 })) && play(make(s)) === play(make({ ...s, stylePow: 1 })));
  const m = make({ aiMix: [0, 0, 1] }), early = make({}); let eq = true, at = 0;
  while (m.period === 1) { step(m, []); step(early, []); if (m.period === 1 && worldHash(m) !== worldHash(early)) eq = false; at += 1; }
  ok('후반의 몫은 전반을 바꾸지 않는다', eq); ok('하프 타임에 줄을 바꿔 끼운다', m.core.diffRow === m.core.lateRow && m.core.diffRow[1].reactionTicks === H.reactionTicks, `${at}`);
  const copy = JSON.parse(JSON.stringify(m)); let cut = null; try { for (let i = 0; i < 300; i++) { step(m, []); step(copy, []); } cut = worldHash(m) === worldHash(copy); } catch (e) { cut = String(e); }
  ok('글자로 옮긴 경기도 이어진다', cut === true, String(cut));
}
console.log(`mix_proof: PASS ${pass}  FAIL ${fail}`);
process.exitCode = fail ? 1 : 0;
