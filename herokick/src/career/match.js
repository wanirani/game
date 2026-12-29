// src/career/match.js — 커리어 → 경기 의도, 경기 요약 → 커리어 (CAREER_SPEC 6 · 13.4 · 15.1). 담당 career.
//# allFunctionsCalledOnLoad
// 자세한 말: docs/career/WHY.md 8

import { CB } from '../data/career/career_balance.js';
import { FB } from '../data/career/foe_balance.js';
import { SB, SX } from '../data/career/season_balance.js';
import { getClub, getLeague, clubName, clubShort } from '../data/career/leagues.js';
import { stageOf, venueName } from '../data/career/venues.js';
import '../data/playerdef.js';                    // 공용 필살기 표와 골키퍼의 색을 data/index.js 에 건다 (경기 앞의 화면도 같은 색을 쓴다)
import { DIFFICULTIES } from '../data/enums.js';
import { hash } from './rng.js';
import { clamp, teamBars, playerBars } from './attrs.js';
import { SHIP } from '../data/career/loop.js';
import { clone, _addXp, _grant, levelCap, feelList, _feelTurn } from './growth.js';
import { growOf } from './body.js';
import { countsOf, ratingOf, contribOf } from './rating.js';
import { SLOT_ROLES, MY_SLOT, mySquad, squadOf, boostOf, isSoft, softOf, DIFFS, teamOvr, mixOf, starOf, leagueOf } from './gen.js';
import { currentFixture, rankOf, crowdAt, lastRank, _playRound, seasonOver, callOf, earlyResult, roundCount } from './season.js';
import { CUP_ID, dayOf, cupFixture, cupBoard, cupMark, _cupTurn, _restCup } from './cup.js';
import { otherOf, stakeOf } from './stake.js';
import { missionInfo, judgeMission, levelOf } from './missions.js';
import { countsFrom } from './counter.js';
import { specialInfo, _judgeSpecial, _judgeCupDay, _turnRound, _dropDaySpecial, clockOf, canSwap } from './quest.js';
import { _closeSeason, wishOf } from './transfer.js';
import { _makeArticle } from './news.js';
import { styleOfClub } from '../data/career/club_style.js';
import { bookMatch, bookCup, storyOf } from './book.js';
import { dressSquads, noteMatch, giveGifts } from './style.js';
import { gearOf } from '../data/career/gear.js';
import { gearDef, foeGear, _tally, _remember, _gifts, _tellGift, _sets, _wares } from './gear.js';
import { abilDef, foeAbil, foeSp, spSeat, spDef, spMaster, spNew, _grow, _slots, _styleGift, _startLesson } from './ability.js';
import { REMEMBER, sponPay, sponRate, lessonCtx, titleOf, _teach } from './loop.js';

export const MODE = 'career';

/** 이 판의 반 길이(초): 단계의 길이 × 선택지, 10초 단위 */
export function halfOf(state) {
  const O = CB.opts;
  const raw = CB.tiers[state.club.tier].half * (O.lengths.includes(state.opts.lengthMul) ? state.opts.lengthMul : 1);
  return Math.max(O.minHalf, Math.round(raw / O.lengthStep) * O.lengthStep);
}

/** 상대 AI (난이도 선택지만큼 한 칸 옮긴다). (WHY sqxx) */
export function aiOf(state, mix = null) {
  const i = DIFFICULTIES.indexOf(CB.tiers[state.club.tier].ai) + state.opts.difficulty, ai = DIFFICULTIES[clamp(i, 0, DIFFICULTIES.length - 1)];
  return mix && state.opts.difficulty > 0 ? CB.tiers[state.club.tier].ai : ai;
}

/** 상대 에이스: 필드의 별이 있으면 그 칸 … (WHY wbdg) */
const aceOf = (squad, star) => (star && star.slot) || squad.reduce((best, d, i) => (i && (!best || d.ovr > squad[best].ovr) ? i : best), 0);

/**
 * 상대 선수단. 단계의 tiers[].opp 와 난이도의 몫('쉬움' 은 opts.easyOpp, '조금 쉽게' 는 opts.soft)만큼 sim 능력치를 옮긴다 — 종합 능력 숫자가 아니라 경기에 들어가는 값이라
 * 경기 전 화면의 막대에도 그대로 보인다. 순위표를 굴리는 어림 계산(quicksim)은 종합 능력만 본다. band · cut = 컵의 띠가 더하는 세기와 깎는가 (cup.js 의 cupFixture). band 가 null 이면 리그의 경기.
 * 컵의 날에는 리그의 깎는 값을 걸지 않는다(케이크의 8강만 건다): 띠의 숫자(FB.cup)도 그렇게 재서 맞췄다. 막대는 늘 뛰는 세기 그대로다
 */
export function oppSquad(state, clubId, band = null, low = band === null) {
  const list = squadOf(state, clubId, boostOf(state) + (band || 0));
  const cut = [low ? CB.tiers[state.club.tier].opp : null, state.opts.difficulty < 0 ? CB.opts.easyOpp : isSoft(state) ? softOf(state).opp : null].filter(Boolean);
  if (!cut.length) return list;
  return list.map((d, i) => {
    const stats = { ...d.stats };
    for (const c of cut) for (const k of Object.keys(c)) if (i || k === 'defense') stats[k] = Math.round(clamp(stats[k] + c[k], 1, 10) * 100) / 100;   // 골키퍼는 손(defense)만
    return { ...d, stats };
  });
}

