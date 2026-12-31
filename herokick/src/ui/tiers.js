// src/ui/tiers.js — 알림 티어와 빈도 상한 · 칭찬 팝업 고르기 · 해설 열쇠 고르기 · 찬스 상태 (FEEL_SPEC F-16 · F-17 · F-18 · F-19). 담당 ui-hud.
//# allFunctionsCalledOnLoad
//
// 순수 함수만 둔다(DOM · 소리 · 시간 함수 없음). 시간은 match.tick(실제 틱)으로만 잰다 — 같은 사건 줄이면 같은 답.
// feelprobe sim 이 node 에서 noticeTier 를 불러 N1–N4 를 센다. 그림은 src/ui/notices.js 가 그린다.
//
//   noticeTier(ev, match, state)  → null | { tier 1…4, key, vars, team, side 'center'|'mine'|'theirs'|'hit', cls 'B'|'A'|'S', ticks, delay, … }
//     T1 가운데 크게 (골 · 자책골 · 골든골 · 경기 끝. '버저비터!' 는 시간이 다 된 뒤에 들어간 골의 아래 줄이다) · T2 위 가운데 (첫 킥오프 · 골든골 단계 · 맞대결 · GK 프롬프트)
//     T3 칭찬 팝업 (F-17: 사람 팀은 왼쪽, 상대는 오른쪽에 A 등급만) · T4 상황 알림 (탈취 · 경기장 경고 첫 번째 · 기력 부족)
//     수비 필살기의 결과(specialResult) · 필살 슛의 판정(clash{result} — verdict)은 T2 지만 자리가 따로다(side 'result' — 점수판 바로 아래). 기다리지도 밀리지도 않는다.
//     높은(같은) 티어가 떠 있으면 낮은 것은 대기열 1개에서 queueTicks 까지만 기다린다 → 더 기다려야 하면 null(버림), 아니면 delay.
//     state 를 주지 않으면 경기마다 하나씩 스스로 만든다. 두 번째 인자로 { match, humanTeam } 를 줘도 된다(feelprobe).
//   holdNotice(match, state)      → null | 같은 모양. '등지고 받았다!' 는 받은 틱이 아니라 40틱을 지킨 뒤의 말이라 사건이 없다 — notices.js 가 프레임마다 묻는다.
//   commentaryPick(ev, match, state) → null | { key, prio, interrupt, vars } — noticeTier 가 같은 사건을 먼저 본 뒤에 부른다.
//   CommentaryGate — 해설의 간격(전체 3.5초 · 같은 열쇠 20초 · 대기열 1개 0.8초 · 골 · 격돌은 끼어든다).
//   chanceLevel(match, team) → 0 | 1 | 2 (찬스 1 · 1대1) — 공 가진 선수의 자리 · 방향 · 상대 위치만 본다.

import { BALANCE, getSpecial, whoOf } from '../data/index.js';
import { BALANCE_HUD } from '../data/balance_hud.js';
import { RESULT_NOTICE, STEAL_NOTICE, STEAL_TEXT, resultLook, verdictLook, blockLook } from './cuelook.js';

const F = BALANCE_HUD;
const MG = (BALANCE.match && BALANCE.match.goal) || {};
const NT = F.notices || {};
const PR = F.praise || {};
const CM = F.commentary || {};
const TS = F.tension || {};
const TK = NT.ticks || { T1: 105, T2: 60, T3: 48, T4: 48 };
const QUEUE = NT.queueTicks ?? 48;

// 오버헤드 · 다이빙 헤딩 · 가위차기 · '아깝다!' 는 그 자리의 붓글씨가 말한다 (gfx/fx/feel.js AERIAL_WORD · near_miss). 여기서 또 내면 같은 말이 둘 겹친다
const AERIAL = { volley: 'banner.volley', header: 'banner.header' };
const STYLE = { curl: 'banner.curl', knuckle: 'banner.knuckle', chip: 'banner.chip' };
const DENY = { ki: 1, zone: 1, range: 1, calm: 1 };
// 내 슛이 빗나간 까닭 (사건 ballPost · nearMiss 의 why, POLISH_SPEC 5.2). mine 이 참일 때만: 컴퓨터가 찬 슛에 대고 고칠 것을 말하지 않는다
const WHY = { over: 'banner.why.over', tap: 'banner.why.tap', press: 'banner.why.press', far: 'banner.why.far', late: 'banner.why.late' };

/** 골키퍼 타이밍의 낱말인가 ('막아라!' · '완벽!' · '늦었다!' …) */
export const isGrade = (key) => typeof key === 'string' && (key.startsWith('banner.grade.') || key.startsWith('banner.prompt'));
/** 이 사건의 컷인이 화면을 덮으므로 골키퍼 타이밍의 낱말을 여기서 끝내야 하는가 (격돌의 시작 · 필살기 컷인) */
export const endsGrade = (ev) => (ev.type === 'clash' && ev.stage === 'start') || (ev.type === 'gkPrompt' && ev.stage === 'press') || (ev.type === 'special' && ev.phase === 'cutin' && ev.len > 0);

/** 사람 팀 번호 (없으면 −1). 둘 다 사람이면 앞 팀 */
export function humanTeamOf(match) {
  const T = match && match.teams;
  if (!T) return -1;
  for (let i = 0; i < T.length; i++) if (T[i] && T[i].human >= 0) return i;
  return -1;
}

