// tools/feelprobe/moments.mjs — 골문 앞의 큰 순간들 (POLISH_SPEC 4.1 · 4.2): 사건 하나에 그림 · 소리 · 진동이 한 번씩, 정해진 크기로 나는가. 담당 다 손맛.
//   node tools/feelprobe.mjs audio 가 끝에 함께 돈다 (같은 브라우저 · 같은 경기). 사건은 지어낸 것이다: 진짜 사건을 내는 규칙은 sim 의 증명이 본다.
// 재는 법: 카메라 · 구장 · 선수 · 그림 · 점수판 · 소리에 사건을 차례로 넘기고 한 틱을 그린다. 그동안 fx.burst(그림의 이름) · audio.play(소리의 이름) · input.rumble(진동 ms)을 적는다.

/** 한 장면: name, 사건들(list — by 'me' · 'foe' · 'mate' · 'cpu' 는 그 경기의 번호로 바꾼다), gap 이 있으면 그 틱 뒤에 한 번 더 */
const P = { x: 14, y: 0.4, z: 1.5 };
const tk = (o) => [{ type: 'tackle', result: 'clean', how: 'slide', x: P.x, z: P.z, by: 'me', victim: 'foe', ...o },
  { type: 'steal', how: 'slide', ...P, cls: 'tackle_clean', by: o.by || 'me', from: o.victim || 'foe' }];
const near = (o) => [{ type: 'nearMiss', part: 'wide', dist: 0.4, x: 24, y: 1, z: 3.4, cls: 'near_miss', by: 'me', team: 0, ...o }];
const trap = (o) => [{ type: 'trap', kind: 'foot', ...P, speed: 9, cls: 'trap', by: 'me', ...o }];
/** 어깨치기: 맞은 사건, 그리고 공을 떼어 냈으면(lost 가 아니면) 태클과 뺏은 사건. 같은 틱의 사건을 함께 보는 규칙이 있어 그 틱의 목록에도 넣는다(tick) */
const bg = ({ lost, by = 'me', victim = 'foe' }) => [{ type: 'hit', attacker: by, by, victim, source: 'barge', kind: 'barge', cls: 'heavy', dmg: 0, x: P.x, y: 1, z: P.z, dx: 1, dz: 0, mag: 0.7 },
  ...(lost ? [] : [{ type: 'tackle', result: 'clean', how: 'barge', deliberate: true, x: P.x, z: P.z, by, victim }, { type: 'steal', how: 'barge', ...P, cls: 'steal', by, from: victim }])];
const line = (o) => [{ type: 'lineClear', how: 'body', x: -23.6, y: 0.4, z: 0.8, by: 'me', team: 0, ...o }];
export const SCENES = [
  { id: 'line', list: line({}), again: 60 }, { id: 'lineCpu', list: line({ by: 'foe', team: 1, x: 23.6 }) },
  { id: 'plain', list: tk({ deliberate: true }) }, { id: 'perfect', list: tk({ deliberate: true, perfect: true }) },
  { id: 'perfectOnMe', list: tk({ perfect: true, by: 'foe', victim: 'me' }) }, { id: 'perfectCpu', list: tk({ perfect: true, by: 'foe', victim: 'mate' }) },
  { id: 'nearMine', list: near({ mine: true }) }, { id: 'nearFoe', list: near({ by: 'foe', team: 1, x: -24 }) },
  { id: 'bargeLost', list: bg({ lost: true }), tick: true }, { id: 'barge', list: bg({}), tick: true, again: 60 }, { id: 'bargeOnMe', list: bg({ by: 'foe', victim: 'me' }), tick: true },
  { id: 'press', list: trap({ press: true }), again: 60 }, { id: 'trapPlain', list: trap({}) },
];