/** 난이도 · 길이 · 편의 선택지를 바꾼다. (WHY gytc) */
export function setOption(state, key, value) {
  if (key === 'level' || key === 'difficulty') {
    if (!DIFFS.includes(value) || (value === 'soft' && key !== 'level')) return state;
    const s = clone(state);
    s.opts.difficulty = value === 'soft' ? 0 : value;
    if (value === 'soft') s.opts.soft = true; else delete s.opts.soft;      // 쓰지 않는 저장에는 칸이 없다
    if (s.season) delete s.season.tip;      // 난이도를 만졌으면 조언은 할 일을 다 했다
    return s;
  }
  const ok = { lengthMul: CB.opts.lengths, lock: [true, false], autoAp: [true, false] }[key];
  if (!ok || !ok.includes(value)) return state;
  const s = clone(state);
  s.opts[key] = value;
  return s;
}

function sideOf(clubId, lineup) {
  const c = getClub(clubId);
  return { id: clubId, name: clubName(c), short: clubShort(c), colors: { primary: c.colors[0], secondary: c.colors[1], accent: c.colors[1] }, lineup, captain: null };
}

const plus = (d, more) => { const keys = Object.keys(more).filter((k) => more[k]); return keys.length ? { ...d, ...Object.fromEntries(keys.map((k) => [k, more[k]])) } : d; };
const withSp = (d, sp) => (sp ? { ...d, specials: { ...d.specials, ...sp.specials }, spPow: { ...d.spPow, ...sp.spPow }, ...(sp.kiMul ? { kiMul: sp.kiMul } : null), ...(sp.cry ? { cry: { ...d.cry, ...sp.cry } } : null) } : d);
/** 꾸밈 · 기술 · 필살기를 두 선수단에 싣는다 … (WHY kaaj) */
function equip(state, mine, opp, oppId, ace) {
  const me = MY_SLOT[state.me.role], wear = gearDef(state), kit = wear && wear.kt ? { kt: wear.kt } : null, A = abilDef(state);
  const cupStar = state.book.seasons.some((x) => x.s === state.season.n - 1 && x.cup === 4);      // 지난 시즌에 컵을 든 선수의 구단: 가슴의 금색 별 (3.6). 그림만 읽는다
  const foe = foeGear(state, oppId, ace), foeA = foeAbil(state, oppId, ace), sp = foeSp(state, oppId, ace);
  return [
    mine.map((d, i) => (i === me ? withSp(plus(d, { gear: wear, abil: A.abil, cupStar }), spDef(state)) : plus(d, { gear: kit, abilHand: i ? A.hand : null, cupStar }))),
    opp.map((d, i) => withSp(plus(d, { gear: foe[i], abil: foeA[i] }), i === spSeat(state, oppId, ace) ? sp : null)),
  ];
}

/** 경기 전 화면의 값. (WHY awmk) */
export function preview(state, { plain: bare = false } = {}) {
  const f = currentFixture(state);
  if (!f) return null;
  const cup = bare ? null : cupFixture(state), { opp: foe, home } = cup || f, rival = cup ? getClub(state.club.id).rival === foe : f.rival;      // 컵의 날의 상대와 홈 (home 은 결승이면 null)
  const plain = [mySquad(state), oppSquad(state, foe, cup ? cup.boost : null, cup ? cup.cut : true)], ace = aceOf(isSoft(state) ? squadOf(state, foe) : plain[1], starOf(state, foe));      // 조금 쉽게 해도 에이스는 그 사람이다 (gear.js 의 starSlot 과 같은 규칙)
  const [mine, opp] = equip(state, plain[0], plain[1], foe, ace);
  const half = halfOf(state);
  const T = CB.tiers[state.club.tier], tier = cup ? cup.tier : state.club.tier;
  const n = roundCount(state), host = home === null ? null : getClub(home ? state.club.id : foe);      // 구장의 주인. 컵의 결승은 중립이라 null
  const stage = stageOf(host, { tier, round: f.round, rounds: n, rival, last: !cup && f.round === n - 1, cup: cup ? cup.stage : null });      // 하늘 · 날씨 · 북: 컵케이크부터. 그 아래는 {}
  return {
    ...(cup ? { cup: { stage: cup.stage, home: cup.home, due: state.season.cup.due[cup.stage], up: cup.up, say: cup.say, board: cupBoard(state), lid: cup.lid } } : {}),
    ...(Object.keys(stage).length ? { stage } : {}),       // { sky, air, voice }: 화면은 여기서 읽고 킥오프는 context.venue 에 펼친다
    foeStyle: state.club.tier >= CB.styleFrom ? styleOfClub(foe) : null,      // 구단의 색깔 (6.3): 떡케이크부터. 내려온 구단을 권역에서 만나면 색깔이 없다
    season: state.season.n, round: f.round, home, rival, opp: foe, half, ai: aiOf(state, bare ? null : mixOf(state, foe, cup ? { kind: 'cup', stage: cup.stage } : { kind: 'league' })), pitch: T.pitch || CB.venue.pitch, crowd: cup ? cup.crowd : crowdAt(state, f.round),
    venue: cup ? cup.venue : venueName(tier, host),
    ranks: state.season.round ? [rankOf(state, state.club.id), rankOf(state, foe, cup ? cup.lid : undefined)] : [lastRank(state, state.club.id), lastRank(state, foe)],      // 컵의 상대는 제 리그의 순위다
    squads: [mine, opp], mySlot: MY_SLOT[state.me.role], ace, bars: [teamBars(mine), teamBars(opp)], mine: playerBars(mine[MY_SLOT[state.me.role]]), was: state.season.bars || null, ovr: [Math.round(teamOvr(mine)), Math.round(teamOvr(opp))],
    missions: cup ? [] : state.season.missions.match.map((id) => ({ ...missionInfo(id, state.me.role, half), reward: { xp: Math.round(CB.xp.mission * T.xf), coin: Math.round(missionPay(id, state.me.role) * state.club.wage) } })),
    pick: state.season.missions.pick, swap: !cup && canSwap(state), swapped: Number.isInteger(state.season.missions.swap) ? state.season.missions.swap : null, special: cup ? specialInfo(state, half, cupSp(state)) : specialInfo(state, half),
  };
}

