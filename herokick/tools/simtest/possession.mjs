// tools/simtest/possession.mjs — 공 주인 바뀜 · 패스 연결 검사 (FOOTBALL2_SPEC 2.12절 · 10.1절 · 부록 B.2, P3). `node tools/simtest.mjs possession --matches 24`
//
// 세 묶음을 돈다 (모두 같은 sim, 난수는 씨앗으로 고정):
//   1. AI 대 AI  --matches 판: 공식 바뀜(0.2절: 킥오프 · 드롭 제외) / 분, 원인별 표(2.2절의 칸 이름), 넉다운 / 분, 패스 성공, 공 가진 동안 패스 수
//   2. 사람 봇   팀 0 을 봇이 조종(반자동 전환 assist, 난이도 normal), 봇마다 max(2, matches/3) 판. 관문 봇 key 만 max(36, matches) 판 —
//        12판이면 소유 지속 중앙값의 표준 오차가 ±0.17초라(소유 370번) 3.5초 관문이 운으로 갈린다. 36판(소유 1100번쯤)이면 ±0.10초:
//        key   8방향 키보드 봇 — 방향키(8방향)를 받을 동료 쪽으로 밀고 패스 단추를 짧게 누른다. 받는 사람은 sim 의 스틱 원뿔 고르기(pickReceiver)가
//              정한다. 압박받거나 오래 들고 있으면 패스, 슛 거리면 슛 (예전 점검의 '단순한 사람 봇' 과 같은 방식 — 부록 B.2 의 관문 봇)
//        smart 같은 판단, 아날로그 스틱(받을 동료를 똑바로 겨눔)        calm  길이 열린 동료가 있을 때만 패스        gate  움직이는 수비까지 본 길 판단
//        idle  공을 잡으면 서 있기만 한다        none  입력 없음
//   3. 시나리오 PR1–PR5 (AI 가 아무것도 하지 않는 실험 장면)
//
// 판정 (FAIL = P 관문):
//   공식 바뀜 4–7 / 분 (AI 대 AI) · 넉다운 4–6 / 분은 WARN (AI 가 싸움을 거는 횟수는 A 단계 — 규칙만으로는 못 맞춘다)
//   부록 B.2 (key 봇): 짧은 땅볼 패스(땅볼 · 강한, 겨냥 거리 14 m 미만) 성공 ≥ 80% · 3번 이상 이어진 패스가 있는 소유 ≥ 35% · 소유 지속 p50 ≥ 3.5초
//       '소유' = 그 팀이 공을 잡은 때부터 잃을 때(상대 소유 · 골 · 킥오프)까지. 3번 이상 비율의 분모는 1초 넘게 이어진 소유(맞고 튄 공을 잠깐 건드린
//       것은 뺀다) — 전체 소유 기준 값도 같이 찍는다.
//   부록 B.2 패스 무게: 받은 땅볼 패스의 도착 빠르기(받는 틱의 공 빠르기) 평균 6.5–10.5 m/s (PLAY3 2.1 이 도착 빠르기를 1.5 올려 5–9 에서 옮김), 받는 선수의 마중(찬 틱 → 받는 틱에 공 쪽으로 간 거리)
//   시나리오 PR1–PR5
// WARN 만 (AI 쪽 목표 — A 단계가 맞춘다): 원인별 예산, 가운데 목표 4.5–6.0, 패스 성공 전체 72–86% · AI 75–86% · 사람 smart 72–84% · 차이 ≤ 8%p,
//   공 가진 동안 패스 AI 2.2–3.8 · 사람 1.8–3.5, idle 점유 ≤ 45%, none 점유 ≤ 40%, 입력 없는 팀 공 잃기 p90 ≤ 10초. 이 값은 PLAY3 3.1 의 G-I1 이기도 하다: 중앙값 > 6초 또는 p90 > 12초면 FAIL.
//
// 환경 변수 (simtest 본체는 모르는 옵션을 받지 않는다):
//   FB2_FIELD=50x31   경기장 크기를 이 검사 안에서만 바꾼다 (pitchfit 과 같은 로더 훅 — 파일을 쓰지 않는다. 부록 B.3 의 50×31 실험)
//   FB2_POSS=ai,key   돌릴 묶음만 (ai · key · smart · calm · gate · idle · none · lab)

import { register } from 'node:module';
import { pathToFileURL } from 'node:url';
import { join } from 'node:path';

const KEY_MIN = 36;      // 관문 봇(key)의 최소 판수 — 머리말 2번
const KEY_POOL = [0, 20011, 40013];  // 관문 봇(key)은 씨앗 셋을 모아 판정한다 (저마다 max(KEY_MIN, 판수)) — 한 씨앗으로는 3번 이상 이은 소유가 33–36% 로 기준(35%)의 양쪽에 걸렸다 (PLAY3 N7)

const HOOKS = `
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
let SRC = '';
export async function initialize(d) { SRC = d.src; }
export async function resolve(spec, ctx, next) {
  const r = await next(spec, ctx);
  const p = ctx.parentURL || '';
  const q = p.indexOf('?fit=');
  if (q >= 0 && r.url.startsWith(SRC) && r.url.indexOf('?') < 0) return { ...r, url: r.url + p.slice(q) };
  return r;
}
export async function load(url, ctx, next) {
  const m = /\\/data\\/fieldsize\\.js\\?fit=([0-9.]+)x([0-9.]+)$/.exec(url);
  if (m && url.startsWith(SRC)) {
    let s = readFileSync(fileURLToPath(url.slice(0, url.indexOf('?'))), 'utf8');
    s = s.replace(/export const FL = [0-9.]+;/, 'export const FL = ' + m[1] + ';').replace(/export const FW = [0-9.]+;/, 'export const FW = ' + m[2] + ';');
    return { format: 'module', source: s, shortCircuit: true };
  }
  return next(url, ctx);
}`;
let registered = false;

const N = Object.freeze({ mx: 0, mz: 0, a: false, b: false, c: false, s: false, ult: false, sprint: false, switch: false });
const hyp = Math.hypot;
const fmt = (v, n = 2) => (Number.isFinite(v) ? Number(v.toFixed(n)).toString() : String(v));
const pct = (v) => (Number.isFinite(v) ? `${(v * 100).toFixed(1)}%` : '-');
const q = (arr, f) => { if (!arr.length) return NaN; const a = arr.slice().sort((x, y) => x - y); return a[Math.min(a.length - 1, Math.floor(f * a.length))]; };
const mean = (arr) => (arr.length ? arr.reduce((s, v) => s + v, 0) / arr.length : NaN);
const DOWNS = new Set(['down', 'getup', 'launched', 'out']);
const SHORT = 14;          // '짧은' 패스: 겨냥 거리 14 m 미만
const SEG_MIN = 60;        // 3번 이상 비율의 분모: 1초 넘게 이어진 소유
const BUDGET = [['pass', '날아가는 패스 가로채기', 0, 1.7], ['poke', '노출된 공 찌르기', 0, 0.35], ['fight', '몸싸움', 0.8, 1.1], ['end', '공격 끝', 1.6, 2.0], ['special', '필살기', 0, 0.5], ['other', '그 밖', 0, 0.3]];

