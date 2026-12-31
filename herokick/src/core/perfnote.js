// src/core/perfnote.js — 끊김의 기록 (ARCHITECTURE 17.6절). 담당 core.
//# allFunctionsCalledOnLoad
// 우리는 그 사람의 태블릿에서 잴 수 없다. 그래서 게임이 스스로 적는다: 늦은 그림마다 언제 · 얼마나 · 우리가 무엇에 몇 ms 를 썼나 · 바로 앞에 무슨 일이 있었나.
//
//   const note = createPerfNote({ renderer });     경기마다 하나 (scenes/match.js). createLoop 의 note 로 넘긴다
//   note.begin(f) · note.end(f)                     루프가 그림의 처음과 끝에 부른다
//   note.lap(k)                                     지금까지 흐른 시간을 갈래 k 에 더한다 (LAP). 경기 장면의 그림 함수가 모듈마다 부른다
//   note.saw(이름)                                  일이 있었다 (사건의 종류 · 'sound' …). 늦은 그림이 나오면 200 ms 안의 것을 같이 적는다
//   noteThat(이름)                                  지금 경기의 기록에 (경기를 모르는 모듈이 쓴다: audio/files.js)
//   note.close(ctx) → 기록 | null                    경기가 끝났다. savePerf(ctx, 기록) 이 저장소의 'perf' 문서에 넣는다
//   readPerf(ctx) → [기록 …] · perfText(기록들)      설정의 '끊김 기록' (ui/screens/perf.js)
//
// 약속: 경기 중에 버리는 메모리가 없다 (자리는 처음에 다 잡는다). 그림마다 0.1 ms 를 넘지 않는다. 저장은 경기가 끝난 뒤에만, 막지 않고.
// 어디로도 보내지 않는다. 사람을 알아볼 것은 적지 않는다 (이름 · 팀 · 점수 · 날짜 없음).

export const PERF_DOC = 'perf';
export const PERF_APP = '12.0.1';                     // 이 기록을 남긴 판 (시험판의 번호)
export const KEEP_MATCHES = 6;
export const MAX_BYTES = 8 * 1024;
export const LATE = 1.8;                         // 박자의 이 배를 넘으면 늦은 그림이다
export const LAP = Object.freeze({ tick: 0, chars: 1, render: 2, hud: 3, rest: 4 });
const LAPS = 5;
const WITHIN = 200;                              // 늦은 그림의 앞 이만큼(ms) 안에 있던 일을 적는다
const ROWS = 36, COLS = 11, SHOWN = 24;          // 한 경기에 늦은 그림을 이만큼 (넘치면 큰 것만), 저장하는 것은 SHOWN 줄까지
const NAMES = 64;
const EDGES = [10, 14, 19, 28, 37, 53, 75, 110, 170];      // 사이(ms)의 칸막이
const MIN_SEC = 15;                              // 이보다 짧은 경기는 적지 않는다

const CLOCK = typeof performance !== 'undefined' ? performance : Date, nowMs = () => CLOCK.now();      // 온 세상의 이름 performance 를 묻는 것이 시각을 묻는 것보다 비싸다
let live = null;
export function noteThat(name) { if (live) live.saw(name); }

/** 그림 칩이 앞의 그림을 아직 그리고 있나: 그림 끝에 표를 걸고 다음 그림의 처음에 본다. 늦은 그림이 막 나왔을 때는 그림마다, 아니면 여덟에 한 번 */
function chipWatch(gl) {
  let mark = null, eager = 0, n = 0;
  return {
    seen() {
      if (!mark) return -1;
      const done = gl.getSyncParameter(mark, gl.SYNC_STATUS) === gl.SIGNALED;
      gl.deleteSync(mark); mark = null;
      return done ? 0 : 1;
    },
    hurry() { eager = 120; },
    set() { n += 1; if (eager > 0) eager -= 1; else if (n & 7) return; mark = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0); },
  };
}