/** 오늘 컵 경기의 스페셜: 저장의 quest.on 과 같은 모양 | null */
const cupSp = (s) => { const id = s.season.cup.sp; return id ? { id, sum: 0, step: 0 } : null; };

export function setMission(state, i) {
  const s = clone(state);
  const n = s.season.missions.match.length;
  s.season.missions.pick = ((i % n) + n) % n;
  return s;
}

/** 킥오프: tries 를 올린 새 state 와 경기 의도. (WHY 9) */
export function kickoff(state, opts = {}) {
  const f = currentFixture(state);
  if (!f) throw new Error('career: the season is over');
  const s = clone(state);
  const day = opts.plain ? { kind: 'league', round: f.round } : dayOf(state), cup = day.kind === 'cup', own = cup ? s.season.cup : s.season;
  own.tries += 1;                                         // 컵의 킥오프는 컵의 칸에: 리그의 tries 는 그대로다
  _startLesson(s);                                        // 듣는 수업이 없으면 여기서 시작한다: 첫 경기에서 한 일도 센다
  const p = preview(s, opts), foe = p.opp;
  s.season.bars = { team: p.bars[0], mine: p.mine };       // 다음 경기 전 화면이 '지난 경기 때보다 얼마나 올랐나' 를 보인다
  const options = { hazards: false, golden: cup, intro: opts.intro !== false, mySlot: p.mySlot };
  if (p.foeStyle) options.foeStyle = p.foeStyle;           // 색깔이 있는 상대만: 없으면 칸도 없다
  if (!opts.plain) {
    const mix = mixOf(s, foe, day), own = FB.stylePow, pow = p.foeStyle && !cup && own[s.club.tier] ? own[p.foeStyle] || own[s.club.tier] : 0;      // 섞은 세기 (6.1) · 색깔의 세기 (6.2)
    if (mix) options.aiMix = mix;
    if (pow) options.stylePow = pow;
  }
  if (SHIP.gk && s.me.role === 'GK') options.keeper = true;      // 골키퍼의 손 (GROW_SPEC 5장). 다른 경기에는 열쇠가 없다
  if (opts.cutin) options.cutin = opts.cutin;
  if (opts.autoSwitch) options.autoSwitch = opts.autoSwitch;
  const [mine, opp] = dressSquads(s, p.squads[0], p.squads[1], foe);      // 스타일은 보이는 동작의 이름표일 뿐이다. 씨앗 · 능력치는 그대로
  const config = {
    home: sideOf(s.club.id, mine), away: sideOf(foe, opp), pitch: p.pitch, halfSeconds: p.half, difficulty: [p.ai, p.ai],
    seed: cup ? hash(s.seed, s.season.n, 'cup', day.stage, own.tries) : hash(s.seed, s.season.n, f.round, own.tries), humans: [{ team: 0, device: opts.device || 'kb' }], mode: MODE, options,
  };
  if (opts.ball) config.ball = opts.ball;
  if (opts.controlScheme) config.controlScheme = opts.controlScheme;
  const pick = cup ? null : p.missions[p.pick], q = cup ? cupSp(s) : s.quest.on, ace = p.squads[1][p.ace];      // pay = 경기 전의 카드에 적힌 그 코인 (구단의 수당으로 센다), aceWho = 미션이 말하는 에이스가 누구인지: 경기 화면은 저장을 보지 않는다
  const career = { seed: s.seed, season: s.season.n, round: f.round, tries: own.tries, half: p.half, mission: pick ? s.season.missions.match[p.pick] : null, pay: pick ? pick.reward.coin : 0, special: q ? { id: q.id, sum: q.sum, step: q.step } : null, role: s.me.role, mySlot: p.mySlot, ace: 5 + p.ace, aceWho: { no: ace.no, name: ace.name }, home: p.home, opp: foe };      // 컵의 날에는 미션이 없다 (3.9)
  Object.assign(career, shopCtx(s, p));
  if (cup) career.cup = { id: CUP_ID, stage: day.stage, final: day.stage === 2 };
  const star = opts.plain ? null : starOf(s, foe), other = opts.plain || cup ? null : otherOf(s);
  if (star) career.star = 5 + star.slot;                  // 상대의 별은 몇 번 선수인가: 그 고리에 별이 돈다 (gfx/chars/markers.js)
  if (other) career.other = other;                        // 같은 때 다른 구장의 전반까지의 점수 (ui/misline.js)
  return { state: s, intent: { type: 'match', config, context: { mode: MODE, cup: null, lesson: null, career, venue: { tier: cup ? cupFixture(s).tier : s.club.tier, crowd: p.crowd, club: p.home === false ? foe : s.club.id, name: p.venue, ...(p.stage || {}), ...(cup ? { cup: day.stage } : {}), ...(cup && day.home === null ? { neutral: true } : {}) } } } };
}