/** 경기 하나의 알림 상태 (칭찬 · 연계 · 기록도 여기서 센다) */
export function newNoticeState(humanTeam = -1) {
  return {
    humanTeam,
    mine: humanTeam >= 0 ? humanTeam : 0,      // 왼쪽(내 편)으로 보이는 팀. 관전이면 홈 팀
    center: { tier: 0, until: -1 },
    side: [{ until: -1, cls: '', last: -1e9 }, { until: -1, cls: '', last: -1e9 }],
    anyLast: -1e9,
    bottom: { until: -1 },
    keyLast: Object.create(null),
    kickoffShown: Object.create(null),
    hazardSeen: Object.create(null),
    stealLast: -1e9,                           // 상대에게 빼앗겼다는 알림의 틱
    wonLast: -1e9,                             // 내가 따냈다는 알림의 틱
    winTick: -1e9,                             // 태클로 따낸 알림을 낸 틱 (같은 틱의 steal 은 같은 일이다)
    resultLast: Object.create(null),
    through: -1e9, cut: -1e9,                  // 맞대결에서 뚫었다고 · 돌파를 막았다고 말한 틱 (필살 돌파의 결과가 같은 말을 되풀이하지 않게)
    judged: { gk: -1, tick: -1e9 },            // 필살 슛의 판정을 이미 말한 골키퍼와 틱 (뒤따르는 save · specialResult 는 같은 일이다)
    grade: { tick: -1e9, team: -1, perfect: false },     // 골키퍼의 누름 등급 (맨손의 고리는 완벽하게 눌러도 여기서는 거짓: 그 고리의 말은 ring 이 고른다)
    ring: { gk: -1, tick: -1e9, bare: false, say: '' },      // 필살 슛 앞의 고리가 어떻게 끝났나: say = '' 누르지 않음 · 등급. 말은 공이 닿은 결과에서 한다
    whyLast: Object.create(null),              // 까닭마다 마지막으로 말한 틱
    hold: { id: -1, at: 0 },                   // 등지고 받은 선수와 물어볼 틱
    deniedLast: -1e9,
    styleSaid: false,                          // 상대의 색깔을 이 경기에서 말했는가
    chain: { team: -1, n: 0 },
    chainMax: [0, 0],
    regain: { team: -1, tick: -1e9, own: false },
    lastShot: { team: -1, by: -1, tick: -1e9, onTarget: false },
    goalsBy: Object.create(null),
    score: [0, 0],
    stats: [{ speed: 0, perfect: 0, superSaves: 0, chain: 0, goals: 0 }, { speed: 0, perfect: 0, superSaves: 0, chain: 0, goals: 0 }],
    bestKmh: 0,
    lastGoal: null,
  };
}

const SELF = new WeakMap();
function stateFor(match, humanTeam) {
  let s = SELF.get(match);
  if (!s) { s = newNoticeState(humanTeam); SELF.set(match, s); }
  return s;
}

function teamOf(match, id) {
  const p = match.players && match.players[id];
  return p ? p.team : -1;
}

const kmh = (v) => Math.round((Number(v) || 0) * 3.6);
/** 후반이 비긴 채 끝나 골든골로 이어지는가: 같은 틱에 휘슬(full)과 golden 0 이 함께 온다. 판정으로 끝난 뒤의 휘슬은 진짜 끝이다 */
export const goesOn = (m) => m.score[0] === m.score[1] && !(m.golden && m.golden.judged) && (m.period === 3 || !!(m.cfg && m.cfg.options && m.cfg.options.golden));

/** 이 골이 버저비터인가: 시계가 0:00 이 된 뒤에 들어갔다 (전반 · 후반). 슛이 나갈 때는 아직 모른다: 버저비터는 들어간 골의 이름이다 */
export const isBuzzer = (ev, match) => !ev.own && match.period !== 3 && !!match.clock && match.clock.limit > 0 && match.clock.ticks >= match.clock.limit;

/** 사건을 보고 연계 · 되찾기 · 슛 · 골 · 기록을 센다 (알림이 없어도 언제나) */
function observe(st, ev, match) {
  const tick = match.tick | 0;
  switch (ev.type) {
    case 'possession': {
      const ch = st.chain;
      if (ev.team !== ch.team) { ch.team = ev.team; ch.n = 0; }
      if (ev.player !== st.hold.id) st.hold.id = -1;
      if (ev.how !== 'kickoff' && ev.prevTeam !== ev.team && ev.team >= 0) {
        const p = match.players[ev.player];
        const dir = ev.team === 0 ? 1 : -1;
        st.regain.team = ev.team; st.regain.tick = tick; st.regain.own = !!p && p.x * dir < 0;
        st.regain.crossed = false;
      }
      break;
    }
    case 'kickoff': st.chain.team = -1; st.chain.n = 0; st.regain.team = -1; break;
    case 'trap': if (ev.press && st.humanTeam >= 0 && teamOf(match, ev.by) === st.humanTeam) { st.hold.id = ev.by; st.hold.at = tick + (PR.holdTicks ?? 40); } break;
    case 'passDone': {
      const tm = teamOf(match, ev.by);
      const ch = st.chain;
      if (tm !== ch.team) { ch.team = tm; ch.n = 0; }
      ch.n++;
      if (tm >= 0) { if (ch.n > st.chainMax[tm]) st.chainMax[tm] = ch.n; if (ch.n > st.stats[tm].chain) st.stats[tm].chain = ch.n; }
      break;
    }
    case 'shot': {
      const ls = st.lastShot;
      ls.team = ev.team; ls.by = ev.by; ls.tick = tick; ls.onTarget = !!ev.onTarget; ls.kind = ev.kind;
      const s = ev.team >= 0 ? st.stats[ev.team] : null;
      const k = kmh(ev.speed);
      if (s) { if (k > s.speed) s.speed = k; if (ev.perfect) s.perfect++; }
      break;
    }
    case 'gkPrompt': if (ev.stage === 'show' || ev.stage === 'press') { const K = st.ring; K.gk = ev.kind === 'normal' ? -1 : ev.gk; K.tick = tick; K.bare = ev.kind === 'bare'; K.say = ev.stage === 'press' ? ev.grade || '' : ''; }
      if (ev.stage === 'press') { st.grade.tick = tick; st.grade.team = ev.team; st.grade.perfect = ev.grade === 'perfect' && ev.kind !== 'bare'; } break;
    case 'save': if (ev.super) { const tm = teamOf(match, ev.gk); if (tm >= 0) st.stats[tm].superSaves++; } break;
    case 'clash': if (ev.stage === 'result' && ev.result && ev.result !== 'goal') { const tm = teamOf(match, ev.gk); if (tm >= 0) st.stats[tm].superSaves++; } break;
    case 'goal': {
      const prev = st.score.slice();
      if (Array.isArray(ev.score)) { st.score[0] = ev.score[0]; st.score[1] = ev.score[1]; } else if (ev.team >= 0) st.score[ev.team]++;
      let n = 0;
      if (!ev.own && ev.scorer >= 0) { n = (st.goalsBy[ev.scorer] || 0) + 1; st.goalsBy[ev.scorer] = n; }
      if (ev.team >= 0) st.stats[ev.team].goals++;
      const lead = (s) => Math.sign(s[0] - s[1]);
      st.lastGoal = { n, chain: st.chain.team === ev.team ? st.chain.n : 0, tie: st.score[0] === st.score[1], comeback: lead(prev) !== 0 && lead(st.score) !== 0 && lead(prev) !== lead(st.score) };
      st.chain.team = -1; st.chain.n = 0;
      break;
    }
    default: break;
  }
}

