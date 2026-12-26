#!/usr/bin/env node
// tools/simtest/pace_proof.mjs — 박자와 보여 줄 시간의 증명 (src/core/loop.js, ARCHITECTURE 11.1절). 담당 core.
//   node tools/simtest/pace_proof.mjs [--against <다른 loop.js>] [--plot]
// 화면(V ms 마다 새로 그려진다)과 그림 한 장에 드는 ms 를 흉내 낸 기계 위에서 진짜 createLoop 를 돌리고, '화면에 나타난 때' 마다 움직이는 물체의 자리를 적는다.
//   어긋난 그림 = 나타난 사이가 가장 흔한 사이와 다른 그림의 몫 (16 · 33 · 16 · 33 이면 50 %).
//   고르지 않음 = 잇달아 나타난 그림 사이의 빠르기가 진짜 빠르기에서 벗어난 정도 (0 이면 자로 그은 듯하다). 화면에 나온 시간의 몫으로 무게를 준다.
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const args = process.argv.slice(2), opt = (k, d) => { const i = args.indexOf(k); return i < 0 ? d : args[i + 1]; };
const NEW = path.join(HERE, '../../src/core/loop.js'), OLD = opt('--against', '');
let clock = 0, queue = [], ids = 0;
globalThis.performance = { now: () => clock };
globalThis.requestAnimationFrame = (fn) => { queue.push([++ids, fn]); return ids; };
let posts = [];
globalThis.MessageChannel = class { constructor() { const a = this.port1 = { onmessage: null, close() {} }; this.port2 = { postMessage() { posts.push(a); }, close() {} }; } };      // 이번 갱신 바로 뒤에 불리는 일
globalThis.cancelAnimationFrame = (id) => { queue = queue.filter((q) => q[0] !== id); };

/** 기계 하나를 sec 초 돌린다. work(k, ticks, now) = 그림 k 에 드는 ms (주 스레드), chip(k) = 그림 칩에 드는 ms */
export async function machine(file, { V = 1000 / 60, sec = 30, work = () => 8, chip = () => 3, touch = true, quiet = () => true, noise = 0, calm = () => false, each = null, blind = false }) {
  const { createLoop } = await import(pathToFileURL(file).href + '?n=' + Math.random());
  clock = 1000; queue = []; posts = [];
  let ticks = 0, k = 0, chipFree = 0, r = 12345;
  const rnd = () => (r = (r * 48271) % 2147483647) / 2147483647 - 0.5, out = [];
  let made = null;
  const loop = createLoop({
    pace: touch, screen: blind ? 0 : V,
    tick() { ticks += 1; clock += 0; if (loop.setQuiet) loop.setQuiet(quiet(clock)); loop.setCalm(calm(clock)); },
    frame(f) { clock += work(k, f.steps, clock); made = { pos: ticks - 1 + f.alpha, steps: f.steps, dt: f.dt, start: f.now }; k += 1; },
  });
  loop.start();
  const t0 = clock, end = t0 + sec * 1000;
  let vs = Math.ceil(clock / V);
  // 브라우저: 화면 신호마다 갱신 하나(rAF → 넘기기). 주 스레드가 바쁘면 신호는 기다렸다가 곧바로 불린다 (시각은 신호의 것). 앞의 갱신이 넘어가야 다음 신호를 받는다.
  // 갱신 밖에서 그린 그림은 다음 갱신이 넘긴다. 넘어간 그림은 칩이 다 그린 뒤의 첫 신호에 나타난다. 칩이 두 장 넘게 밀리면 다음 신호를 미룬다
  let ready = null;
  while (clock < end) {
    while (vs * V < chipFree - V) vs += 1;
    const stamp = vs * V;
    clock = Math.max(clock, stamp);
    const q = queue; queue = []; made = null;
    for (const [, fn] of q) fn(stamp + rnd() * noise);
    clock += 0.3;                                       // 갱신의 나머지 일
    if (made) ready = made;
    if (ready) {
      chipFree = Math.max(chipFree, clock) + chip(k);
      out.push({ ...ready, shown: Math.ceil((chipFree + 0.01) / V) * V - t0 });
      ready = null;
      if (each) each(loop, out[out.length - 1]);
    }
    vs = Math.max(vs + 1, Math.ceil((clock - 0.01) / V));
    made = null;
    const p = posts; posts = [];
    for (const x of p) if (x.onmessage) x.onmessage({});
    if (made) ready = made;
  }
  loop.dispose();
  return { pics: out, loop, sec };
}