/** 경기 맥락에 더하는 것. (WHY wfmg) */
function shopCtx(s, p) {
  const out = {}, me = p.squads[0][p.mySlot], brand = [...new Set(Object.values(me.gear || {}).map((id) => gearOf(id).brand).filter(Boolean))];
  if (brand.length) out.wear = { brand };
  if (s.spon.id && sponRate(s.spon.id, s.me.role, 1)) { out.spon = s.spon.id; out.W = CB.tiers[s.club.tier].W; }
  const teach = lessonCtx(s);
  if (teach) out.teach = teach;
  if (me.abil) { out.abil = me.abil.map((x) => x[0]); out.abilUse = Object.fromEntries(out.abil.map((id) => [id, s.me.abil.own[id][1]])); }      // 킥오프 때까지 성공한 횟수: 경기 중에 단계가 오르는 순간을 화면이 안다
  const sp = Object.values(me.specials).filter(Boolean);
  if (sp.length) out.sp = sp.length > 1 ? sp : sp[0];
  if (sp.length) {
    const L = Object.entries(me.specials).filter((x) => x[1]), fresh = L.filter((x) => spNew(s, x[1])).map((x) => x[0]);
    if (SHIP.sp3) out.master = Object.fromEntries(L.map(([kind, id]) => [kind, spMaster(s, id)]));
    if (fresh.length) out.spNew = fresh;      // 첫 필살기도 (11.0): 내 컷인의 '처음 쓰는 필살기'
  }
  if (SHIP.body) { out.grow = growOf(s.me); const feel = feelList(s); if (feel.length) out.feel = feel; }
  return out;
}

// ── 결과 적용 ──

const stale = (state, ctx) => !state.club || !state.season || seasonOver(state) || !ctx || ctx.seed !== state.seed || ctx.season !== state.season.n || ctx.round !== state.season.round || strayCup(state, ctx);
/** 컵의 날에 온 리그의 결과, 리그의 날에 온 컵의 … (WHY zjsr) */
function strayCup(state, ctx) {
  const day = dayOf(state);
  return day.kind === 'cup' ? !ctx.cup || ctx.cup.stage !== day.stage || ctx.tries !== state.season.cup.tries : Boolean(ctx.cup);
}

/** 열 명의 평점 [{ id, team, slot … (WHY nyvm) */
export function rateAll(summary, half, tier, won = -1, myId = -1) {
  const s = summary.score;
  const list = summary.players.map((p) => {
    const slot = p.id % 5, by = won < 0 ? s[p.team] - s[1 - p.team] : p.team === won ? 1 : -1;
    const res = by > 0 ? 'W' : by < 0 ? 'L' : 'D';
    return { id: p.id, team: p.team, slot, res, rate: ratingOf(SLOT_ROLES[slot], countsOf(p.rec, s[1 - p.team], half, p.id === myId ? summary.mis : null), res, tier) };
  });
  const order = { W: 0, D: 1, L: 2 };
  const best = list.slice().sort((a, b) => b.rate - a.rate || order[a.res] - order[b.res] || a.id - b.id)[0];
  return { list, mvp: best ? best.id : -1 };
}

/** 미션을 해냈을 때의 코인 (수당의 몇 배): 쉬움 · 보통 · 도전 */
const missionPay = (id, role) => CB.pay.mission[Math.max(1, levelOf(id, role)) - 1];

function payOf(state, res, contrib, mvp, mission, special, spon, more = []) {
  const P = CB.pay;
  const W = state.club.wage;
  const parts = [['base', W]];
  if (state.club.card === 'pay') parts.push(['card', Math.round(CB.tiers[state.club.tier].W * SB.card.pay)]);      // 연봉형 (5.1): club.wage 에 넣지 않는다. 승리와 기여의 배수가 함께 오르기 때문이다
  if (res === 'W') parts.push(['result', Math.round(W * P.win)]);
  if (res === 'D') parts.push(['draw', Math.round(W * P.draw)]);
  parts.push(['contrib', Math.round(W * Math.min(P.contribMax, contrib * P.contrib))]);
  if (mvp) parts.push(['mvp', Math.round(W * P.mvp)]);
  if (mission.done) parts.push(['mission', Math.round(W * missionPay(mission.id, state.me.role))]);
  if (special && special.coin) parts.push(['special', special.coin]);
  if (spon) parts.push(['sponsor', spon.coin]);
  parts.push(...more);
  const list = parts.filter((x) => x[1] > 0);
  return { total: list.reduce((a, x) => a + x[1], 0), parts: list };
}

function _addPop(state, base) {
  const T = CB.tiers[state.club.tier];
  const from = state.me.pop;
  const gain = base * T.g * (from >= T.pcap ? CB.pop.over : 1);
  state.me.pop = Math.min(CB.pop.max, Math.round((from + gain) * 100) / 100);
  return { from, to: state.me.pop, gain: Math.round((state.me.pop - from) * 100) / 100 };
}

/** 내 선수가 넣은 골의 목록 (S-14 가 있을 때만). 칸 이름은 HOOKUP.md 의 goals[] */
function myGoals(summary, id) {
  if (!Array.isArray(summary.goals)) return null;
  return summary.goals.filter((g) => g && (g.by === id || g.assist === id)).map((g) => ({ tick: g.tick, half: g.half, kind: g.kind || 'normal', foot: g.foot || null, assist: g.assist === id }));
}

const COUNT = ['g', 'a', 'p', 'st', 'kd', 'sv', 'cl', 'conc'];
const NO_MISSION = { id: null, done: false, have: 0, need: 0 };
const round2 = (v) => Math.round(v * 100) / 100;

/** 컵의 경기를 어떻게 이기고 졌는가 … (WHY hnjq) */
function howOf(summary) {
  if (!summary.judged) return summary.golden ? 'golden' : null;
  const [a, b] = summary.teams || [{}, {}];
  return a.onTarget !== b.onTarget ? 'on' : a.shots !== b.shots ? 'shots' : 'poss';
}
/** 푸하하스상의 네 표시 (5.3): 감아 차기 1 … (WHY hpzg) */
const fineOf = (mis, goals) => (mis['g.curl'] > 0 ? 1 : 0) | (mis['g.far'] > 0 ? 2 : 0) | (mis['g.air'] > 0 ? 4 : 0) | ((goals || []).some((g) => !g.assist && g.kind === 'special') ? 8 : 0);