/** 이 선수의 수비 필살기 · 특수 세이브의 결과가 이 틱에 함께 나는가 (사건은 steal · save 가 먼저, specialResult 가 나중이다) */
function saidByResult(match, by) {
  const E = match.events || [];
  for (const e of E) if (e.type === 'specialResult' && e.by === by && (e.kind === 'defense' || e.kind === 'save')) return true;
  return false;
}

/** 이 골키퍼가 막은 필살 슛의 판정을 이미 큰 글자로 말했는가 */
const saidByVerdict = (st, gk, t) => st.judged.gk === gk && t - st.judged.tick < 130;
/** 내 슛이 빗나간 까닭의 열쇠. 까닭이 없거나 컴퓨터가 찬 슛이거나 다른 팀의 사람이 찬 슛이거나(둘이서 하는 경기) 같은 까닭을 조금 앞에 말했으면 ''. team = 찬 팀 */
function whyOf(ev, st, tick, team) {
  const key = ev.mine === true && st.humanTeam >= 0 && team === st.humanTeam ? WHY[ev.why] : undefined;
  if (!key || tick - (st.whyLast[ev.why] ?? -1e9) < (PR.whyGapTicks ?? 480)) return '';
  return key;
}
const isTimeSave = (id) => { try { return !!id && getSpecial(id).archetype === 'time'; } catch { return false; } };

/** 공을 따냈다는 작은 알림 (T4). 사람 팀이 끼었을 때만, 내가 따낸 것은 거의 늘(1초에 한 번) 상대가 따낸 것은 stealGapTicks 에 한 번 */
function stealNote(st, match, how, by, from) {
  const hum = st.humanTeam;
  if (hum < 0 || (by !== hum && from !== hum) || !STEAL_NOTICE.includes(how)) return null;
  const t = match.tick | 0;
  if (by === hum) {
    if (t - st.wonLast < 60) return null;
    st.wonLast = t;
  } else {
    if (t - st.stealLast < (NT.stealGapTicks ?? 480)) return null;
    st.stealLast = t;
  }
  return { tier: 4, key: by === hum ? STEAL_TEXT[how] || 'banner.steal' : 'banner.steal.lost', team: by, cls: 'B', icon: 'steal', color: by === hum ? '#FFD23C' : '#FF8A6A' };
}

/** 상대 구단의 색깔(options.foeStyle)이 경기에서 처음 드러난 사건이면 한 번 말한다: 경기 앞에서 읽은 버릇을 눈앞의 장면과 잇는다 (POLISH_SPEC 6.3) */
function styleNote(ev, match, st) {
  const id = match.cfg && match.cfg.options ? match.cfg.options.foeStyle : null, foe = 1 - st.humanTeam;
  if (!id || st.humanTeam < 0 || match.phase !== 'play') return null;
  const by = (i) => teamOf(match, i) === foe, tick = match.tick | 0;
  let on = false;
  if (ev.type === 'steal') on = by(ev.by) && !by(ev.from) && (id === 'press' ? ev.how !== 'intercept' : id === 'body' && (ev.how === 'barge' || ev.how === 'strike'));
  else if (ev.type === 'passDone') on = id === 'short' && by(ev.by) && st.chain.n >= 4;
  else if (ev.type === 'beat' || ev.type === 'perfectDodge') on = id === 'trick' && by(ev.by) && ev.real !== false;
  else if (ev.type === 'knockdown') on = id === 'body' && by(ev.by);
  else if (ev.type === 'shot' && ev.team === foe) {
    const p = match.players[ev.by], F = BALANCE.field;
    on = id === 'long' ? !!p && Math.hypot(F.halfLength * (foe === 0 ? 1 : -1) - p.x, p.z) >= BALANCE.drama.long.from - 2 : id === 'counter' && st.regain.team === foe && tick - st.regain.tick <= 300;
  }
  return on ? { tier: 4, key: 'banner.style.' + id, team: foe, cls: 'B', icon: 'style', color: '#FF9A3C', ticks: NT.styleTicks ?? 130 } : null;
}