/** 나타난 그림들 → 고르지 않음 · 초에 몇 장 · 가장 크게 뛴 것 · 게임의 빠르기 */
export function judge(pics, from = 9000) {
  const p = pics.filter((x) => x.shown >= from);
  let err = 0, span = 0, worst = 0, most = 0;
  for (let i = 1; i < p.length; i++) {
    const dt = p[i].shown - p[i - 1].shown, dp = (p[i].pos - p[i - 1].pos) * 1000 / 60;
    if (!(dt > 0)) { err += Math.abs(dp) * 1; continue; }
    err += Math.abs(dp - dt); span += dt; worst = Math.max(worst, Math.abs(dp - dt)); most = Math.max(most, p[i].steps);
  }
  const L = p.length - 1, gaps = p.slice(1).map((x, i) => Math.round(x.shown - p[i].shown)), tally = {};
  for (const g of gaps) tally[g] = (tally[g] || 0) + 1;
  const odd = 100 * (1 - Math.max(...Object.values(tally)) / gaps.length);
  return { uneven: 100 * err / span, fps: 1000 * L / span, worst, steps: most, speed: (p[L].pos - p[0].pos) * 1000 / 60 / (p[L].shown - p[0].shown), gaps, odd };
}

const H60 = 1000 / 60, H120 = 1000 / 120;
let rs = 4242; const R = () => (rs = (rs * 48271) % 2147483647) / 2147483647;
export const CASES = {
  '60 Hz, 9 ms: 넉넉하다': { V: H60, work: () => 9 },
  '120 Hz, 9 ms: 넉넉하다': { V: H120, work: () => 9 },
  '60 Hz, 9 ms, 2초에 한 번 45 ms': { V: H60, work: (k) => (k % 120 === 60 ? 45 : 9) },
  '120 Hz, 11 ms, 2초에 한 번 45 ms': { V: H120, work: (k) => (k % 120 === 60 ? 45 : 11) },
  '60 Hz, 13 - 20 ms 로 흔들린다': { V: H60, work: () => 13 + 7 * R() },
  '120 Hz, 13 - 21 ms 로 흔들린다': { V: H120, work: () => 13 + 8 * R() },
  '120 Hz, 5 - 11 ms: 간격의 경계를 넘나든다': { V: H120, work: () => 5 + 6 * R() },
  '60 Hz, 틱마다 6 + 그림 14 ms': { V: H60, work: (k, n) => 14 + 6 * n },
  '120 Hz, 틱마다 6 + 그림 14 ms': { V: H120, work: (k, n) => 14 + 6 * n },
  '60 Hz, 일 7 ms 칩 21 ms': { V: H60, work: () => 7, chip: () => 21 },
  '120 Hz, 일 7 ms 칩 21 ms': { V: H120, work: () => 7, chip: () => 21 },
  '120 Hz, 5 - 11 ms, 화면 간격을 모른 채 시작': { V: H120, work: () => 5 + 6 * R(), blind: true },
  '120 Hz, 틱마다 6 + 그림 14 ms, 화면 간격을 모른 채 시작': { V: H120, work: (k, n) => 14 + 6 * n, blind: true },
  '90 Hz, 8 ms': { V: 1000 / 90, work: () => 8 },
  '59.94 Hz, 9 ms, 시각이 0.2 ms 떨린다': { V: 1000 / 59.94, work: () => 9, noise: 0.4 },
};