// ── 지켜보기 ───────────────────────────────────────────────────────────────────

function newAgg() {
  return { play: 0, official: 0, kd: 0, cause: {}, budget: {}, own: [0, 0], goals: [0, 0], shots: [0, 0], pass: {}, seg: {}, arrive: [], arriveFirm: [], arriveW: 0, arriveWS: 0, meet: [], aim: [0, 0], recvLost: {}, protectHits: 0 };
}
const passRow = () => ({ n: 0, ok: 0, sg: 0, sgOk: 0, kinds: {}, fail: {} });
const segRow = () => ({ dur: [], passes: [], n3: 0, nLong: 0, n3Long: 0 });

function budgetOf(c) {
  if (c.startsWith('intercept') || c.startsWith('aerial-intercept') || c.startsWith('pass-astray') || c.startsWith('deflect')) return 'pass';
  if (c === 'poke') return 'poke';
  if (c === 'contest' || c.startsWith('slide') || c === 'shoulder' || c.startsWith('knock')) return 'fight';
  if (c.startsWith('gk') || c.startsWith('block') || c === 'clearance' || c.startsWith('shot')) return 'end';
  if (c.startsWith('special')) return 'special';
  return 'other';
}

/** 경기 하나를 지켜본다. tag(team) = 'ai' | 'human'. tick() 은 step 뒤에. */
function makeTracker(match, A, tag) {
  const st = { poss: -1, seg: null, rel: null, pend: null, hit: null, recv: null };
  const prevCtrl = [match.teams[0].ctrl, match.teams[1].ctrl];
  const P = match.players;
  const passTag = (p) => (tag(p.team) === 'human' ? (p.id === prevCtrl[p.team] ? 'human' : 'mate') : 'ai');
  const row = (o, k, mk) => o[k] || (o[k] = mk());
  let playLocal = 0;

  function endSeg() {
    const s = st.seg; if (!s) return;
    st.seg = null;
    const r = row(A.seg, tag(s.team), segRow);
    const dur = playLocal - s.start;
    r.dur.push(dur / 60); r.passes.push(s.passes);
    if (s.passes >= 3) r.n3++;
    if (dur >= SEG_MIN) { r.nLong++; if (s.passes >= 3) r.n3Long++; }
  }
  const startSeg = (team) => { st.seg = { team, start: playLocal, passes: 0 }; };

  function resolve(outcome) {
    const p = st.pend; if (!p) return;
    st.pend = null;
    if (outcome === 'void') return;
    const r = row(A.pass, p.tag, passRow);
    const ok = outcome === 'done';
    r.n++; if (ok) r.ok++;
    const k = row(r.kinds, p.kind, () => [0, 0]); k[0]++; if (ok) k[1]++;
    if (p.short) { r.sg++; if (ok) r.sgOk++; }
    if (!ok) r.fail[outcome] = (r.fail[outcome] || 0) + 1;
  }

  function classify(ev, stealHow) {
    const rel = st.rel;
    if (ev.how === 'steal') return stealHow === 'contest' ? 'contest' : stealHow === 'poke' ? 'poke' : stealHow === 'slide' ? 'slide:clean' : stealHow === 'counter' ? 'knock:counter' : stealHow === 'special' ? 'special' : stealHow === 'gk' ? 'gk:smother' : `steal:${stealHow}`;
    if (ev.how === 'intercept') return rel && rel.shot ? 'block:shot-trapped' : `intercept:${rel && rel.pass ? rel.pass : 'other'}`;
    if (ev.how === 'gk') return rel && rel.type === 'kick' ? (rel.shot ? 'gk:claim-shot' : rel.pass ? 'gk:claim-pass' : 'gk:claim-loose') : 'gk:claim-loose';
    if (ev.how === 'special') return 'special';
    if (!rel) return 'loose:unknown';
    if (rel.oppKick) return `aerial-intercept:${rel.oppKick}`;
    if (rel.type === 'loose') {
      if (rel.cause === 'hit') { const h = rel.hit; return !h ? 'knock:unknown' : h.source === 'barge' ? 'shoulder' : h.source === 'slide' ? 'slide:body' : `knock:${h.kind || h.source}`; }
      return rel.cause === 'tackle' ? 'slide:ball' : rel.cause === 'lost' ? 'loose:heavy-touch' : rel.cause === 'special' ? 'special' : rel.cause === 'hazard' ? 'hazard' : `loose:${rel.cause}`;
    }
    if (rel.type === 'kick') {
      if (rel.shot) return rel.saved ? 'gk:save-rebound' : rel.oppBody ? 'block:shot' : 'shot:miss-rebound';
      if (rel.pass) return rel.oppBody ? `deflect:${rel.pass}` : `pass-astray:${rel.pass}`;
      return rel.kind === 'clear' ? 'clearance' : rel.kind === 'gkPunt' || rel.kind === 'gkThrow' ? 'gk:punt-lost' : rel.kind === 'slide' ? 'slide:ball' : `kick:${rel.kind}`;
    }
    return rel.type === 'special' ? 'special:shot-rebound' : `loose:${rel.type}`;
  }

  function onPossession(ev, stealHow, trapSpeed) {
    const p = P[ev.player];
    const restart = ev.how === 'kickoff' || ev.how === 'drop';
    if (ev.prevTeam !== -1 && ev.team !== ev.prevTeam && !restart) A.official++;
    const pe = st.pend;
    if (pe) {
      if (restart) resolve('void');
      else if (ev.team === pe.team) {
        if (ev.player === pe.by) resolve('self');
        else {
          if (st.seg && st.seg.team === pe.team) st.seg.passes++;
          if (pe.kind === 'ground' && trapSpeed > 0) { A.arrive.push(trapSpeed); A.arriveW += pe.len; A.arriveWS += pe.len * trapSpeed; }
          else if (pe.kind === 'firm' && trapSpeed > 0) A.arriveFirm.push(trapSpeed);   // 길게 눌러 고른 센 패스는 따로 적는다 (패스 무게의 자동 조절 밖)
          if (pe.to === ev.player && pe.rx !== null && pe.kind !== 'cross' && pe.kind !== 'lob') {
            const ux = pe.kx - pe.rx; const uz = pe.kz - pe.rz; const ul = hyp(ux, uz) || 1;
            A.meet.push(((p.x - pe.rx) * ux + (p.z - pe.rz) * uz) / ul);
          }
          resolve('done');
        }
      } else resolve(ev.how === 'intercept' ? 'intercept' : ev.how === 'gk' ? 'gk' : ev.how === 'steal' ? 'steal' : 'loose');
    }
    // 받은 뒤 1초 안에 잃는가 (받기 보호의 효과)
    if (st.recv && st.recv.team !== ev.team && !restart) { const r = row(A.recvLost, st.recv.tag, () => [0, 0]); if (playLocal - st.recv.t <= 60) r[1]++; }
    st.recv = null;
    if (ev.how === 'trap') { const r = row(A.recvLost, tag(ev.team), () => [0, 0]); r[0]++; st.recv = { team: ev.team, t: playLocal, tag: tag(ev.team) }; }
    if (restart) { endSeg(); st.poss = ev.team; startSeg(ev.team); st.rel = null; return; }
    if (st.poss === -1) { st.poss = ev.team; startSeg(ev.team); st.rel = null; return; }
    if (ev.team !== st.poss) {
      const c = classify(ev, stealHow);
      A.cause[c] = (A.cause[c] || 0) + 1;
      const bk = budgetOf(c); A.budget[bk] = (A.budget[bk] || 0) + 1;
      endSeg(); st.poss = ev.team; startSeg(ev.team);
    }
    st.rel = null;
  }

  function tick(intent) {
    const changes = []; let stealHow = null; let trapSpeed = 0;
    for (const ev of match.events) {
      switch (ev.type) {
        case 'hit': if (ev.hadBall) st.hit = { source: ev.source, kind: ev.kind, tick: match.simTick }; break;
        case 'knockdown': A.kd++; break;
        case 'loose': st.rel = { type: 'loose', cause: ev.cause, hit: st.hit && st.hit.tick === match.simTick ? st.hit : null }; break;
        case 'kick': {
          if (ev.kind === 'slide') break;
          const p = P[ev.by];
          if (st.pend && st.pend.team !== p.team) resolve('deflect-kick');
          if (st.poss !== -1 && p.team !== st.poss) { if (st.rel) st.rel.oppKick = st.rel.oppKick || ev.kind; else st.rel = { type: 'oppkick', oppKick: ev.kind }; break; }
          st.rel = { type: 'kick', kind: ev.kind, by: ev.by, pass: null, shot: false };
          break;
        }
        case 'pass': {
          const p = P[ev.by];
          const len = hyp(ev.tx - ev.x, ev.tz - ev.z);
          if (st.rel && st.rel.type === 'kick' && st.rel.by === ev.by) st.rel.pass = ev.kind;
          if (st.pend) resolve('void');
          const r = ev.to >= 0 ? P[ev.to] : null;
          const t = passTag(p);
          st.pend = { team: p.team, by: p.id, to: ev.to, kind: ev.kind, len, tag: t, short: (ev.kind === 'ground' || ev.kind === 'firm') && len < SHORT, kx: ev.x, kz: ev.z, rx: r ? r.x : null, rz: r ? r.z : null };
          if (t === 'human' && intent && intent.tick >= match.simTick - 20) { A.aim[0]++; if (intent.to === ev.to) A.aim[1]++; }
          break;
        }
        case 'shot': if (st.rel && st.rel.type === 'kick' && st.rel.by === ev.by) st.rel.shot = true; A.shots[ev.team]++; if (st.pend) resolve('void'); break;
        case 'special': if (ev.phase === 'release' && (ev.kind === 'shot' || ev.kind === 'ultimate')) st.rel = { type: 'special' }; break;
        case 'ballBody': { const v = P[ev.victim]; if (st.rel && st.rel.type === 'kick' && P[st.rel.by].team !== v.team) st.rel.oppBody = true; if (st.pend && st.pend.team !== v.team) resolve('block'); break; }
        case 'save': case 'parry': if (st.rel && st.rel.type === 'kick') st.rel.saved = true; break;
        case 'goal': A.goals[ev.team]++; break;
        case 'steal': stealHow = ev.how; break;
        case 'trap': trapSpeed = ev.speed; break;
        case 'possession': changes.push(ev); break;
        default: break;
      }
    }
    for (const ev of changes) onPossession(ev, stealHow, trapSpeed);
    if (match.phase === 'play') {
      playLocal++;
      const b = match.ball;
      if ((b.mode === 'owned' || b.mode === 'held') && b.owner >= 0) A.own[P[b.owner].team]++;
    }
    prevCtrl[0] = match.teams[0].ctrl; prevCtrl[1] = match.teams[1].ctrl;
  }
  function done() { endSeg(); A.play += playLocal; playLocal = 0; }
  return { tick, done };
}