export function createPerfNote({ renderer = null, gl = null, now = nowMs } = {}) {
  const g = gl || (renderer && renderer.getContext ? renderer.getContext() : null), info = renderer && renderer.info ? renderer.info : null;
  const chip = g && g.fenceSync ? chipWatch(g) : null;
  const rows = new Float32Array(ROWS * COLS), what = new Uint8Array(ROWS * 3);
  const hist = new Uint32Array(EDGES.length + 1), works = new Uint32Array(64), laps = new Float64Array(LAPS), sums = new Float64Array(LAPS);
  const names = new Map(), list = [], lastAt = new Float64Array(NAMES).fill(-1e9), counts = new Uint32Array(NAMES), first = new Set();
  const s = { n: 0, late: 0, kept: 0, ms: 0, at: 0, t0: 0, textures: -1, programs: -1, steps: 0, beat: 0, quality: null, chipSeen: 0, chipBusy: 0, fps0: 0, tier0: '', q: null, lagSum: 0, worst: 0 };

  function idOf(name) {
    let i = names.get(name);
    if (i === undefined) { if (list.length >= NAMES) return NAMES - 1; i = list.length; names.set(name, i); list.push(String(name)); }      // 처음 보는 이름 하나에 한 번뿐이다
    return i;
  }
  function saw(name) { const i = idOf(name); lastAt[i] = now(); counts[i] += 1; }

  /** 늦은 그림: 앞 그림의 갈래(laps)와, 그 앞 200 ms 안의 일 가운데 드문 것 셋 */
  function late(f, at) {
    s.late += 1;
    let r = s.kept;
    if (r < ROWS) s.kept += 1;
    else { r = 0; for (let i = 1; i < ROWS; i++) if (rows[i * COLS + 1] < rows[r * COLS + 1]) r = i; if (rows[r * COLS + 1] >= f.gap) return; }
    const o = r * COLS;
    rows[o] = s.ms / 1000; rows[o + 1] = f.gap; rows[o + 2] = f.work; rows[o + 3] = f.lag; rows[o + 4] = f.chip; rows[o + 5] = f.period;
    for (let i = 0; i < LAPS; i++) rows[o + 6 + i] = laps[i];
    for (let k = 0; k < 3; k++) {
      let best = -1;
      for (let i = 0; i < list.length; i++) {
        if (at - f.gap - lastAt[i] > WITHIN || (k > 0 && what[r * 3] === i + 1) || (k > 1 && what[r * 3 + 1] === i + 1)) continue;
        if (best < 0 || counts[i] < counts[best]) best = i;
      }
      what[r * 3 + k] = best + 1;
    }
  }

  const note = {
    saw,
    /** 필살기: 이 경기에서 처음 쓰는 것이면 따로 적는다 */
    sawSpecial(id) { if (id && !first.has(id)) { first.add(id); saw('first'); } },
    begin(f) {
      const at = s.at = now();
      f.chip = chip ? chip.seen() : -1;
      if (f.chip >= 0) { s.chipSeen += 1; s.chipBusy += f.chip; }
      if (f.gap > 0 && f.gap < 2000 && s.n > 1) {
        s.ms += f.gap; s.lagSum += f.lag;
        let i = 0;
        while (i < EDGES.length && f.gap >= EDGES[i]) i += 1;
        hist[i] += 1;
        if (f.gap > s.worst) s.worst = f.gap;
        if (f.gap > LATE * f.period) { late(f, at); if (chip) chip.hurry(); }
        const p = f.pace;
        if (p) { if (!s.fps0) s.fps0 = p.rate; if (p.changes !== s.beat) { s.beat = p.changes; saw('rhythm'); } }
      }
      for (let i = 0; i < LAPS; i++) { sums[i] += laps[i]; laps[i] = 0; }
      s.t0 = at;
    },
    lap(k) { const t = now(); laps[k] += t - s.t0; s.t0 = t; },
    end(f) {
      s.n += 1; s.pace = f.pace;
      const w = f.spent | 0;
      works[w > 63 ? 63 : w] += 1;
      if (chip) chip.set();
      if (info) {
        const x = info.memory.textures, y = info.programs ? info.programs.length : 0;
        if (s.textures >= 0) { if (x > s.textures) saw('texture'); if (y > s.programs) saw('program'); }
        s.textures = x; s.programs = y;
      }
    },
    /** 화질이 바뀌었는가 (경기 장면이 그림마다 지금의 것을 준다) */
    quality(q) { if (q === s.q) return; if (s.q) { s.steps += 1; saw('quality'); } else s.tier0 = stepName(q); s.q = q; },
    /** 처음부터 (다시 하기) */
    close(ctx = {}) {
      if (live === note) live = null;
      if (s.ms < MIN_SEC * 1000 || s.n < 200) return null;
      const r1 = (v) => Math.round(v * 10) / 10, at = (q) => { let left = q * s.n; for (let i = 0; i < 64; i++) { left -= works[i]; if (left <= 0) return i; } return 63; };
      const order = Array.from({ length: s.kept }, (_, i) => i).sort((a, b) => rows[b * COLS + 1] - rows[a * COLS + 1]).slice(0, SHOWN).sort((a, b) => rows[a * COLS] - rows[b * COLS]);
      const p = s.pace, nav = typeof navigator !== 'undefined' ? navigator : {}, win = typeof window !== 'undefined' ? window : {};
      return {
        sec: Math.round(s.ms / 1000), n: s.n, mode: String(ctx.mode || ''), late: s.late, worst: Math.round(s.worst),
        gaps: Array.from(hist), fps: p ? [s.fps0 || p.rate, p.rate, p.changes] : [], hz: p ? r1(1000 / p.screen) : 0,
        work: [at(0.5), at(0.9), at(0.99)], parts: Array.from(sums, (v) => r1(v / s.n)), lag: r1(s.lagSum / s.n), chip: s.chipSeen ? Math.round(100 * s.chipBusy / s.chipSeen) : -1,
        tier: [s.tier0, stepName(s.q), s.steps], gpu: String(ctx.gpu || '').slice(0, 60), cores: nav.hardwareConcurrency || 0, mem: nav.deviceMemory || 0,
        dpr: r1(win.devicePixelRatio || 1), size: [win.innerWidth || 0, win.innerHeight || 0], one: typeof location !== 'undefined' && location.protocol === 'file:' ? 1 : 0, app: PERF_APP + (globalThis.HK_HOST ? ' ' + globalThis.HK_HOST.name : ''),
        // 때(초) 사이 일한ms 밀린ms 칩 박자 | 틱 몸 그리기 HUD 나머지 | 앞의 일
        rows: order.map((r) => { const o = r * COLS, v = (i) => rows[o + i]; return `${r1(v(0))} ${Math.round(v(1))} ${Math.round(v(2))} ${Math.round(v(3))} ${v(4)} ${Math.round(v(5))}|${[6, 7, 8, 9, 10].map((i) => Math.round(v(i))).join(' ')}|${[0, 1, 2].map((k) => list[what[r * 3 + k] - 1]).filter(Boolean).join(' ')}`; }),
      };
    },
  };
  live = note;
  return note;
}