async function main() {
  let bad = 0;
  const ok = (name, good, more = '') => { if (!good) bad += 1; console.log(`${good ? 'PASS' : 'FAIL'}  ${name}${more ? '  ' + more : ''}`); };
  const f = (x) => x.toFixed(1);
  const rows = {};
  for (const [name, c] of Object.entries(CASES)) {
    rs = 4242; const a = OLD ? judge((await machine(path.resolve(OLD), c)).pics) : null;
    rs = 4242; const m = await machine(NEW, c), b = judge(m.pics);
    rows[name] = { a, b, m };
    console.log(`${name}\n    ${a ? `전: 어긋난 그림 ${f(a.odd)} %, 고르지 않음 ${f(a.uneven)} %, 초에 ${f(a.fps)}장, 가장 크게 ${f(a.worst)} ms, 한 그림 ${a.steps}틱   ` : ''}후: 어긋난 그림 ${f(b.odd)} %, 고르지 않음 ${f(b.uneven)} %, 초에 ${f(b.fps)}장, 가장 크게 ${f(b.worst)} ms, 한 그림 ${b.steps}틱, 빠르기 ${b.speed.toFixed(3)}, 바꾼 수 ${m.loop.pace ? m.loop.pace.changes : '-'}`);
    if (args.includes('--plot')) console.log('      사이 ' + b.gaps.slice(0, 40).join(' '));
  }
  const g = (n) => rows[n].b, all = Object.entries(rows);
  ok('넉넉하면 60 그대로 (60 · 120 Hz)', Math.abs(g('60 Hz, 9 ms: 넉넉하다').fps - 60) < 0.5 && Math.abs(g('120 Hz, 9 ms: 넉넉하다').fps - 60) < 0.5);
  ok('넉넉하면 자로 그은 듯하다', g('60 Hz, 9 ms: 넉넉하다').uneven < 0.5 && g('120 Hz, 9 ms: 넉넉하다').uneven < 0.5 && g('59.94 Hz, 9 ms, 시각이 0.2 ms 떨린다').uneven < 3);
  ok('버거우면 화면을 나누는 고른 박자로', g('60 Hz, 13 - 20 ms 로 흔들린다').uneven < 2 && g('120 Hz, 13 - 21 ms 로 흔들린다').uneven < 2, `${f(g('120 Hz, 13 - 21 ms 로 흔들린다').fps)}장`);
  ok('게임의 빠르기는 그대로', all.every(([n, r]) => /45 ms/.test(n) ? r.b.speed > 0.985 : Math.abs(r.b.speed - 1) < 0.01), all.map(([, r]) => r.b.speed.toFixed(3)).join(' '));
  ok('늦은 그림 뒤에 몰아 뛰지 않는다: 한 그림에 두 틱까지 (60 의 박자)', g('60 Hz, 9 ms, 2초에 한 번 45 ms').steps <= 2 && g('120 Hz, 11 ms, 2초에 한 번 45 ms').steps <= 2);
  // 3 %: 2초에 한 번 45 ms 를 일부러 넣은 두 가지와, 한 박자의 마지막 0.4 ms 까지 쓰는 그림이 가끔 나오는 한 가지가 있다
  ok('어긋난 그림이 거의 없다', all.every(([n, r]) => r.b.odd < 3), all.map(([, r]) => f(r.b.odd)).join(' '));
  ok('박자는 30초에 두 번까지만 바뀐다', all.every(([n, r]) => r.m.loop.pace.changes <= (/모른/.test(n) ? 3 : 2)), all.map(([, r]) => r.m.loop.pace.changes).join(' '));
  // 버거웠다가 가벼워진 기기: 한 번 올라온다. 올리면 또 버거운 기기: 한 번만 해 보고 그친다
  { const m = await machine(NEW, { V: H60, sec: 60, work: (k, n, t) => (t < 21000 ? 19 : 6) }); const b = judge(m.pics, 45000); ok('가벼워지면 다시 60', Math.abs(b.fps - 60) < 0.5, `${f(b.fps)}장, 바꾼 수 ${m.loop.pace.changes}`); }
  { let slow = false; const m = await machine(NEW, { V: H60, sec: 180, work: () => (slow ? 9 : 20), each: (l) => { slow = l.pace.every > 1; } }); ok('올리면 또 버거운 기기에서 오가지 않는다', m.loop.pace.changes <= 3, `3분에 ${m.loop.pace.changes}번`); }
  // 멀쩡한 기기의 버거운 필살기 하나(4.5초): 끝나면 60 으로 돌아온다. 남은 경기도 다음 경기도 30 으로 보내지 않는다
  for (const [hz, V] of [[60, H60], [120, H120]]) {
    let t = 0; const sp = () => t > 21000 && t < 25500, m = await machine(NEW, { V, sec: 90, work: (k, n, at) => { t = at; return 9; }, chip: () => (sp() ? 26 : 3) }), b = judge(m.pics, 45000), M = m.loop.pace.memory;
    ok(`${hz} Hz: 필살기 하나에 내려온 박자는 60 으로 돌아온다`, Math.abs(b.fps - 60) < 0.5 && m.loop.pace.changes <= 3 && !M.fps, `${f(b.fps)}장, 바꾼 수 ${m.loop.pace.changes}`);
  }
  { let t = 0; const m = await machine(NEW, { V: H60, sec: 24, work: (k, n, at) => { t = at; return 9; }, chip: () => (t > 18000 ? 26 : 3) }), M = m.loop.pace.memory; ok('경기의 끝에 내려왔으면 다음 경기가 다시 해 본다', M.fps === 30 && M.work === 0, JSON.stringify(M)); }
  // 경기 도중에 뜨거워져 그림 칩이 계속 모자라는 기기: 한 번 해 보고 그친다
  { let t = 0; const m = await machine(NEW, { V: H60, sec: 240, work: (k, n, at) => { t = at; return 9; }, chip: () => (t > 40000 ? 21 : 3) }), b = judge(m.pics, 80000); ok('뜨거워진 기기는 한 번만 해 보고 고른 30 에 머문다', m.loop.pace.changes === 3 && b.odd < 0.5 && m.loop.pace.memory.work > 0, `4분에 ${m.loop.pace.changes}번, 어긋난 그림 ${f(b.odd)} %`); }
  { const m = await machine(NEW, { V: H60, sec: 30, work: () => 20, quiet: () => false }); ok('조용한 때가 없어도 내려간다', m.loop.pace.every === 2); }
  { const m = await machine(NEW, { V: H120, sec: 30, work: (k) => 5 + (k % 7), blind: true }); ok('모르고 시작해도 화면 간격을 안다', Math.abs(m.loop.pace.screen - H120) < 0.05, m.loop.pace.screen.toFixed(2)); }
  console.log(bad ? `FAIL ${bad}` : 'PASS'); process.exitCode = bad ? 1 : 0;
}
if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) main();