// ── 사람 봇 ────────────────────────────────────────────────────────────────────

/** kind: key | smart | calm | gate | idle | none. cmd(match) → 이 틱의 입력. cmd.intent = 마지막으로 노린 동료 { tick, to }. */
function makeBot(kind, seed, B, team) {
  const key8 = kind === 'key';
  const calm = kind === 'calm' || kind === 'gate';
  const gate = kind === 'gate';
  let s = (seed * 2654435761) >>> 0 || 1;
  const rnd = () => { s ^= s << 13; s >>>= 0; s ^= s >>> 17; s ^= s << 5; s >>>= 0; return s / 4294967296; };
  const L = B.field.halfLength;
  const st = { has: 0, passAt: 0, charge: 0, chargeLen: 42, tackleCd: 0, passHold: 0, pdx: 0, pdz: 0, last: -1 };
  const open = (m, o2) => { let best = 1e9; for (const o of m.players) { if (o.team === o2.team || o.state === 'out') continue; const d = hyp(o.x - o2.x, o.z - o2.z); if (d < best) best = d; } return best; };
  function laneClear(m, p, t) {
    const dx = t.x - p.x; const dz = t.z - p.z; const d = hyp(dx, dz) || 1e-6;
    for (const o of m.players) {
      if (o.team === p.team || o.state === 'out') continue;
      const along = ((o.x - p.x) * dx + (o.z - p.z) * dz) / d;
      if (along < 0.5 || along > d - 0.5) continue;
      if (Math.abs((o.x - p.x) * dz - (o.z - p.z) * dx) / d < 1.3) return false;
    }
    return true;
  }
  function dynClear(m, p, t) {
    const dx = t.x - p.x; const dz = t.z - p.z; const d = hyp(dx, dz) || 1e-6;
    for (const o of m.players) {
      if (o.team === p.team || o.state === 'out') continue;
      for (let a = 0.8; a < d - 0.8; a += 0.8) {
        const lx = p.x + dx * a / d; const lz = p.z + dz * a / d;
        if (0.12 + Math.max(0, hyp(o.x - lx, o.z - lz) - 1.3) / 7 <= 0.1 + a / 12) return false;
      }
    }
    return true;
  }
  const clear = (m, p, t) => (gate ? dynClear(m, p, t) : laneClear(m, p, t));
  function bestMate(m, p, dir) {
    let best = null; let bs = -1e9;
    for (const t of m.players) {
      if (t.team !== p.team || t.id === p.id || t.isGK || DOWNS.has(t.state)) continue;
      const d = hyp(t.x - p.x, t.z - p.z);
      if (d < 5 || d > 26) continue;
      const prog = (t.x - p.x) * dir;
      if (prog < -6) continue;
      const sc = Math.min(open(m, t), 6) + 0.15 * prog + (clear(m, p, t) ? 3 : -3) - 0.03 * d;
      if (sc > bs) { bs = sc; best = t; }
    }
    return best;
  }
  function out(c) {
    if (!key8) return c;
    const m = hyp(c.mx, c.mz);
    if (m < 0.2) { c.mx = 0; c.mz = 0; return c; }
    const kx = c.mx / m > 0.38 ? 1 : c.mx / m < -0.38 ? -1 : 0; const kz = c.mz / m > 0.38 ? 1 : c.mz / m < -0.38 ? -1 : 0;
    const l = hyp(kx, kz) || 1; c.mx = kx / l; c.mz = kz / l;
    return c;
  }
  function cmd(m) {
    const c = { ...N };
    const T = m.teams[team];
    if (m.phase !== 'play') { st.charge = 0; st.passHold = 0; return c; }
    if (kind === 'none' || T.ctrl < 0) return c;
    const p = m.players[T.ctrl];
    const b = m.ball;
    const dir = T.dir;
    const own = (b.mode === 'owned' || b.mode === 'held') && b.owner >= 0 ? m.players[b.owner] : null;
    if (st.tackleCd > 0) st.tackleCd--;
    if (st.charge > 0) {
      st.charge++;
      const gz = Math.sign(-p.z || 1) * 1.9;
      const ux = L * dir - p.x; const uz = gz - p.z; const ul = hyp(ux, uz) || 1;
      c.mx = ux / ul; c.mz = uz / ul; c.b = st.charge <= st.chargeLen;
      if (st.charge > st.chargeLen + 2 || (!p.hasBall && st.charge > st.chargeLen)) st.charge = 0;
      return out(c);
    }
    if (st.passHold > 0) { st.passHold--; c.a = st.passHold > 0; c.mx = st.pdx; c.mz = st.pdz; return out(c); }
    if (own && own.id === p.id) {
      if (st.last !== p.id) { st.has = 0; st.last = p.id; st.passAt = 50 + Math.floor(rnd() * 70); }
      st.has++;
      if (kind === 'idle' || p.isGK) return c;
      const dGoal = hyp(L * dir - p.x, p.z);
      let nd = 1e9; let no = null;
      for (const o of m.players) { if (o.team === p.team || o.state === 'out' || o.isGK) continue; const d = hyp(o.x - p.x, o.z - p.z); if (d < nd) { nd = d; no = o; } }
      if (dGoal < 15 && Math.abs(p.z) < 9 && p.x * dir > 0) { st.charge = 1; st.chargeLen = 38 + Math.floor(rnd() * 9); c.b = true; c.mx = dir; return out(c); }
      let want = (nd < 2.5 && st.has > 8) || st.has >= st.passAt;
      let t = null;
      if (calm && st.has > 6) {
        t = bestMate(m, p, dir);
        if (t && clear(m, p, t) && open(m, t) >= 3 && (t.x - p.x) * dir > -2 && (nd < 4.5 || st.has >= st.passAt)) want = true;
        else if (gate) want = false;
        else if (!(nd < 2.0 && st.has > 8)) want = st.has >= st.passAt + 60;
      }
      if (want) {
        if (!t) t = bestMate(m, p, dir);
        if (t) {
          const ux = t.x - p.x; const uz = t.z - p.z; const ul = hyp(ux, uz) || 1;
          st.pdx = ux / ul; st.pdz = uz / ul;
          cmd.intent = { tick: m.simTick, to: t.id };
          st.passHold = ul > 18 ? 16 : 3;
          c.a = true; c.mx = st.pdx; c.mz = st.pdz; st.passHold--;
          st.last = -1;
          return out(c);
        }
      }
      let mx = dir; let mz = -p.z * 0.04;
      if (no && nd < 5 && (no.x - p.x) * dir > -0.5) mz += (no.z - p.z > 0 ? -1 : 1) * 0.7 * (5 - nd) / 5;
      const ml = hyp(mx, mz) || 1; c.mx = mx / ml; c.mz = mz / ml;
      c.sprint = nd > 4;
      return out(c);
    }
    st.last = -1;
    let tx = b.x; let tz = b.z;
    if (own && own.team !== team) {
      const ux = -L * dir - own.x; const uz = -own.z; const ul = hyp(ux, uz) || 1;
      tx = own.x + ux / ul; tz = own.z + uz / ul;
    }
    const dx = tx - p.x; const dz = tz - p.z; const d = hyp(dx, dz);
    if (d > 0.3) { c.mx = dx / d; c.mz = dz / d; }
    c.sprint = d > 5;
    if (own && own.team !== team && !own.isGK && st.tackleCd === 0) {
      const dc = hyp(own.x - p.x, own.z - p.z);
      // classic: B = 슬라이딩, 달리며 A = 어깨치기, 서서 A = 타격.  football(key): lob = 슬라이딩, 달리며 B = 어깨치기, 서서 B = 타격
      if (dc < 2.4 && dc > 1.0 && rnd() < 0.05) { if (key8) c.lob = true; else c.b = true; c.mx = (b.x - p.x) / (dc || 1); c.mz = (b.z - p.z) / (dc || 1); st.tackleCd = 80; }
      else if (dc < 3.0 && p.speed > 5.5 && rnd() < 0.03) { if (key8) c.b = true; else c.a = true; c.sprint = true; st.tackleCd = 80; }
      else if (dc < 1.3 && rnd() < 0.02) { if (key8) c.b = true; else c.a = true; c.sprint = false; st.tackleCd = 50; }
    }
    return out(c);
  }
  cmd.intent = null;
  return cmd;
}