/** 사건 → 알림 후보 (빈도 상한 앞) */
function classify(ev, match, st) {
  const hum = st.humanTeam;
  const practice = !!(match.cfg && match.cfg.mode === 'practice');
  switch (ev.type) {
    case 'goal': {
      const g = st.lastGoal || {};
      const chainN = g.chain >= (PR.chainGoal ?? 5) ? g.chain : 0;
      return {
        tier: 1, key: match.period === 3 && !(ev.own && ev.team === 1 - hum) ? 'banner.golden.0' : ev.own ? 'banner.ownGoal' : 'banner.goal', goal: true, team: ev.team,      // 골든골: 상대의 자책골로 이겨도 골든골이다. 우리의 자책골만 '자책골'
        side: 'center', cls: 'S',
        ticks: MG.bannerTicks || TK.T1, after: match.phase === 'goal' && match.phaseLen > (MG.bannerDelay || 0) ? MG.bannerDelay || 0 : 0,
        scorer: ev.scorer, own: !!ev.own, buzzer: isBuzzer(ev, match), chain: chainN, hatTrick: !ev.own && g.n === (PR.hatTrick ?? 3), force: true,
      };
    }
    case 'golden': return ev.stage === 0 ? { tier: 1, key: 'banner.golden.0', sub: 'banner.golden', side: 'center', cls: 'S', color: '#FFD23C', force: true }
      : { tier: 2, key: 'banner.golden.' + ev.stage, side: 'center', cls: 'A', color: '#FFD23C' };
    case 'clock':
      return ev.kind === 'last' && hum >= 0 && ev.team === hum ? { tier: 2, key: 'banner.last', side: 'center', cls: 'S', color: '#FFC93C', force: true } : null;      // 상대의 마지막 공격은 시계와 소리가 말한다. 0:00 에 떠 있는 슛(buzzer)은 소리만: 글자는 들어간 뒤에
    case 'whistle': return ev.kind === 'full' && !goesOn(match) ? { tier: 1, key: 'banner.full', side: 'center', cls: 'S' } : null;   // 하프는 하프타임 판이 크게 보인다
    case 'phase': return ev.phase === 'fulltime' && match.period === 3 && !(match.golden && match.golden.judged)      // 골든골: 휘슬 없이 끝난다 — 끝난 것과 이긴 팀을 함께 알린다
      ? { tier: 1, key: 'banner.full', side: 'center', cls: 'S', winner: match.score[0] > match.score[1] ? 0 : 1, force: true } : null;
    case 'kickoff': {
      const per = match.period || 1;
      if (practice || st.kickoffShown[per] || !(NT.kickoffPeriods || [1]).includes(per)) { st.kickoffShown[per] = true; return null; }
      st.kickoffShown[per] = true;
      return { tier: 2, key: 'banner.kickoff', side: 'center', cls: 'A' };
    }
    case 'duel': return ev.stage === 'start' && !(ev.split > 0) ? {       /* 반반 그림이 뜨면 '격돌!'이 이미 말했다 */ tier: 2, key: 'banner.duel', side: 'center', cls: 'A', color: '#FFD23C' } : null;     // 누가 이겼는지는 specialResult 가 말한다
    case 'gkPrompt': {
      const T = match.teams && match.teams[ev.team];
      if (!T || T.human < 0) return null;
      if (ev.stage === 'show') return { tier: 2, key: ev.kind === 'bare' ? 'banner.prompt.bare' : 'banner.prompt', side: 'center', cls: 'A', color: '#FFE27A', ticks: 50, prompt: true };
      if (ev.stage === 'press') return null;                                             // 누른 등급은 골키퍼 옆의 글자 하나가 말한다 (cutin_gauges.js) — 가운데에 또 띄우면 같은 말이 두 번이다
      // 아무도 누르지 않고 끝난 때(expire)에는 말하지 않는다. 빠른 일반 슛의 고리는 골키퍼가 막아 낸 틱에 끝나고(먹힌 틱에는 '골!!' 이 말한다), 필살 슛의 고리는 공이 닿는 틱에 끝나
      // 아직 막힐지 모른다: 막은 골키퍼에게 '늦었다!' 고 하지 않게, 먹힌 것이 정해진 판정에서 말한다 (아래 clash)
      return null;
    }
    case 'specialResult': {
      const t = match.tick | 0;
      const G = st.grade;
      if (ev.kind === 'save' && saidByVerdict(st, ev.by, t)) return null;
      if ((ev.kind === 'shot' || ev.kind === 'ultimate') && ev.result === 'block' && !(match.events || []).some((e) => e.type === 'specialResult' && e.kind === 'defense' && e.ok)) {
        const B = blockLook(ev.team, hum);
        return { tier: 2, side: 'result', key: B.key, team: 1 - ev.team, ok: B.ok, good: B.good, foe: B.foe, special: null, cls: 'A', verdict: true, ticks: RESULT_NOTICE.verdict };
      }
      // 필살 돌파의 끝: 맞대결의 결과('뚫었다' · '뚫렸다')나 같은 틱의 수비 필살기가 이미 말했으면 되풀이하지 않는다
      if (ev.kind === 'dribble') {
        if (ev.ok ? t - st.through < 150 : (match.events || []).some((e) => e.type === 'specialResult' && e.kind === 'defense' && e.ok)) return null;
        if (!ev.ok) st.cut = t;
      } else if (ev.kind === 'defense' && ev.ok && t - st.cut < 60) return null;
      const L = resultLook(ev, hum, G.perfect && G.team === ev.team && t - G.tick < 150);
      if (!L || match.phase === 'goal') return null;                                     // 골이 났다: 큰 글자는 '골!!' 하나다
      // 필살 돌파와 맞붙어 진 수비는 '빗나갔다 · 피했다' 가 아니라 '뚫렸다 · 뚫었다' 다
      const beaten = ev.kind === 'defense' && (match.events || []).some((e) => e.type === 'duel' && e.stage === 'result' && e.winner === 'atk' && e.def === ev.by);
      if (beaten) st.through = t;
      const last = st.resultLast[ev.id];
      st.resultLast[ev.id] = t;
      return { tier: 2, side: 'result', key: beaten ? L.key.replace(/miss$/, 'goal') : L.key, team: ev.team, ok: L.ok, good: L.good, foe: L.foe, special: ev.id, cls: 'A', small: last !== undefined && t - last < RESULT_NOTICE.again, ticks: RESULT_NOTICE.ticks };
    }
    case 'clash': {
      if (ev.stage !== 'result' || !ev.result) return null;                              // 시작은 컷인이 '격돌!' 을 찍는다
      const t = match.tick | 0, tm = teamOf(match, ev.gk), G = st.grade;
      st.judged.gk = ev.gk; st.judged.tick = t;                                          // 시간이 멈추는 세이브는 save · specialResult 가 45틱 뒤에 온다: 글자는 판정이 난 지금
      const K = st.ring, ring = tm === hum && !ev.saveId && K.gk === ev.gk && t - K.tick < 600 ? K : null, timely = !!ring && ring.bare && ring.say !== '' && ring.say !== 'miss';
      K.gk = -1;
      if (ev.result === 'goal' && !ev.saveId) {                                          // 필살로 맞서지 않은 골은 골 장면의 '골!!' 이 말한다. 그 앞의 짧은 사이에 왜 먹혔는지만: 누르지 않았거나, 맞춰 눌렀는데 공이 더 셌거나
        if (!ring || (ring.say !== '' && !timely)) return null;
        return { tier: 2, side: 'result', key: timely ? 'banner.bare.goal' : 'banner.late', team: tm, ok: false, good: false, foe: false, special: null, cls: 'A', verdict: true, best: false, ticks: RESULT_NOTICE.ticks };
      }
      const L = verdictLook(ev, tm, hum, G.perfect && G.team === tm && t - G.tick < 240);
      if (!L) return null;
      if ((ev.bare || timely) && tm === hum) return { tier: 2, side: 'result', key: 'banner.bare', team: tm, ok: true, good: true, foe: false, special: null, cls: 'A', verdict: true, best: false, ticks: RESULT_NOTICE.verdict };      // 맨손의 고리를 맞춰 누르고 막은 공은 언제나 이 말이다
      return { tier: 2, side: 'result', key: L.key, team: tm, ok: L.ok, good: L.good, foe: L.foe, special: ev.saveId || null, cls: 'A', verdict: true, best: L.key === 'banner.sp.perfect', ticks: isTimeSave(ev.saveId) && L.ok ? RESULT_NOTICE.verdictTime : RESULT_NOTICE.verdict };
    }
    case 'save': {
      const tm = teamOf(match, ev.gk);
      if (saidByResult(match, ev.gk)) return null;
      // 우리 골키퍼가 1대1을 끝냈다 · 잇달아 막았다: super 가 아니어도(도전 모드) 말하고, 필살 슛을 쳐낸 판정 바로 뒤의 두 번째 선방도 말한다
      const t = match.tick | 0, said = saidByVerdict(st, ev.gk, t);
      if (ev.kind !== 'special' && tm === hum && hum >= 0) {
        if (ev.lone && !said) return { tier: 3, key: 'banner.lone', team: tm, cls: 'A', pk: 'superSave', at: ev.gk };
        if (ev.twice && (!said || t - st.judged.tick > 6)) return { tier: 3, key: 'banner.twice', team: tm, cls: 'A', pk: 'twice', at: ev.gk };      // 제 간격: 앞의 '슈퍼세이브!' 가 이 말을 막지 않게
      }
      if (said) return null;
      if (ev.super || ev.kind === 'special') return { tier: 3, key: 'banner.superSave', team: tm, cls: 'A', pk: 'superSave', at: ev.gk };
      // 보통 선방의 '선방!' · '쳐냈다!' 는 골키퍼 옆의 붓글씨 하나다 (몸을 던졌을 때만 — gfx/fx/feel.js momentWord, PLAY3 2.4)
      return ev.kind === 'smother' ? { tier: 3, key: 'banner.smother', team: tm, cls: 'B', pk: 'save', at: ev.gk } : null;
    }
    case 'shot': {
      const tm = ev.team;
      const sp = Number(ev.speed) || 0;
      let key = null; let cls = 'B'; let pk = null; let speed = false;
      if (ev.perfect) { key = 'banner.perfect'; cls = 'A'; pk = 'perfect'; speed = true; }
      else if (ev.onTarget && AERIAL[ev.kind]) { key = AERIAL[ev.kind]; pk = 'aerial'; speed = true; }
      else if (ev.onTarget && STYLE[ev.style]) { key = STYLE[ev.style]; pk = 'style'; }
      else if (ev.onTarget && ev.band === 'full' && sp >= (PR.powerSpeed ?? 27)) { key = 'banner.perfectShot'; pk = 'power'; speed = true; }
      else if (ev.onTarget && st.regain.team === tm && st.regain.own && (match.tick | 0) - st.regain.tick <= (PR.breakawaySec ?? 5) * 60) { key = 'banner.breakaway'; pk = 'breakaway'; }
      if (!key) return null;
      const k = kmh(sp);
      const best = speed && k > st.bestKmh;
      if (speed && k > st.bestKmh) st.bestKmh = k;
      return { tier: 3, key, team: tm, cls, pk, at: ev.by, kmh: speed ? k : 0, best, foot: match.core ? match.core.kickFoot : null };
    }
    case 'ballPost': {
      const ls = st.lastShot;
      const tm = (match.tick | 0) - ls.tick < 180 ? ls.team : (match.ball ? match.ball.lastTouchTeam : -1);
      const why = whyOf(ev, st, match.tick | 0, ev.by >= 0 ? teamOf(match, ev.by) : tm);
      if (why) return { tier: 3, key: 'banner.post', team: hum, cls: 'A', pk: 'post', sub: why, why: ev.why, top: true, ticks: PR.topTicks };
      return tm >= 0 ? { tier: 3, key: 'banner.post', team: tm, cls: 'A', pk: 'post' } : null;
    }
    // '아깝다!' 는 공이 지나간 자리의 붓글씨가 말했다: 여기서는 까닭만
    case 'nearMiss': {
      const why = whyOf(ev, st, match.tick | 0, teamOf(match, ev.by));
      return why ? { tier: 3, key: why, team: hum, cls: 'B', pk: 'why', at: ev.by, why: ev.why, top: true, ticks: PR.topTicks } : null;
    }
    case 'lineClear': return hum >= 0 && ev.team === hum ? { tier: 3, key: 'banner.lineClear', team: hum, cls: 'A', pk: 'lineClear', at: ev.by } : null;
    case 'oneTwo': return { tier: 3, key: 'banner.oneTwo', team: teamOf(match, ev.a), cls: 'B', pk: 'oneTwo', at: ev.a };
    case 'beat': return ev.real === false ? null : { tier: 3, key: 'banner.beat', team: teamOf(match, ev.by), cls: 'B', pk: 'beat', at: ev.by };
    case 'tackle': {
      // 서서 뺏기(strike) · 어깨 싸움(barge)도 tackle 로 온다. 같은 틱의 steal 보다 먼저 오므로 글자는 여기서 하나만 낸다
      if (ev.result !== 'clean' && ev.result !== 'ball') return null;
      const how = ev.how || 'slide';
      const t = match.tick | 0;
      st.winTick = t;
      // 사람 경기에서는 내가 따낼 때마다 알린다 (칭찬 팝업은 20초에 한 번이라 두 번째 태클부터 말이 없었다)
      if (how !== 'slide' || (hum >= 0 && !ev.perfect)) return stealNote(st, match, how, teamOf(match, ev.by), teamOf(match, ev.victim));
      return ev.perfect ? { tier: 3, key: 'banner.perfectTackle', team: teamOf(match, ev.by), cls: 'A', pk: 'perfectTackle', at: ev.by, top: teamOf(match, ev.by) === st.mine, ticks: PR.topTicks }
        : { tier: 3, key: 'banner.niceTackle', team: teamOf(match, ev.by), cls: 'B', pk: 'tackle', at: ev.by };
    }
    case 'pass': {
      if (!ev.oneTouch || !ev.perfect) return null;
      const tm = teamOf(match, ev.by);
      return st.chain.team === tm && st.chain.n >= 2 ? { tier: 3, key: 'banner.oneTouch', team: tm, cls: 'B', pk: 'oneTouch', at: ev.by } : null;
    }
    case 'combo': return ev.count >= 3 ? { tier: 3, key: 'banner.combo', vars: { n: ev.count }, team: teamOf(match, ev.by), cls: ev.count >= 4 ? 'A' : 'B', pk: 'combo', side: 'hit', at: ev.victim } : null;
    case 'perfectDodge': return { tier: 3, key: 'banner.perfectDodge', team: teamOf(match, ev.by), cls: 'A', pk: 'dodge', at: ev.by, color: '#6FD6FF' };
    case 'steal': {
      const t = match.tick | 0;
      if (st.winTick === t || (ev.how === 'special' && saidByResult(match, ev.by))) return null;                 // 같은 틱에 태클 · 필살기 결과가 말한다
      return stealNote(st, match, ev.how, teamOf(match, ev.by), teamOf(match, ev.from));
    }
    case 'hazard': {
      if (ev.stage !== 'warn' || !['meteor', 'vent', 'tide', 'gust'].includes(ev.kind)) return null;
      const t = match.tick | 0;
      const seen = st.hazardSeen[ev.kind];
      if (seen !== undefined && (NT.hazardTextOnce !== false || t - seen < (NT.hazardGapTicks ?? 1200))) { st.hazardSeen[ev.kind] = seen; return null; }
      st.hazardSeen[ev.kind] = t;
      return { tier: 4, key: 'banner.hazard.' + ev.kind, cls: 'B', icon: 'hazard', color: '#FF9A3C' };
    }
    case 'specialDenied': {
      const p = match.players[ev.by];
      if (!p || !(p.ctrl >= 0) || !DENY[ev.reason]) return null;
      const t = match.tick | 0;
      if (t - st.deniedLast < (NT.deniedGapTicks ?? 240)) return null;
      st.deniedLast = t;
      return { tier: 4, key: 'banner.denied.' + ev.reason, cls: 'B', icon: 'ki', color: '#C9CED8' };
    }
    default: return null;
  }
}