/** 컵의 날을 넣는다 (제자리에서): 대진 · 상금 … (WHY ujhv) */
function _cupDay(s, { gf, ga, win, how }, raw) {
  const f = cupFixture(s), c = s.season.cup, coin = _cupTurn(s, { gf, ga, win, how }), P = SB.cup.pop;
  const plus = c.end === 'win' ? P.win : c.end && f.stage === 2 ? P.second : 0;
  if (plus) s.me.pop = Math.min(CB.pop.max, round2(s.me.pop + plus));                 // 적힌 만큼 그대로 (리그 우승의 인기도와 같다)
  bookCup(s, raw, c.end ? cupMark(c) : 0);
  return { cup: { stage: f.stage, won: win, how, end: c.end, coin, next: c.end ? null : c.at, up: f.up }, coin };
}

/** 경기 요약을 넣는다. (WHY trhq) */
export function applySummary(state, summary, ctx) {
  if (stale(state, ctx) || !summary || !Array.isArray(summary.score) || !Array.isArray(summary.players)) return { ok: false, state, report: null };
  const s = clone(state);
  const half = ctx.half, day = ctx.cup ? cupFixture(s) : null;                       // 컵의 날 (3.9): 라운드 · 순위표 · 시즌 기록 · 미션은 건드리지 않는다
  const T = CB.tiers[s.club.tier];
  const f = currentFixture(s), foe = day || f;
  const [gf, ga] = summary.score;
  const won = !day ? -1 : summary.winner === 0 || (summary.winner !== 1 && gf > ga) ? 0 : 1;      // 컵의 승패는 언제나 winner 로 본다. 아래의 네 곳이 모두 이 값을 쓴다 (3.5)
  const res = day ? (won ? 'L' : 'W') : gf > ga ? 'W' : gf < ga ? 'L' : 'D';
  const myId = MY_SLOT[s.me.role];
  const mine = summary.players.find((p) => p.id === myId) || { rec: {} };
  const rec = mine.rec || {};
  const c = countsOf(rec, ga, half, summary.mis);
  const rated = rateAll(summary, half, s.club.tier, won, myId);
  const rate = ratingOf(s.me.role, c, res, s.club.tier);
  const contrib = contribOf(s.me.role, c, s.club.tier);
  const mvp = rated.mvp === myId;
  const spWins = Number.isFinite(rec.spWins) ? rec.spWins : 0;
  const raw = { g: rec.goals | 0, a: rec.assists | 0, p: rec.passes | 0, st: rec.steals | 0, kd: rec.knockdowns | 0, sv: rec.saves | 0 };
  const mis = summary.mis || countsFrom(summary, myId);
  const mission = day ? { ...NO_MISSION } : judgeMission(ctx.mission, { role: s.me.role, half, mis });
  const rankFrom = s.season.round ? rankOf(s, s.club.id) : 0;
  const goals = myGoals(summary, myId), card = s.club.card;
  const firstWin = !day && res === 'W' && !s.season.results.some((x) => x[0] === 'W') && s.history.length === 0;

  // 성장 (4.3): 경험치 → 훈련 기회
  const X = CB.xp;
  const xpBase = X.base + X.rate * clamp(rate - X.rateFrom, 0, X.rateMax) + X.contrib * contrib + (res === 'W' ? X.win : res === 'D' ? X.draw : 0) + (mission.done ? X.mission : 0);
  const hadCap = s.me.lv >= levelCap(s);
  if (SHIP.body) _feelTurn(s, Array.isArray(summary.felt) ? summary.felt : []);      // felt = 경기 화면이 꼬리표를 띄운 능력치들 (ui/misline.js). 자동 배분이 새 꼬리표를 적기 앞에
  const xp = _addXp(s, card === 'grow' ? T.xf * xpBase * SB.card.grow : T.xf * xpBase);
  const popFrom = s.me.pop;                                                       // 스페셜의 인기도 상까지 '인기도' 한 줄에 들어간다
  const special = day ? _judgeCupDay(s, day.sp, mis, half, res) : _judgeSpecial(s, mis, clockOf(s), half);      // 스페셜 미션 (6.5): 인기도 · 이용권 · 축구화는 여기서, 코인과 훈련은 아래에서 함께
  const train = _grant(s, 1 + (mission.done ? 1 : 0) + (special && special.prize ? special.prize.train : 0));
  const teach = _teach(s, ctx, mis);                                              // 듣던 수업. 다 차면 그 기술을 바로 배운다

  // 수입과 인기도 (6.1 · 6.4)
  const paid = sponPay(ctx, mis, s.me.role, T.W);                                 // 후원금: 킥오프 때 그 상표의 물건을 걸치고 있었을 때만
  const how = day ? howOf(summary) : null, gold = day && how === 'golden' && Boolean(goals) && goals.some((g) => g.half === 3 && !g.assist);      // 내가 넣은 골든골 (3.5)
  const cup = day ? _cupDay(s, { gf, ga, win: won === 0, how }, raw) : null;
  const coin = payOf(s, res, contrib, mvp, mission, special, paid, day ? [['cup', cup.coin], ['golden', gold ? Math.round(SB.cup.pay.golden * T.W) : 0]] : []);
  _remember(s, coin.total - (cup ? cup.coin : 0), mis, REMEMBER);                 // 한 경기의 보통 수입: 상금은 빼고 기억한다
  s.wallet.coin += coin.total;
  const P = CB.pop, twice = day && day.up && won === 0 ? SB.cup.pop.upMul : 1;      // 윗리그 구단을 이긴 경기는 인기도가 두 배다 (3.6)
  const pop = _addPop(s, (P.contrib * contrib + (mvp ? P.mvp : 0) + (res === 'W' ? P.win : 0) + (spWins > 0 ? P.special : 0) + (mission.done ? P.mission : 0)) * (card === 'fame' ? SB.card.fame : 1) * twice);
  if (gold) { s.me.pop = Math.min(CB.pop.max, round2(s.me.pop + SB.cup.pop.golden)); pop.to = s.me.pop; }
  pop.from = popFrom;
  pop.gain = Math.round((pop.to - popFrom) * 100) / 100;

  s.me.freeReset = false;
  s.train.paid = false;
  if (s.train.hand) s.train.hand = 0;                       // 훈련장의 상은 경기와 경기 사이에 한 번치 (GROW_SPEC 4.3)
  s.playMin = Math.round((s.playMin + (half * 2 * CB.clock.play + CB.clock.extra) / 60) * 10) / 10;
  if (s.club.tier >= SB.award.from) s.season.fine = (s.season.fine | 0) | fineOf(mis, goals);
  const report = {
    season: ctx.season, round: f.round, res, score: [gf, ga], home: foe.home, opp: foe.opp, half, forfeit: false, rate, contrib, mvp, mvpId: rated.mvp,
    players: rated.list.map(({ id, rate: v }) => ({ id, rate: v })), rec: raw, mission, special, xp, train, coin, pop, rank: { from: rankFrom, to: rankFrom }, others: [],
    goals, notes: [], ended: false,
    story: storyOf(mis), teach, spon: paid.coin ? { id: ctx.spon, coin: paid.coin, parts: paid.parts } : null, ...(cup ? { cup: cup.cup } : null),
  };
  if (!day) {
    _countSeason(s, summary, { f, res, c, raw, rate, mvp, mission: mission.done ? ctx.mission : null, back: res === 'W' && mis['t.behind'] > 0 });
    report.others = _playRound(s, [gf, ga]);
    report.rank.to = rankOf(s, s.club.id);
  }
  return finish(s, report, { was: state, firstWin, hadCap, summary, ctx, mis, title: titleOf(state), spUsed: Number.isInteger(summary.sp) ? summary.sp : rec.specials | 0 });      // sim 의 기록에는 필살기를 쓴 횟수가 없다: 경기 화면이 센 것(counter.js spAt)을 본다
}