// ── 경기 돌리기 ────────────────────────────────────────────────────────────────

function pairing(i, o, lists) {
  const T = lists.teams; const n = T.length;
  const home = T[i % n];
  let away = T[(3 * i + 1) % n];
  if (away === home && n > 1) away = T[(3 * i + 2) % n];
  return { home, away, pitch: lists.pitches[i % lists.pitches.length], seed: o.seed + i, halfSeconds: o.half, headless: true, options: { hazards: o.hazards } };
}

function runBlock(G, o, lists, kind, n, pool = [0]) {
  const A = newAgg();
  let errors = 0;
  for (const off of pool) for (let i = 0; i < n; i++) {
    const cfg = pairing(i, off ? { ...o, seed: o.seed + off } : o, lists);
    const human = kind !== 'ai';
    if (human) { cfg.humans = [{ team: 0, device: 'script' }]; cfg.difficulty = 'normal'; cfg.options.autoSwitch = 'assist'; cfg.seed = o.seed + off + 500 + i; } else { cfg.humans = []; cfg.difficulty = lists.diff === 'all' ? 'normal' : lists.diff.slice(); }
    try {
      const m = G.sim.createMatch(cfg);
      if (kind === 'key') m.cfg.controlScheme = 'football';   // 부록 B.5 의 기본 조작 (A = 패스 · 길게 = 센 패스, B = 슛 · 타격, lob = 슬라이딩)
      const bot = human ? makeBot(kind, cfg.seed, G.B, 0) : null;
      const tr = makeTracker(m, A, (t) => (human && t === 0 ? 'human' : 'ai'));
      const inp = [N];
      for (let t = 0; t < 60000 && m.phase !== 'ended'; t++) {
        if (bot) inp[0] = bot(m);
        G.sim.step(m, human ? inp : []);
        tr.tick(bot ? bot.intent : null);
      }
      tr.done();
    } catch (e) { errors++; if (errors === 1) A.error = String(e && e.stack || e); }
  }
  A.errors = errors; A.n = n * pool.length;
  return A;
}