/** 빈도 상한 · 자리 · 대기열 → 낼 알림 | null */
function admit(c, st, tick) {
  const C = st.center;
  const cLeft = C.until - tick;
  c.ticks = c.ticks || TK['T' + c.tier] || 48;
  c.delay = 0;
  if (c.after > 0) {                                  // 골: 공이 그물에 닿을 때 뜬다. 그동안 다른 큰 글자가 끼어들지 않게 자리는 지금 잡는다
    c.delay = c.after;
    C.tier = c.tier; C.until = tick + c.delay + c.ticks;
    return c;
  }
  if (c.side === 'result') return C.tier === 1 && cLeft > 0 ? null : c;     // 골 · 경기 끝의 큰 글자만 필살기 결과를 덮는다
  if (c.tier <= 2) {
    if (cLeft > 0 && !(c.force && c.tier <= C.tier) && !(c.tier < C.tier)) {
      if (cLeft > QUEUE) return null;
      c.delay = cLeft;
    }
    C.tier = c.tier; C.until = tick + c.delay + c.ticks;
    return c;
  }
  if (cLeft > QUEUE) return null;                     // T1 · T2 가 떠 있다 → 기다려도 못 낸다
  const cDelay = cLeft > 0 ? cLeft : 0;
  if (c.tier === 4) {
    const B = st.bottom;
    const bl = B.until - tick;
    if (bl > QUEUE) return null;
    c.delay = Math.max(cDelay, bl > 0 ? bl : 0);
    B.until = tick + c.delay + c.ticks;
    return c;
  }
  // T3 칭찬: 내 편은 왼쪽, 상대는 오른쪽 A 만
  const mine = c.team === st.mine || c.team < 0;
  if (!mine && c.cls === 'B') return null;
  c.side = c.side === 'hit' ? 'hit' : mine ? 'mine' : 'theirs';
  const S = st.side[mine ? 0 : 1];
  const pk = c.pk || c.key;
  // 까닭 한 줄과 내 편의 완벽한 태클은 다른 칭찬보다 먼저다: 간격을 보지 않고, 서 있던 칭찬의 자리를 받고, 서 있는 동안 다른 칭찬이 밀어내지 못한다
  if (c.top) {
    c.delay = Math.max(cDelay, S.cls === 'W' ? S.until - tick : 0);
    S.until = tick + c.delay + c.ticks; S.cls = 'W'; S.last = tick;
    st.anyLast = tick;
    st.keyLast[pk] = tick;
    if (c.why) st.whyLast[c.why] = tick;
    return c;
  }
  const kg = (PR.keyGap && PR.keyGap[pk]) ?? PR.keyGapTicks ?? 1200;
  if (st.keyLast[pk] !== undefined && tick - st.keyLast[pk] < kg) return null;
  const big = c.cls === 'A' || c.cls === 'S';
  if (!big && tick - st.anyLast < (PR.anyGapTicks ?? 150)) return null;
  if (!big && tick - S.last < (PR.sideGapTicks ?? 210)) return null;
  const sl = S.until - tick;
  let delay = cDelay;
  if (c.low && (delay > 0 || sl > 0)) return null;      // 가장 낮은 자리: 빈 때에만 말한다
  if (sl > 0 && !(big && S.cls === 'B')) {
    if (sl > QUEUE) return null;
    delay = Math.max(delay, sl);
  }
  c.delay = delay;
  S.until = tick + delay + c.ticks; S.cls = c.cls; S.last = tick;
  st.anyLast = tick;
  st.keyLast[pk] = tick;
  return c;
}