/** 리그의 경기 하나를 시즌 기록에 더한다 (제자리에서). (WHY estt) */
function _countSeason(s, summary, { f, res, c, raw, rate, mvp, mission, back }) {
  const my = s.season.my, [gf, ga] = summary.score, myId = MY_SLOT[s.me.role];
  my.m += 1;
  for (const k of COUNT) my[k] = Math.round((my[k] + c[k]) * 1000) / 1000;
  my.mvp += mvp ? 1 : 0;
  my.rateSum = Math.round((my.rateSum + rate) * 100) / 100;
  my.done += mission ? 1 : 0;
  my.raw.m += 1;
  for (const k of Object.keys(raw)) my.raw[k] += raw[k];
  for (const p of summary.players) if (p.team === 0 && p.id !== myId) { s.season.mates[p.id][0] += p.rec.goals | 0; s.season.mates[p.id][1] += p.rec.assists | 0; }
  s.season.results.push(`${res}${gf}-${ga}`);
  s.season.log.push({ r: f.round, opp: f.opp, g: raw.g, a: raw.a, rate, mvp, mis: mission, ...(back ? { back: 1 } : null), ...(raw.sv ? { sv: raw.sv } : null) });      // back 뒤지다가 이긴 경기 · sv 선방: 구단 화면의 오늘의 한 줄이 읽는다 (news.js lineOf). 있을 때만 적는다
}

/** 경기 포기: 0 대 3. 경험치 · 수당 · 인기도 … (WHY dvcm) */
export function applyForfeit(state, ctx) {
  if (stale(state, ctx)) return { ok: false, state, report: null };
  const s = clone(state), day = ctx.cup ? cupFixture(s) : null;
  const f = currentFixture(s), foe = day || f;
  const F = CB.forfeit, rec = { g: 0, a: 0, p: 0, st: 0, kd: 0, sv: 0 }, popFrom = s.me.pop;
  const rankFrom = s.season.round ? rankOf(s, s.club.id) : 0;
  const special = day ? _judgeCupDay(s, day.sp, null, ctx.half, 'L') : _judgeSpecial(s, null, clockOf(s), ctx.half);
  const cup = day ? _cupDay(s, { gf: 0, ga: F.goals, win: false, how: null }, rec) : null;
  if (cup) s.wallet.coin += cup.coin;
  s.train.paid = false;
  if (s.train.hand) s.train.hand = 0;
  let others = [];
  if (!day) {
    const my = s.season.my;
    my.m += 1;
    my.conc = Math.round((my.conc + F.goals * CB.quick.halfRef / ctx.half) * 1000) / 1000;
    my.rateSum = Math.round((my.rateSum + F.rate) * 100) / 100;
    my.raw.m += 1;
    s.season.results.push(`L0-${F.goals}`);
    s.season.log.push({ r: f.round, opp: f.opp, g: 0, a: 0, rate: F.rate, mvp: false, mis: null });
    others = _playRound(s, [0, F.goals]);
  }
  const same = { lv: s.me.lv, xp: s.me.xp };
  const report = {
    season: ctx.season, round: f.round, res: 'L', score: [0, F.goals], home: foe.home, opp: foe.opp, half: ctx.half, forfeit: true, rate: F.rate, contrib: 0, mvp: false, mvpId: -1, players: [],
    rec, mission: day ? { ...NO_MISSION } : { id: ctx.mission, done: false, have: 0, need: 0 }, special,
    xp: { gain: 0, from: same, to: same, levels: [], banked: 0, capped: false }, train: [], coin: { total: cup ? cup.coin : 0, parts: cup && cup.coin ? [['cup', cup.coin]] : [] }, pop: { from: popFrom, to: s.me.pop, gain: round2(s.me.pop - popFrom) },
    rank: { from: rankFrom, to: day ? rankFrom : rankOf(s, s.club.id) }, others, goals: null, notes: [], ended: false, story: null, teach: null, spon: null, ...(cup ? { cup: cup.cup } : null),
  };
  return finish(s, report, { title: titleOf(state) });
}