async function play(page, scenes) {
  return page.evaluate(async (scenes) => {
    const hk = window.__hk, au = hk.audio, fx = hk.fx, input = hk.ctx.input, res = {};
    const mods = [hk.camera, hk.stage, hk.chars, hk.fx, hk.ctx.ui.hud, hk.audio], wait = (ms) => new Promise((r) => setTimeout(r, ms));
    const burst0 = fx.burst, play0 = au.play;
    let log = null;
    fx.burst = function (n, ...a) { if (log) log.fx.push(n); return burst0.call(this, n, ...a); };
    au.play = function (n, o) { const r = play0.call(this, n, o); if (log && r !== null) log.sfx.push({ n, gain: o && o.gain, pitch: o && o.pitch, delay: o && o.delay }); return r; };
    hk.ctx.input = Object.create(input, { lastDevice: { value: 'touch' }, rumble: { value: (ms) => { if (log) log.hap.push(ms); } } });      // 폰을 쥔 것처럼
    const fire = async (list, inTick) => {
      const m = hk.match, me = m.teams[0].ctrl, who = { me, foe: 7, cpu: 8, mate: [1, 2, 3, 4].find((i) => i !== me) };
      log = { fx: [], sfx: [], hap: [] };
      if (au._lastPlay && au._lastPlay.clear) au._lastPlay.clear();
      const evs = list.map((e) => { const ev = { tick: m.tick, simTick: m.simTick, ...e }; for (const k of ['by', 'victim', 'from', 'attacker']) if (typeof ev[k] === 'string') ev[k] = who[ev[k]]; return ev; });
      if (inTick) m.events.push(...evs);
      for (const ev of evs) for (const s of mods) s.onEvent(ev, m);
      await hk.step(1);
      const out = log; log = null;
      return out;
    };
    const calm = async (n) => { await hk.stepUntil(() => false, n); await hk.stepUntil((m) => m.phase === 'play' && !m.cine && !m.clash && !m.ball.sp && !m.events.length && !(m.time.hitStop > 0), 3000); await wait(260); };
    for (const s of scenes) {
      for (let k = 0; k < 6; k++) {      // 다시 넣는 것은 가장 짧은 한도(180틱) 안이어야 한다: 그 사이에 컷인이나 골이 끼어 늦어졌으면 처음부터 다시
        await calm(620);
        const t0 = hk.match.tick; res[s.id] = await fire(s.list, s.tick);
        if (!s.again) break;
        await calm(s.again); const gap = hk.match.tick - t0; res[s.id + '2'] = await fire(s.list, s.tick); res[s.id + '2'].gap = gap; res[s.id + '2'].tries = k + 1;
        if (gap < 170) break;
      }
    }
    delete fx.burst; delete au.play; hk.ctx.input = input;
    const C = (await import('/src/data/index.js')).BALANCE.feel.picture || {};
    return { res, rows: { line_clear: C.line_clear || null, tackle_perfect: C.tackle_perfect || null } };
  }, scenes);
}

const count = (r, k, n) => (r ? r[k].filter((x) => (x.n || x) === n).length : 0);
const names = (r) => (r ? r.sfx.map((x) => x.n) : []);

/** 크기: 가장 큰 100 ms 의 dB 와 처음 0.4초의 에너지 dB */
function loud(d, rate) {
  const w = Math.floor(rate * 0.1), n = Math.min(d.length, Math.floor(rate * 0.4));
  let sum = 0, best = 0, all = 0;
  for (let i = 0; i < d.length; i++) { sum += d[i] * d[i]; if (i >= w) sum -= d[i - w] * d[i - w]; if (sum > best) best = sum; if (i < n) all += d[i] * d[i]; }
  return { peak: 10 * Math.log10(Math.max(1e-12, best / w)), all: 10 * Math.log10(Math.max(1e-12, all / n)) };
}