function passLine(A, k) {
  const r = A.pass[k];
  if (!r || !r.n) return `${k} 패스 0`;
  const kinds = Object.entries(r.kinds).map(([kk, v]) => `${kk} ${v[1]}/${v[0]}`).join(' · ');
  const fails = Object.entries(r.fail).map(([kk, v]) => `${kk} ${v}`).join(' · ');
  return `${k}: ${pct(r.ok / r.n)} (${r.ok}/${r.n}) · 짧은 땅볼 ${pct(r.sgOk / Math.max(1, r.sg))} (${r.sgOk}/${r.sg}) · ${kinds} · 실패 ${fails || '-'}`;
}

function segLine(A, k) {
  const r = A.seg[k];
  if (!r || !r.dur.length) return `${k} 소유 0`;
  return `${k}: 소유 ${r.dur.length}번 · 지속 p50 ${fmt(q(r.dur, 0.5))}s p90 ${fmt(q(r.dur, 0.9))}s · 패스 평균 ${fmt(mean(r.passes))} · 3번 이상 ${pct(r.n3 / r.dur.length)} (1초 넘는 소유 가운데 ${pct(r.n3Long / Math.max(1, r.nLong))})`;
}

const inR = (v, lo, hi) => Number.isFinite(v) && v >= lo && v <= hi;

function reportAI(ctx, A, size) {
  const mins = A.play / 3600;
  const per = (n) => n / Math.max(1e-9, mins);
  const off = per(A.official); const kd = per(A.kd);
  ctx.note(`AI 대 AI ${A.n}판 (${size}) · 플레이 ${fmt(mins, 1)}분 · 골 ${fmt((A.goals[0] + A.goals[1]) / A.n)} / 판 · 슛 ${fmt((A.shots[0] + A.shots[1]) / A.n, 1)} / 판`);
  ctx.check('official', inR(off, 4, 7) ? 'PASS' : 'WARN', Number(fmt(off, 3)), [4, 7], `공식 바뀜 ${fmt(off)} / 분 (목표 4–7 — AI 쪽 몫은 A 단계)`);
  if (inR(off, 4, 7) && !inR(off, 4.5, 6)) ctx.check('official.centre', 'WARN', Number(fmt(off, 3)), [4.5, 6], `공식 바뀜 ${fmt(off)} — 가운데 목표 4.5–6.0 밖`);
  ctx.check('knockdowns', inR(kd, 4, 6) ? 'PASS' : 'WARN', Number(fmt(kd, 3)), [4, 6], `넉다운 ${fmt(kd)} / 분 (목표 4–6 — AI 가 싸움을 거는 횟수는 A 단계)`);
  ctx.note('원인별 (공식 바뀜 / 분) — 2.2절의 칸');
  for (const [k, name, lo, hi] of BUDGET) {
    const v = per(A.budget[k] || 0);
    const ok = v <= hi + 1e-9 && (k !== 'fight' && k !== 'end' ? true : v >= lo - 1e-9);
    const parts = Object.entries(A.cause).filter(([c]) => budgetOf(c) === k).sort((a, b) => b[1] - a[1]).slice(0, 6).map(([c, n]) => `${c} ${fmt(per(n))}`).join(' · ');
    ctx.check(`budget.${k}`, ok ? 'PASS' : 'WARN', Number(fmt(v, 3)), [lo, hi], `  ${name} ${fmt(v)} (목표 ${lo ? `${lo}–${hi}` : `≤ ${hi}`}) — ${parts || '-'}`);
  }
  const r = A.pass.ai || passRow();
  const pc = r.ok / Math.max(1, r.n);
  ctx.check('pass.ai', inR(pc, 0.75, 0.86) ? 'PASS' : 'WARN', Number(fmt(pc, 4)), [0.75, 0.86], `AI 패스 성공 ${pct(pc)} (목표 75–86%, A 단계) — ${passLine(A, 'ai')}`);
  const sg = A.seg.ai || segRow();
  const pp = mean(sg.passes);
  ctx.check('passesPerPoss.ai', inR(pp, 2.2, 3.8) ? 'PASS' : 'WARN', Number(fmt(pp, 3)), [2.2, 3.8], `AI ${segLine(A, 'ai')} (공 가진 동안 패스 목표 2.2–3.8, A 단계)`);
  const lost = A.recvLost.ai || [0, 0];
  ctx.note(`받은 뒤 1초 안에 잃음 ${pct(lost[1] / Math.max(1, lost[0]))} (${lost[1]}/${lost[0]})`);
  arrival(ctx, A, 'ai', false);
  return { pc };
}

// 부록 B.2 의 5–9 는 arriveSpeed 5.5 · arriveFar 6.5 에 맞춘 범위다. PLAY3 2.1 이 둘을 1.5 씩 올렸으므로(7.0 · 8.0) 범위도 같이 1.5 옮긴다
const ARRIVE_BAND = [6.5, 10.5];
function arrival(ctx, A, name, gate) {
  if (!A.arrive.length) return;
  const m = mean(A.arrive); const w = A.arriveWS / Math.max(1e-9, A.arriveW);
  const [lo, hi] = ARRIVE_BAND;
  const ok = inR(m, lo, hi) && inR(w, lo, hi);
  ctx.check(`arrive.${name}`, ok ? 'PASS' : gate ? 'FAIL' : 'WARN', Number(fmt(w, 3)), [lo, hi], `땅볼 패스 도착 빠르기 (${name}) 평균 ${fmt(m)} · 거리 가중 ${fmt(w)} m/s · p10 ${fmt(q(A.arrive, 0.1))} p90 ${fmt(q(A.arrive, 0.9))} (목표 ${lo}–${hi}, n ${A.arrive.length})${A.arriveFirm.length ? ` · 센 패스(firm) 평균 ${fmt(mean(A.arriveFirm))} (n ${A.arriveFirm.length})` : ''}`);
  if (A.meet.length) {
    const away = A.meet.filter((v) => v < -0.3).length / A.meet.length;
    ctx.check(`meet.${name}`, mean(A.meet) >= 0.3 && away <= 0.1 ? 'PASS' : gate ? 'FAIL' : 'WARN', Number(fmt(mean(A.meet), 3)), null, `받는 선수의 마중 (${name}) 평균 ${fmt(mean(A.meet))} m · p50 ${fmt(q(A.meet, 0.5))} · p90 ${fmt(q(A.meet, 0.9))} · 공에서 멀어짐(0.3 m 넘게) ${pct(away)} (n ${A.meet.length})`);
  }
}