/**
 * 사건 하나 → 낼 알림 | null. match 대신 { match, humanTeam } 를 줘도 된다 (feelprobe). state 가 없으면 경기마다 하나.
 * 돌려준 객체는 새것이다(알림은 드물다 — 프레임마다 부르지 않는다).
 */
export function noticeTier(ev, matchOrCtx, state) {
  if (!ev) return null;
  let match = matchOrCtx;
  let st = state;
  if (match && match.match && !match.players) { const c = match; match = c.match; if (!st && match) st = stateFor(match, Number.isInteger(c.humanTeam) ? c.humanTeam : humanTeamOf(match)); }
  if (!match || !match.players) return null;
  if (!st) st = stateFor(match, humanTeamOf(match));
  observe(st, ev, match);
  const c = classify(ev, match, st);
  const big = c && c.tier !== 4 ? admit(c, st, match.tick | 0) : null;
  if (big) return big;
  if (!st.styleSaid) {                                   // 상대의 색깔은 같은 자리의 작은 알림('공을 뺏겼다!')보다 먼저 말한다
    const s = styleNote(ev, match, st), n = s ? admit(s, st, match.tick | 0) : null;
    if (n) { st.styleSaid = true; return n; }
  }
  return c && c.tier === 4 ? admit(c, st, match.tick | 0) : null;
}