/** → { metrics, detail } */
export async function runMoments(page, { custom, renderMixes, rate }) {
  const { res: R, rows } = await play(page, SCENES), metrics = [], detail = { rows, res: {} };
  for (const k of Object.keys(R)) detail.res[k] = { fx: R[k].fx, sfx: names(R[k]), hap: R[k].hap, ...(R[k].gap === undefined ? null : { gap: R[k].gap, tries: R[k].tries }) };
  const M = (id, label, value, want, ok, note = '') => metrics.push(custom(id, label, value, want, ok ? 'PASS' : 'FAIL', { note }));
  const L = rows.line_clear, T = rows.tackle_perfect, row = (c) => (c ? `${c.hitStop}틱 ${c.shakePx}px ${c.zoom ? c.zoom[0] : 0}° ${c.kick}` : '없음');
  M('M1 line row', '표의 줄: 골라인에서 걷어냄', row(L), '6틱 13px -2.5° 3', row(L) === '6틱 13px -2.5° 3');
  M('M1 tackle row', '표의 줄: 완벽한 태클', row(T), '6틱 13px -2.5° 4', row(T) === '6틱 13px -2.5° 4');
  const once = (r, fx, list) => `${count(r, 'fx', fx)}·` + list.map((n) => count(r, 'sfx', n)).join('·');
  const l1 = once(R.line, 'line_clear', ['block_thud', 'sub_thump']), l2 = once(R.line2, 'line_clear', ['block_thud', 'sub_thump']);
  M('M2 line once', '걷어냄: 그림·둔한 소리·낮은 울림 (다시 60틱 뒤)', `${l1} (${l2})`, '1·1·1 (0·0·0)', l1 === '1·1·1' && l2 === '0·0·0');
  const t1 = once(R.perfect, 'tackle_perfect', ['tackle_clean', 'tackle_win', 'sub_thump']), t0 = once(R.plain, 'tackle_perfect', ['tackle_clean', 'tackle_win', 'sub_thump']);
  M('M2 tackle once', '완벽한 태클: 그림·칼날·두 음·낮은 울림 (여느 태클)', `${t1} (${t0})`, '1·1·1·1 (0·1·1·0)', t1 === '1·1·1·1' && t0 === '0·1·1·0');
  const o1 = count(R.perfectOnMe, 'fx', 'tackle_perfect'), o2 = count(R.perfectCpu, 'fx', 'tackle_perfect');
  M('M2 tackle whose', '큰 그림: 내가 당한 것 · 컴퓨터끼리', `${o1}·${o2}`, '1·0', o1 === 1 && o2 === 0);
  const p1 = once(R.press, 'trap_press', ['trap', 'touch']), p2 = once(R.press2, 'trap_press', ['touch']), p0 = count(R.trapPlain, 'fx', 'trap_press');
  M('M2 press once', '등지고 받기: 그림·받는 소리·밝은 소리 (다시 60틱 뒤, 여느 받기)', `${p1} (${p2}, ${p0})`, '1·1·1 (0·0, 0)', p1 === '1·1·1' && p2 === '0·0' && p0 === 0);
  const bs = ['shoulder', 'sub_thump', 'hit_heavy'], b1 = once(R.barge, 'barge_win', bs), b2 = once(R.barge2, 'barge_win', bs), b0 = once(R.bargeLost, 'barge_win', bs);
  M('M2 barge once', '어깨로 떼어 냄: 그림·어깨·낮은 울림·퍽 (다시 60틱 뒤, 떼어 내지 못함)', `${b1} (${b2}, ${b0})`, '1·1·1·0 (0·0·0·2, 0·0·0·1)', b1 === '1·1·1·0' && b2.startsWith('0·0·0·') && b0 === '0·0·0·1');
  const h = (r) => (r.hap.length ? r.hap.join('+') : '0');
  M('M3 near haptic', '아까운 슛의 진동 ms: 내 슛 · 상대', `${h(R.nearMine)}·${h(R.nearFoe)}`, '15·0', h(R.nearMine) === '15' && h(R.nearFoe) === '0');
  M('M3 line haptic', '걷어냄의 진동 ms: 내 선수 · 상대', `${h(R.line)}·${h(R.lineCpu)}`, '40·0', h(R.line) === '40' && h(R.lineCpu) === '0');
  M('M3 tackle haptic', '완벽한 태클의 진동 ms', h(R.perfect), '45', h(R.perfect) === '45');
  M('M3 barge haptic', '어깨로 떼어 냄의 진동 ms: 내가 밀음 · 내가 밀림', `${h(R.barge)}·${h(R.bargeOnMe)}`, '45·40', h(R.barge) === '45' && h(R.bargeOnMe) === '40');
  M('M3 press haptic', '등지고 받기의 진동 ms', h(R.press), '12', h(R.press) === '12');
  // 크기: 완벽한 태클의 세 소리를 합친 것이 여느 태클(두 소리)보다 크지 않다
  const mix = (r) => r.sfx.filter((x) => !/^crowd_|^ui_|^whistle/.test(x.n));
  const wav = await renderMixes(page, { plain: mix(R.plain), perfect: mix(R.perfect), line: mix(R.line), lost: mix(R.bargeLost), barge: mix(R.barge) });
  const a = loud(wav.plain.data, rate), b = loud(wav.perfect.data, rate), c = loud(wav.line.data, rate);
  detail.loud = { plain: a, perfect: b, line: c };
  M('M4 tackle loudness', '완벽한 태클 − 여느 태클 (가장 큰 100 ms · 처음 0.4초)', `${(b.peak - a.peak).toFixed(1)} · ${(b.all - a.all).toFixed(1)} dB`, '≤0', b.peak <= a.peak + 0.05 && b.all <= a.all + 0.05);
  const e = loud(wav.lost.data, rate), f = loud(wav.barge.data, rate);
  detail.loud.bargeLost = e; detail.loud.barge = f;
  M('M4 barge loudness', '어깨로 떼어 냄(두 음까지) − 여느 어깨치기의 퍽 (가장 큰 100 ms · 처음 0.4초)', `${(f.peak - e.peak).toFixed(1)} · ${(f.all - e.all).toFixed(1)} dB`, '≤0', f.peak <= e.peak + 0.05 && f.all <= e.all + 0.05);
  return { metrics, detail };
}