function reportBot(ctx, kind, A, aiPc) {
  const share = A.own[0] / Math.max(1, A.own[0] + A.own[1]);
  const mins = A.play / 3600;
  ctx.note(`사람 봇 ${kind} ${A.n}판 · 점유 ${pct(share)} · 골 ${A.goals[0]}:${A.goals[1]} · 슛 ${A.shots[0]}:${A.shots[1]} · 공식 바뀜 ${fmt(A.official / Math.max(1e-9, mins))} / 분 · 넉다운 ${fmt(A.kd / Math.max(1e-9, mins))} / 분`);
  if (A.errors) ctx.check(`${kind}.errors`, 'FAIL', A.errors, 0, `사람 봇 ${kind}: 예외 ${A.errors}판 — ${A.error}`);
  const h = A.pass.human || passRow();
  const sg = A.seg.human || segRow();
  if (kind === 'idle') { ctx.check('idle.share', share <= 0.45 ? 'PASS' : 'WARN', Number(fmt(share, 3)), 0.45, `idle 봇 점유 ${pct(share)} (목표 ≤ 45%, A 단계 2.8절)`); return; }
  if (kind === 'none') {
    ctx.check('none.share', share <= 0.40 ? 'PASS' : 'WARN', Number(fmt(share, 3)), 0.40, `none 팀 점유 ${pct(share)} (목표 ≤ 40%, A 단계 2.8절)`);
    const p50 = q(sg.dur, 0.5); const p90 = q(sg.dur, 0.9);
    // PLAY3 명세 3.1 의 G-I1 · 3.3: 가운데 6초 · 90% 12초를 넘으면 실패. 90% 10초는 다음 목표
    ctx.check('none.loss', !(p50 <= 6 && p90 <= 12) ? 'FAIL' : p90 <= 10 ? 'PASS' : 'WARN', Number(fmt(p50, 2)), 6, `입력 없는 팀 공 잃기 중앙값 ${fmt(p50)}s · p90 ${fmt(p90)}s (G-I1: ≤ 6 · ≤ 12, 목표 p90 ≤ 10)`);
    return;
  }
  ctx.note(`  ${passLine(A, 'human')}`);
  if (A.pass.mate) ctx.note(`  ${passLine(A, 'mate')} (사람 팀의 AI 동료)`);
  ctx.note(`  ${segLine(A, 'human')}`);
  if (A.aim[0]) ctx.note(`  노린 동료에게 간 패스 ${pct(A.aim[1] / A.aim[0])} (${A.aim[1]}/${A.aim[0]})`);
  const lost = A.recvLost.human || [0, 0];
  ctx.note(`  받은 뒤 1초 안에 잃음 ${pct(lost[1] / Math.max(1, lost[0]))} (${lost[1]}/${lost[0]})`);
  const pc = h.ok / Math.max(1, h.n);
  const sgc = h.sgOk / Math.max(1, h.sg);
  const c3 = sg.n3Long / Math.max(1, sg.nLong);
  const p50 = q(sg.dur, 0.5);
  if (kind === 'key') {
    ctx.check('B2.shortGround', sgc >= 0.80 ? 'PASS' : 'FAIL', Number(fmt(sgc, 4)), 0.80, `[B.2] key 봇 짧은 땅볼 패스 성공 ${pct(sgc)} (${h.sgOk}/${h.sg}, 목표 ≥ 80%)`);
    ctx.check('B2.chain3', c3 >= 0.35 ? 'PASS' : 'FAIL', Number(fmt(c3, 4)), 0.35, `[B.2] key 봇 3번 이상 이어진 패스가 있는 소유 ${pct(c3)} (${sg.n3Long}/${sg.nLong}, 1초 넘는 소유 기준 — 전체 기준 ${pct(sg.n3 / Math.max(1, sg.dur.length))}, 목표 ≥ 35%)`);
    ctx.check('B2.possP50', p50 >= 3.5 ? 'PASS' : 'FAIL', Number(fmt(p50, 3)), 3.5, `[B.2] key 봇 소유 지속 p50 ${fmt(p50)}s (목표 ≥ 3.5초)`);
    arrival(ctx, A, 'key', true);
  } else {
    if (kind === 'smart') {
      ctx.check('pass.smart', inR(pc, 0.72, 0.84) ? 'PASS' : 'WARN', Number(fmt(pc, 4)), [0.72, 0.84], `사람 smart 패스 성공 ${pct(pc)} (목표 72–84%)`);
      if (Number.isFinite(aiPc)) ctx.check('pass.gap', Math.abs(aiPc - pc) <= 0.08 ? 'PASS' : 'WARN', Number(fmt(Math.abs(aiPc - pc), 4)), 0.08, `AI 와 사람 smart 의 패스 성공 차 ${fmt(Math.abs(aiPc - pc) * 100, 1)}%p (목표 ≤ 8)`);
      const pp = mean(sg.passes);
      ctx.check('passesPerPoss.smart', inR(pp, 1.8, 3.5) ? 'PASS' : 'WARN', Number(fmt(pp, 3)), [1.8, 3.5], `사람 smart 공 가진 동안 패스 ${fmt(pp)} (목표 1.8–3.5)`);
    }
    ctx.check(`${kind}.summary`, 'INFO', Number(fmt(sgc, 4)), null, `${kind}: 짧은 땅볼 ${pct(sgc)} · 3번 이상 ${pct(c3)} · 소유 p50 ${fmt(p50)}s`);
  }
}

// ── 시나리오 PR1–PR5 ───────────────────────────────────────────────────────────