/** 등지고 받은 공을 40틱 뒤에도 그 선수가 가지고 있으면 한 번 말한다 (POLISH_SPEC 5.2). 아직 때가 아니면 null */
export function holdNotice(match, st) {
  const H = st.hold;
  if (H.id < 0 || (match.tick | 0) < H.at) return null;
  const id = H.id;
  H.id = -1;
  if (match.phase !== 'play' || match.cine || !match.ball || match.ball.owner !== id) return null;
  return admit({ tier: 3, key: 'banner.hold', team: st.humanTeam, cls: 'B', pk: 'hold', at: id, low: true }, st, match.tick | 0);
}

// ── 해설 (F-18) ───────────────────────────────────────────────────────────────

/** 해설 열쇠의 우선순위 (명세 표). 지금 있는 16열쇠는 해설이 소리를 낸다(audio/matchfx) — 여기서는 자막만 */
export const COMMENT_PRIO = Object.freeze({
  kickoff: 60, goal: 100, ownGoal: 100, golden: 95, judge: 90, clash: 90, catch: 80, parry: 80, reflect: 80, perfectReflect: 85,
  buzzer: 95, duel: 70, half: 60, full: 90, win: 100, lose: 100,
  chance: 30, oneOnOne: 60, perfectShot: 70, powerShot: 50, volley: 70, overhead: 70, header: 70, superSave: 85, post: 80,
  nearMiss: 75, wide: 30, oneTwo: 50, beat: 45, chain5: 45, cleanTackle: 40, breakaway: 50, equalizer: 70, comeback: 70,
  last60: 60, last30: 60, lastChance: 60, chip: 70, firstSpecial: 65, hatTrick: 90,
});
const INTERRUPT = new Set(['goal', 'ownGoal', 'golden', 'clash', 'buzzer', 'win', 'lose', 'full', 'hatTrick']);
const CLASH_CALLED = new Set(['catch', 'parry', 'reflect', 'perfectReflect']);
const VOICED = new Set(['kickoff', 'goal', 'ownGoal', 'golden', 'judge', 'clash', 'catch', 'parry', 'reflect', 'perfectReflect', 'buzzer', 'duel', 'half', 'full', 'win', 'lose']);

const cand = (key, vars, at) => ({ key, prio: COMMENT_PRIO[key] || 10, interrupt: INTERRUPT.has(key), voiced: VOICED.has(key), vars: vars || null, at: at || 0 });