// ── 결과만 보기 (TOP_SPEC 4장) ──

const resOf = (gf, ga) => (gf > ga ? 'W' : gf < ga ? 'L' : 'D');

/** 이번 시즌에 몇 번 남았고 오늘 쓸 수 있는가 … (WHY uusz) */
export function skipOf(state) {
  const K = SB.skip, S = state.season;
  if (!state.club || !S || state.club.tier < K.from) return { left: 0, why: 'tier' };
  const n = roundCount(state), left = Math.max(0, Math.floor(n * K.share) - (S.skips || []).length), day = dayOf(state);
  return { left, why: !day ? 'last' : !left ? 'none' : day.kind === 'cup' ? 'cup' : S.round >= n - K.lastKeep ? 'last' : currentFixture(state).rival ? 'rival' : S.tries > 0 ? 'tries' : null };
}

/** 라운드 하나를 동료들에게 맡긴다 (제자리에서) … (WHY jzsw) */
function _passRound(s, weak = 0) {
  const f = currentFixture(s), { score, mates } = earlyResult(s, f.round, weak), [gf, ga] = score;
  mates.forEach(([g, a], i) => { s.season.mates[i][0] += g; s.season.mates[i][1] += a; });
  s.season.results.push(`${resOf(gf, ga)}${gf}-${ga}`);
  s.wallet.coin += s.club.wage;
  return { f, score, others: _playRound(s, score) };
}

/** 이 라운드를 동료들에게 맡긴다 → { ok, why, state … (WHY bxed) */
export function skipRound(state) {
  const { why } = skipOf(state);
  if (why) return { ok: false, why, state, report: null };
  const s = clone(state), from = s.season.round ? rankOf(s, s.club.id) : 0, lv = s.me.lv;
  const { f, score, others } = _passRound(s, SB.skip.weak);
  const xp = _addXp(s, CB.tiers[s.club.tier].xf * CB.xp.base);
  _slots(s, lv);
  if (s.train.hand) s.train.hand = 0;
  s.season.skips.push(f.round);                                // 시계(clockOf)가 읽는다: 스페셜을 거두고 다음 라운드를 열기 앞에 적는다
  _dropDaySpecial(s);
  _turnRound(s, null);                                      // 넘긴 라운드의 셋도 지난 것으로 적는다: 적지 않으면 다음 라운드에 같은 셋이 또 나온다
  return { ok: true, why: null, state: s, report: { skip: true, season: s.season.n, round: f.round, home: f.home, opp: f.opp, res: resOf(...score), score, coin: s.club.wage, xp: xp.gain, rank: { from, to: rankOf(s, s.club.id) }, others, ended: false } };
}

/** 초대장의 '지금 가기': 남은 라운드를 동료들이 … (WHY cvrj) */
export function finishEarly(state) {
  if (!callOf(state) || seasonOver(state)) return { ok: false, state, report: null };
  const s = clone(state);
  const games = [];
  _restCup(s, 'rest');                                         // 컵이 있으면 쉰 것으로 닫는다
  while (!seasonOver(s)) { const { f, score } = _passRound(s); games.push({ round: f.round, opp: f.opp, home: f.home, score }); }
  delete s.season.tip;
  _closeSeason(s);
  _dropDaySpecial(s);                                          // 시즌이 닫힌 뒤에: 라운드의 번호(clockOf)는 내가 뛴 경기만 센다
  _turnRound(s, null);
  const title = titleOf(state), style = { gift: giveGifts(s), open: [], seen: [] };
  _gifts(s);                                                   // 우승 선물은 바로 넣고, 알리는 일은 다음 경기의 결과 화면이 한다
  const gear = { gift: [], open: [], seen: [], set: _sets(s) };
  return { ok: true, state: s, report: { early: true, season: s.season.n, games, coin: games.length * s.club.wage, ended: true, style, gear, title: titleOf(s) !== title ? titleOf(s) : null } };
}

/** 경기 앞에서 '다음 경기는 조금 쉽게' 단추를 권할 … (WHY pqsz) */
export function softWord(state) {
  const S = state.season, H = state.history;
  if (S && S.tip === 'harder' && state.opts.difficulty < 1) return 'career.note.harder';
  if (!S || state.opts.difficulty < 0 || isSoft(state)) return '';
  if (S.tip === 'easier') return 'career.note.easier';
  const tier = state.club ? state.club.tier : 0;
  return S.round === 0 && H.length && tier > H[H.length - 1].tier && !H.some((h) => h.tier === tier) ? 'career.tip.stage' : '';
}