function labs(ctx, G) {
  const { B, makeSim, FallbackAI } = G;
  const F = B.field; const L = F.halfLength; const W = F.halfWidth; const R = B.ball.radius;
  const IdleAI = Object.freeze({
    initAI: FallbackAI.initAI,
    thinkAI(match) { for (const p of match.players) { if (p.ctrl !== -1) continue; const c = p.cmd; c.mx = 0; c.mz = 0; c.a = false; c.b = false; c.c = false; c.s = false; c.ult = false; c.sprint = false; c.switch = false; c.gk = null; } },
    aiClashMash: FallbackAI.aiClashMash, aiGkSpecial: FallbackAI.aiGkSpecial,
  });
  const sim = makeSim({ ai: IdleAI, specials: ctx.sims.specials });
  const place = (m, id, x, z, yaw = 0) => sim.debugScenario(m, { type: 'place', player: id, x, z, yaw });
  /** 사람 = humanTeam 의 선수 (id 2 또는 7). 나머지는 구석. */
  function lab(seed, humanTeam = 0) {
    const m = sim.createMatch({ home: 'kor', away: 'fra', pitch: 'grass', seed, headless: true, debug: true, humans: [{ team: humanTeam, device: 'script' }], options: { hazards: false, autoSwitch: 'off' } });
    for (let i = 0; i < 800 && m.phase !== 'play'; i++) sim.step(m, [N]);
    for (const p of m.players) place(m, p.id, p.team === 0 ? -L + 1 + 1.3 * (p.id % 5) : L - 1 - 1.3 * (p.id % 5), p.team === 0 ? W - 1.2 : -(W - 1.2));
    sim.debugScenario(m, { type: 'ball', x: 0, y: R, z: -5, vx: 0, vy: 0, vz: 0 });
    sim.step(m, [N]);
    return m;
  }
  const step = (m, inp) => { m.ball.noTouch = 0; sim.step(m, [inp || N]); };
  const has = (m, type) => m.events.find((e) => e.type === type);
  const PRT = B.dribble.protect; const SHD = B.dribble.shield;
  if (!PRT || !SHD) { ctx.check('PR', 'FAIL', null, null, 'PR1–PR5: BALANCE.dribble.protect · shield 가 없음 (2.3 · 2.4절 미구현)'); return; }

  // PR1: 깨끗한 받기 → 보호. 보호 중에는 노출된 공이어도 찌르기가 없다(앞 · 뒤 모두). 보호가 끝나면 노출된 공은 바로 뺏긴다.
  {
    let protGot = 0; let stolenIn = 0; let stolenAfter = 0; const n = 6;
    for (let sd = 1; sd <= n; sd++) {
      for (const side of [1, -1]) {
        const m = lab(sd);
        place(m, 2, -6, 0, Math.PI / 2); place(m, 3, 2, 0, -Math.PI / 2);
        sim.debugScenario(m, { type: 'give', player: 2 });
        for (let i = 0; i < 20; i++) step(m);
        step(m, { ...N, mx: 1, a: true }); step(m, { ...N, mx: 1 });
        let got = -1;
        for (let i = 0; i < 120 && got < 0; i++) { step(m); if (m.ball.owner === 3) got = i; }
        const r = m.players[3];
        if (got < 0 || !(r.protect > 0)) continue;
        protGot++;
        // 수비를 공 옆(받는 선수의 앞 · 뒤)에 세우고 공을 노출시킨다
        let lost = false;
        const until = r.protect;
        for (let i = 0; i < until - 1; i++) {
          place(m, 7, m.ball.x + 0.5 * side, m.ball.z + 0.45, 0);
          m.ball.exposed = Math.max(m.ball.exposed, 2);
          step(m);
          if (m.ball.owner !== 3) { lost = true; break; }
        }
        if (lost) { stolenIn++; continue; }
        for (let i = 0; i < 40; i++) {
          place(m, 7, m.ball.x + 0.5 * Math.sign(Math.sin(r.yaw) || 1), m.ball.z + 0.3 * Math.sign(Math.cos(r.yaw) || 1), 0);
          m.ball.exposed = Math.max(m.ball.exposed, 2);
          step(m);
          if (m.ball.owner === 7) { stolenAfter++; break; }
        }
      }
    }
    const ok = protGot === n * 2 && stolenIn === 0 && stolenAfter >= n;
    ctx.check('PR1', ok ? 'PASS' : 'FAIL', stolenIn, 0, `PR1 받기 보호: 깨끗한 받기 ${protGot}/${n * 2} 에 보호 · 보호 중 노출된 공 찌르기 성공 ${stolenIn} (목표 0) · 보호가 끝난 뒤 ${stolenAfter}/${protGot} (≥ ${n})`);
  }

  // PR2: 보호 중 슬라이딩 — 몸 정면(±frontArc)에서 오면 공을 따낸다(깨끗한 탈취 또는 차 냄), 옆 · 뒤에서 오면 공을 따내지 못한다(몸에 맞으면 공이 흐른다).
  {
    const run = (deg, seed) => {
      const m = lab(seed, 1);
      const c = m.players[2]; const d = m.players[7];
      place(m, 2, 0, 0, Math.PI / 2);
      sim.debugScenario(m, { type: 'give', player: 2 });
      for (let i = 0; i < 25; i++) step(m);
      const a = deg * Math.PI / 180;
      const fx = Math.cos(a); const fz = Math.sin(a);     // 공 가진 선수의 몸 방향(+x) 기준 deg
      place(m, 7, c.x + fx * 2.6, c.z + fz * 2.6, Math.atan2(-fx, -fz));
      step(m);
      c.protect = PRT.ticks;
      const res = { clean: 0, ball: 0, player: 0, loose: 0, owner: -1 };
      step(m, { ...N, mx: -fx, mz: -fz, b: true });
      for (let i = 0; i < 70; i++) {
        c.protect = Math.max(c.protect, 2);
        step(m, { ...N, mx: -fx, mz: -fz });
        for (const e of m.events) { if (e.type === 'tackle' && res[e.result] !== undefined) res[e.result]++; if (e.type === 'loose') res.loose++; }
      }
      res.owner = m.ball.owner; res.d = d.id;
      return res;
    };
    let frontWin = 0; let sideClean = 0; let sideBall = 0; let sideHit = 0; const n = 10;
    for (let sd = 1; sd <= n; sd++) {
      const f = run(0, sd); if (f.clean + f.ball > 0) frontWin++;
      for (const deg of [100, 180]) { const s2 = run(deg, sd); sideClean += s2.clean; sideBall += s2.ball; sideHit += s2.player; }
    }
    const ok = frontWin >= n - 2 && sideClean === 0 && sideBall === 0 && sideHit >= n;
    ctx.check('PR2', ok ? 'PASS' : 'FAIL', frontWin, n, `PR2 보호 중 슬라이딩: 정면 ${frontWin}/${n} 이 공을 따냄 · 옆(100°) · 뒤(180°) ${n * 2}번 가운데 깨끗한 탈취 ${sideClean} · 공 차 냄 ${sideBall} (목표 0 · 0) · 몸에 맞음 ${sideHit}`);
  }

  // PR3: 3 m 앞의 수비 위로 띄워 넘기는 패스 (dink)
  {
    let lobbed = 0; let over = 0; let done = 0; let minY = 9; const n = 6;
    const DKX = -0.45;
    for (let sd = 1; sd <= n; sd++) {
      const m = lab(sd);
      // 수비는 공(차는 선수 0.5 m 앞)에서 3 m 앞 — 공에서 trap.intercept.nearKicker.radius 안의 수비는 이 패스를 건드리지 못하므로 띄우지 않는다
      place(m, 2, -4, 0, Math.PI / 2); place(m, 3, 7, 0, -Math.PI / 2); place(m, 7, DKX, 0.15, -Math.PI / 2);
      sim.debugScenario(m, { type: 'give', player: 2 });
      for (let i = 0; i < 20; i++) step(m);
      step(m, { ...N, mx: 1, a: true }); step(m, { ...N, mx: 1 });
      let yAt = null; let blocked = false;
      for (let i = 0; i < 150; i++) {
        const px = m.ball.x;
        step(m);
        const pe = has(m, 'pass'); if (pe && (pe.kind === 'lob' || pe.style === 'dink')) lobbed++;
        if (has(m, 'ballBody') || m.ball.owner === 7) blocked = true;
        if (yAt === null && px < DKX && m.ball.x >= DKX) yAt = m.ball.y;
        if (m.ball.owner === 3) { done++; break; }
      }
      if (yAt !== null && !blocked && yAt >= B.pass.dink.clearY - 0.15) over++;
      if (yAt !== null) minY = Math.min(minY, yAt);
    }
    ctx.check('PR3', lobbed === n && over === n && done >= n - 1 ? 'PASS' : 'FAIL', over, n, `PR3 띄워 넘기는 패스: 로빙으로 바뀜 ${lobbed}/${n} · 수비 위로 지나감 ${over}/${n} (수비 자리의 공 높이 최저 ${fmt(minY)} m, 기준 ${B.pass.dink.clearY}) · 동료가 받음 ${done}/${n}`);
  }

  // PR4: 크로스 구역에서 길게 누름 + 스틱이 골문 쪽 → 언제나 크로스 (상자 밖 동료를 똑바로 가리켜도 · 상자 안에 동료가 없어도)
  {
    const CR = B.pass.cross;
    const cases = [['골문 쪽 · 상자 안 동료', L - 4.5, 0, 0.9, -0.44], ['골라인 쪽(→) · 상자 밖 동료가 스틱 위', L - 2, W - 2.5, 1, 0], ['상자 가운데 쪽 · 동료 없음', -L + 3, -W + 2, 0.5, -0.87]];
    let ok = 0; const got = [];
    for (const [name, mx3, mz3, sx, sz] of cases) {
      const m = lab(3);
      const x0 = CR.zone.minX + 4; const z0 = Math.max(CR.zone.minAbsZ + 1.5, W - 4);
      place(m, 2, x0, z0, Math.PI / 2); place(m, 3, mx3, mz3, 0);
      sim.debugScenario(m, { type: 'give', player: 2 });
      for (let i = 0; i < 20; i++) step(m);
      const sl = hyp(sx, sz);
      for (let i = 0; i < 16; i++) step(m, { ...N, mx: sx / sl, mz: sz / sl, a: true });
      let kind = '-';
      for (let i = 0; i < 30; i++) { step(m, { ...N, mx: sx / sl, mz: sz / sl }); const pe = has(m, 'pass'); if (pe) { kind = pe.kind; break; } }
      got.push(`${name} → ${kind}`);
      if (kind === 'cross') ok++;
    }
    ctx.check('PR4', ok === cases.length ? 'PASS' : 'FAIL', ok, cases.length, `PR4 크로스 구역 길게 누름: ${got.join(' · ')}`);
  }

  // PR5: 버티기 자세(서 있음) — 뒤쪽 180° 의 수비는 다툼으로 뺏지 못한다. 달리면(120°) 같은 자리의 수비가 뺏을 수 있다 · 앞의 수비는 뺏는다.
  {
    const run = (deg, seed, ticks) => {
      const m = lab(seed);
      const c = m.players[2];
      place(m, 2, 0, 0, Math.PI / 2);
      sim.debugScenario(m, { type: 'give', player: 2 });
      for (let i = 0; i < 30; i++) step(m);
      const a = deg * Math.PI / 180;
      let shield = 0;
      for (let i = 0; i < ticks; i++) {
        place(m, 7, m.ball.x + Math.cos(a) * 0.62 - 0.36, m.ball.z + Math.sin(a) * 0.62, 0);
        m.players[7].reacq = 0;
        step(m);
        if (c.shield === 1) shield++;
        if (m.ball.owner !== 2) return { stolen: true, shield };
      }
      return { stolen: false, shield };
    };
    let back = 0; let front = 0; let sh = 0; const n = 6;
    for (let sd = 1; sd <= n; sd++) {
      const r1 = run(105, sd, 900); if (r1.stolen) back++; sh += r1.shield > 100 ? 1 : 0;
      if (run(180, sd, 300).stolen) back++;
      if (run(20, sd, 6000).stolen) front++;   // 정면 다툼 확률의 바닥(steal.contestMin 2% / 10틱 + 실패 뒤 beaten)에서도 거의 다 뺏기는 길이
    }
    ctx.check('PR5', back === 0 && sh === n && front >= n - 1 ? 'PASS' : 'FAIL', back, 0, `PR5 버티기 자세: 뒤쪽(105° · 180°)의 수비가 뺏음 ${back} (목표 0) · shield 칸 켜짐 ${sh}/${n} · 앞(20°)의 수비는 뺏음 ${front}/${n}`);
  }
}