/** 사건 → 해설 후보 | null. 같은 사건을 noticeTier 가 먼저 본 뒤에 부른다(연계 · 득점 수를 그쪽이 센다) */
export function commentaryPick(ev, match, st) {
  if (!ev || !match || !st) return null;
  const tick = match.tick | 0;
  switch (ev.type) {
    case 'kickoff':
      if (match.period === 3 || st.annKickP === match.period) return null;     // 골 뒤 킥오프 · 골든골은 말하지 않는다
      st.annKickP = match.period;
      return cand('kickoff');
    case 'whistle':
      if (ev.kind === 'half') return cand('half');
      if (ev.kind === 'full' && !goesOn(match)) return cand('full');
      return null;
    case 'goal': {
      const g = st.lastGoal || {};
      if (ev.own) return cand('ownGoal');
      if (isBuzzer(ev, match)) return cand('buzzer');
      if (g.n === (PR.hatTrick ?? 3)) return cand('hatTrick');
      if (g.comeback) return cand('comeback');
      if (g.tie) return cand('equalizer');
      return cand('goal');
    }
    case 'golden': return ev.stage === 0 ? cand('golden') : ev.stage === 4 ? cand('judge') : ev.stage === 3 ? cand('lastChance') : null;
    case 'duel': return ev.stage === 'start' ? cand('duel') : null;
    case 'clash':
      if (ev.stage === 'start') return cand('clash');
      if (ev.stage === 'result' && CLASH_CALLED.has(ev.result)) return cand(ev.result);
      return null;
    case 'save': return ev.super || ev.kind === 'special' || ev.lone || ev.twice ? cand('superSave') : null;    // 보통 선방은 catch · parry 열쇠(소리 쪽)가 맡는다
    case 'shot':
      if (ev.perfect) return cand('perfectShot');
      if (ev.kind === 'overhead') return cand('overhead');
      if (ev.kind === 'volley' || ev.kind === 'scissor') return cand('volley');
      if (ev.kind === 'header' || ev.kind === 'diving') return cand('header');
      if (ev.style === 'chip' && ev.onTarget) return cand('chip');
      if (ev.band === 'full' && ev.onTarget && (Number(ev.speed) || 0) >= (PR.powerSpeed ?? 27)) return cand('powerShot');
      if (!ev.onTarget) return cand('wide', null, tick + (CM.wideDelayTicks ?? 40));
      return null;
    case 'ballPost': return cand('post');
    case 'nearMiss': return cand('nearMiss');
    case 'oneTwo': return cand('oneTwo');
    case 'beat': return ev.real === false ? null : cand('beat');
    case 'tackle': return ev.result === 'clean' || ev.result === 'ball' ? cand('cleanTackle') : null;
    case 'passDone': return st.chain.n === (PR.chainGoal ?? 5) ? cand('chain5') : null;
    case 'special': {
      if (ev.phase !== 'cutin') return null;
      const p = match.players[ev.by];
      if (!p) return null;
      st.spSeen = st.spSeen || Object.create(null);
      const who = whoOf(match, p);
      const seen = p.heroId || (who && who.id);
      if (st.spSeen[seen]) return null;
      st.spSeen[seen] = true;
      return cand('firstSpecial', { heroId: who });
    }
    case 'matchEnd': {
      const h = st.humanTeam;
      if (h < 0 || ev.winner == null || ev.winner < 0) return null;
      return cand(ev.winner === h ? 'win' : 'lose');
    }
    default: return null;
  }
}

/**
 * 해설의 간격. offer(후보, tick) → 지금 낼 후보 | null (대기열에 들어갔거나 버림). due(tick) → 대기열 · 늦춘 후보 중 지금 낼 것 | null.
 * 같은 열쇠 20초, 전체 3.5초, 대기열 1개 0.8초. interrupt(골 · 격돌 · 버저 · 결과)는 전체 간격을 무시한다.
 */
export class CommentaryGate {
  constructor() { this.reset(); }
  reset() { this.last = -1e9; this.keyLast = Object.create(null); this.queue = null; this.later = null; this.lastKey = ''; }
  _keyOk(c, tick) { const k = this.keyLast[c.key]; return k === undefined || tick - k >= ((CM.keyGap && CM.keyGap[c.key]) ?? CM.keyGapTicks ?? 1200) || c.interrupt; }
  _take(c, tick) { this.last = tick; this.keyLast[c.key] = tick; this.lastKey = c.key; if (this.queue && this.queue.key === c.key) this.queue = null; return c; }
  offer(c, tick) {
    if (!c) return null;
    if (c.at > tick) { if (!this.later || c.prio >= this.later.prio) this.later = c; return null; }
    // 결과가 오면 늦춘 '빗나감' 은 버린다 (아까운 슛 · 골대 · 선방 · 골이 그 자리를 갖는다)
    if (this.later && c.prio > this.later.prio) this.later = null;
    if (!this._keyOk(c, tick)) return null;
    if (c.interrupt || tick - this.last >= (CM.gapTicks ?? 210)) return this._take(c, tick);
    if (!this.queue || c.prio > this.queue.prio) { this.queue = c; c.qAt = tick; }
    return null;
  }
  due(tick) {
    if (this.later && this.later.at <= tick) { const c = this.later; this.later = null; c.at = 0; const r = this.offer(c, tick); if (r) return r; }
    const q = this.queue;
    if (!q) return null;
    if (tick - q.qAt > (CM.queueTicks ?? 48)) { this.queue = null; return null; }
    if (tick - this.last >= (CM.gapTicks ?? 210) && this._keyOk(q, tick)) { this.queue = null; return this._take(q, tick); }
    return null;
  }
}

// ── 찬스 상태 (F-19) ──────────────────────────────────────────────────────────

/**
 * 공 가진 선수의 찬스 단계: 0 없음 · 1 찬스(상대 골문 chanceDist m 안, 골문 쪽 ±cone) · 2 1대1(골문까지 가는 길 laneM 안에 상대 필드 선수 없음).
 * team 을 주면 그 팀이 공을 가졌을 때만. 경기장 크기는 BALANCE.field 에서.
 */
export function chanceLevel(match, team = -1) {
  if (!match || match.phase !== 'play' || !match.ball || match.cine) return 0;
  const o = match.ball.owner;
  const p = o >= 0 ? match.players[o] : null;
  if (!p || (team >= 0 && p.team !== team) || p.isGK || p.role === 'GK') return 0;
  const L = BALANCE.field.halfLength;
  const dir = p.team === 0 ? 1 : -1;
  const gx = L * dir;
  const dx = gx - p.x; const dz = -p.z;
  const d = Math.hypot(dx, dz);
  if (d > (TS.chanceDist ?? 16) || d < 0.5) return 0;
  const fx = Math.sin(p.yaw || 0); const fz = Math.cos(p.yaw || 0);
  const cos = (fx * dx + fz * dz) / d;
  if (cos < Math.cos(((TS.chanceConeDeg ?? 60) * Math.PI) / 180)) return 0;
  const lane = TS.laneM ?? 3;
  const ux = dx / d; const uz = dz / d;
  for (const q of match.players) {
    if (q.team === p.team || q.isGK || q.role === 'GK' || q.state === 'down') continue;
    const qx = q.x - p.x; const qz = q.z - p.z;
    const along = qx * ux + qz * uz;
    if (along < -0.5 || along > d) continue;
    if (Math.abs(qx * uz - qz * ux) < lane) return 1;
  }
  return 2;
}