/** '조금 쉽게 해도 괜찮다' 를 말할 때인가. (WHY tvca) */
function easierNow(s, report, mine) {
  const O = CB.opts, S = s.season, at = Number.isInteger(S.advisedAt) ? S.advisedAt : -1;
  if (s.opts.difficulty < 0 || isSoft(s) || report.res !== 'L') return false;
  if (at < 0 && !report.forfeit && report.score[1] - report.score[0] >= O.lossBig) return true;
  const run = S.results.filter((x, i) => i > at && mine(x, i)).slice(-O.lossAdvice);
  return run.length === O.lossAdvice && run.every((x) => x[0] === 'L');
}

/** 케이크에서 별이 있는 구단을 이겼다 (6.5) … (WHY yyks) */
function _starDay(s, report, mis) {
  const x = report.res === 'W' && starOf(s, report.opp), list = s.book.stars;
  if (!x) return null;
  const first = !list.includes(report.opp);
  if (first) list.push(report.opp);
  return { club: report.opp, name: x.name, held: !(mis && mis['o.star.g'] > 0), first };
}
/** 이 경기가 남기는 기사: 한 날에 하나 … (WHY adre) */
function _tell(s, report, kinds) {
  const foe = { foe: report.opp, foeL: getLeague(leagueOf(s, report.opp)).tier };
  for (const kind of kinds) if (!report.news && kind && _makeArticle(s, kind, foe)) report.news = kind;
}

/** 알림 띠에 쓸 쪽지(코드)를 모으고 … (WHY wsau) */
function thin(was, s, report) {
  if (!was || s.club.tier < SX.fresh.from || report.special || report.star || report.xp.levels.length || seasonOver(s)) return false;
  const say = (x) => { const k = stakeOf(x); return k ? JSON.stringify(k) : ''; }, kept = (x) => { const w = wishOf(x); return w ? w.now + w.state : ''; }, next = say(s);
  return kept(was) === kept(s) && (!next || next === say(was));
}

function finish(s, report, { was = null, firstWin = false, hadCap = false, summary = null, ctx = null, mis = null, title = null, spUsed = 0 }) {
  const note = (key, vars) => report.notes.push({ key: `career.note.${key}`, vars: vars || {} }), cup = report.cup;
  if (firstWin) note('first');
  if (!cup) delete s.season.tip;                              // 난이도 조언은 다음 경기를 뛸 때까지 허브와 경기 전 화면에 남는다: 'easier' | 'harder'
  if (report.xp.levels.length) note('lv', { n: s.me.lv, ap: report.xp.levels.reduce((a, x) => a + x.ap, 0) });
  for (const t of report.train) if (t.up > 0) note('attr', { attr: t.attr });
  if (report.xp.capped && !hadCap && !report.forfeit) note('cap');
  if (!cup) {
    const mine = (x, i) => !s.season.skips.includes(i);       // 내가 뛴 경기만 본다: 결과만 본 라운드로 조언하지 않는다
    if (easierNow(s, report, mine)) { s.season.advised = true; s.season.advisedAt = report.round; s.season.tip = 'easier'; note('easier'); }
    const W = CB.opts.winAdvice;
    const good = s.season.results.filter(mine).slice(-W.run);
    if (!s.season.advisedUp && s.opts.difficulty < 1 && good.length === W.run && good.every((x) => { const [a, b] = x.slice(1).split('-').map(Number); return x[0] === 'W' && a - b >= W.by; })) { s.season.advisedUp = true; s.season.tip = 'harder'; note('harder'); }
  }
  if (report.special && report.special.state === 'done') _makeArticle(s, 'special', { sp: report.special.id, cup: !!cup });
  report.fresh = bookMatch(s, summary, report.opp, cup ? { res: `${report.res}${report.score.join('-')}`, rate: report.rate } : null);      // 이 경기로 넘은 내 최고 (화면의 '신기록')
  const star = _starDay(s, report, mis);
  if (star) report.star = star;
  if (cup) _tell(s, report, [cup.end === 'win' && 'cupwin', cup.won && cup.up && 'upset', cup.end === 'out' && cup.stage === 2 && 'cupfinal']);
  else {
    if (seasonOver(s)) { _closeSeason(s, report); report.ended = true; }
    _turnRound(s, report.special, thin(was, s, report));
  }
  if (star && star.held && s.news.filter((a) => a.kind === 'starcatch' && a.s === report.season).length < SX.star.tell) _tell(s, report, ['starcatch']);
  if (report.forfeit) report.style = { gift: giveGifts(s), open: [], seen: [] };      // 기권으로 시즌이 끝나도 우승 선물은 받는다
  else noteMatch(s, report, summary);
  _after(s, report, { summary, ctx, spUsed });
  const now = titleOf(s);
  report.title = now !== title ? now : null;
  return { ok: true, state: s, report };
}

/** 꾸밈과 기술의 뒷일 (8.5): 누적 → 단계 … (WHY acee) */
function _after(s, report, { summary, ctx, spUsed }) {
  const played = !report.forfeit;
  _tally(s, played ? report.rec : null, { mvp: report.mvp, mis: report.mission.done });
  const up = played ? _grow(s, ctx.abil, summary.ab, ctx.sp, spUsed, summary.spBy) : [];
  const open = _slots(s, report.xp.from.lv), gift = _styleGift(s);
  const next = report.teach && report.teach.next ? '' : _startLesson(s);
  _gifts(s);
  const set = _sets(s), ware = played ? _wares(s, summary) : { open: [], seen: [] };
  const learned = Boolean(report.teach && (report.teach.done || report.teach.sp));              // 새 기술을 배운 날에는 선물을 다음 경기로 미룬다: 축하는 하나 (7.6)
  report.gear = { gift: learned ? [] : _tellGift(s), ...ware, set };
  report.abil = { up, open, gift, lesson: next };
}