// ── 본체 ───────────────────────────────────────────────────────────────────────

export async function run(opts, ctx) {
  const env = (typeof process !== 'undefined' && process.env) || {};
  const only = env.FB2_POSS ? env.FB2_POSS.split(',') : null;
  const want = (k) => !only || only.includes(k);
  const fitM = /^(\d+(?:\.\d+)?)x(\d+(?:\.\d+)?)$/.exec(env.FB2_FIELD || '');
  const u = (rel, tag = '') => pathToFileURL(join(ctx.root, rel)).href + tag;
  const data = await import(u('src/data/index.js'));
  const core = await import(u('src/sim/core.js'));
  const fb = await import(u('src/sim/fallback.js'));
  const G = { B: data.BALANCE, sim: ctx.sims.sim, makeSim: core.makeSim, FallbackAI: fb.FallbackAI };
  let size = `${2 * G.B.field.halfLength}×${2 * G.B.field.halfWidth}`;
  if (fitM) {
    if (!registered) { register('data:text/javascript,' + encodeURIComponent(HOOKS), { data: { src: pathToFileURL(join(ctx.root, 'src')).href + '/' } }); registered = true; }
    const tag = `?fit=${Number(fitM[1]) / 2}x${Number(fitM[2]) / 2}`;
    const d2 = await import(u('src/data/index.js', tag));
    await d2.loadData();
    const s2 = await import(u('src/sim/index.js', tag));
    G.B = d2.BALANCE; G.sim = s2;
    size = `${2 * G.B.field.halfLength}×${2 * G.B.field.halfWidth}`;
    ctx.note(`FB2_FIELD: 이 검사 안에서만 경기장 ${size} (파일은 그대로) — 부록 B.3 실험`);
  }
  const n = opts.matches;
  const nb = Math.max(2, Math.round(n / 3));
  let aiPc = NaN;
  if (want('ai')) {
    const A = runBlock(G, opts, ctx.lists, 'ai', n);
    if (A.errors) ctx.check('ai.errors', 'FAIL', A.errors, 0, `AI 대 AI: 예외 ${A.errors}판 — ${A.error}`);
    aiPc = reportAI(ctx, A, size).pc;
  }
  for (const kind of ['key', 'smart', 'calm', 'gate', 'idle', 'none']) {
    if (!want(kind)) continue;
    reportBot(ctx, kind, runBlock(G, opts, ctx.lists, kind, kind === 'key' ? Math.max(KEY_MIN, n) : nb, kind === 'key' ? KEY_POOL : undefined), aiPc);
  }
  if (want('lab') && !fitM) labs(ctx, G);
}

// 점검 스크립트(.work · scratch)가 같은 봇 · 지켜보기를 쓰도록 내보낸다
export { makeBot, makeTracker, newAgg, runBlock, N as NEUTRAL };