function stepName(q) { return q ? q.name + (q.step ? '-' + q.step : '') : ''; }

// ── 담기 · 읽기 ───────────────────────────────────────────────────────────────

/** 지난 것 뒤에 하나를 더해 여섯 경기 · 8 KB 안으로. 넘치면 오래된 경기의 줄부터 줄인다. 순수 함수 */
export function addRecord(list, rec) {
  const all = [...(Array.isArray(list) ? list : []).filter((x) => x && typeof x === 'object'), rec].slice(-KEEP_MATCHES);
  const size = () => new TextEncoder().encode(JSON.stringify(all)).length;
  for (let i = 0; size() > MAX_BYTES - 200 && i < all.length * 4;) {
    const x = all[i % all.length];
    if (x.rows && x.rows.length) all[i % all.length] = { ...x, rows: x.rows.slice(0, x.rows.length >> 1) }; else i += 1;
    if (!all.some((y) => y.rows && y.rows.length)) { all.shift(); if (all.length <= 1) break; }
  }
  return all;
}

const rest = (ms) => new Promise((go) => { setTimeout(() => (typeof requestIdleCallback === 'function' ? requestIdleCallback(go, { timeout: 2000 }) : go()), ms); });

async function shelf(ctx) {
  const { store } = await (await import('./store_wire.js')).gameStore(ctx);
  let r = await store.read(PERF_DOC);
  if (!r.ok && (r.err === 'choose' || r.err === 'conflict')) { await store.resolve(PERF_DOC, 'theirs'); r = await store.read(PERF_DOC); }
  return { store, r };
}

/** 경기가 끝나고 결과 화면이 자리를 잡은 뒤에 쓴다. 무엇이 막혀도 게임은 모른다 */
export async function savePerf(ctx, rec) {
  if (!rec || !ctx || !ctx.save) return false;
  try {
    await rest(2500);
    while (ctx.match) await rest(4000);                    // 벌써 다음 경기다: 그 경기가 끝난 뒤에
    const { store, r } = await shelf(ctx);
    if (!r.ok) return false;
    return (await store.update(PERF_DOC, (d) => ({ list: addRecord(d && d.list, rec) }))).ok;
  } catch (e) { console.warn('[hk:core] perf: ' + (e && e.message)); return false; }
}

export async function readPerf(ctx) {
  try { const { r } = await shelf(ctx); return r.ok && r.doc && Array.isArray(r.doc.list) ? r.doc.list : []; } catch { return []; }
}

/** 복사해 보낼 글: 줄마다 JSON 하나. 순수 함수 */
export function perfText(list) { return ['HKPERF1 gaps<' + EDGES.join(',') + ' parts=tick,chars,render,hud,rest', ...list.map((x) => JSON.stringify(x))].join('\n'); }
