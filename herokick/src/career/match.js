// src/career/match.js — 커리어 → 경기 의도, 경기 요약 → 커리어 (CAREER_SPEC 6 · 13.4 · 15.1). 담당 career.
//# allFunctionsCalledOnLoad
//
//   preview(state)                 경기 전 화면에 쓸 것 (상대 · 다섯 칸 · 막대 · 미션 셋 · 스페셜 · 구장 이름 · 구경꾼). 컵의 날에는 cup 칸, 컵케이크부터는 stage 칸(하늘 · 날씨 · 북)이 더 있다 (TOP_SPEC 16.2 S-2)
//   setMission(state, i)           미션 고르기 (바꾸기는 quest.js 의 swapMission)
//   kickoff(state, opts)           → { state, intent }   season.tries 를 1 올린다. 새 state 를 저장한 뒤 intent 를 연다 (13.4 의 8)
//   applySummary(state, summary, ctx) → { ok, state, report }   ctx = intent.context.career
//   applyForfeit(state, ctx)       → 같은 모양 (0 대 3)
//   skipOf(state) · skipRound(state)   결과만 보기 (TOP_SPEC 4장): { left, why } · { ok, why, state, report }
//   finishEarly(state)             → { ok, state, report }   초대장(season.js 의 callOf)을 받고 바로 간다: 남은 라운드를 어림 결과로 마치고 시즌을 닫는다
//
// 내 팀은 언제나 sim 의 0번 팀(왼쪽)이다. 일정의 홈 · 원정은 context.career.home 에만 있다.
// 요약은 지금의 summarize(match)(8.7절)를 그대로 받는다. S-14 의 goals[] 와 rec.spWins 는 있으면 쓰고 없으면 0 으로 센다.
// 내 차림과 기술, 상대의 것은 preview 의 선수단에 이미 실려 있다 (equip). 하나도 없으면 정의에 칸이 생기지 않고, 그 경기는 그것들이 없던 판과 한 틱도 다르지 않다.
// 후원 · 수업 · 기술은 저장이 아니라 킥오프 때 적은 맥락(ctx)으로 셈한다. 경기 뒤의 차례는 docs/SHOP_SPEC.md 8.5. 기술의 성공은 summary.ab = { id: 수 } 로 온다 (counter.js).
// 미션을 세는 수는 summary.mis (counter.js 의 countsAt): 경기 화면이 붙여 준다. 없으면 기록과 골 목록에서 아는 만큼만 센다 (countsFrom).

import { CB } from '../data/career/career_balance.js';
import { FB } from '../data/career/foe_balance.js';
import { SB, SX } from '../data/career/season_balance.js';
import { getClub, getLeague, clubName, clubShort } from '../data/career/leagues.js';
import { stageOf, venueName } from '../data/career/venues.js';
import '../data/playerdef.js';                    // 공용 필살기 표와 골키퍼의 색을 data/index.js 에 건다 (경기 앞의 화면도 같은 색을 쓴다)
import { DIFFICULTIES } from '../data/enums.js';
import { hash } from './rng.js';
import { clamp, teamBars, playerBars } from './attrs.js';
import { clone, _addXp, _grant, levelCap } from './growth.js';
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
import { abilDef, foeAbil, foeSp, spSeat, spDef, _grow, _slots, _styleGift, _startLesson } from './ability.js';
import { REMEMBER, sponPay, sponRate, lessonCtx, titleOf, _teach } from './loop.js';

export const MODE = 'career';

/** 이 판의 반 길이(초): 단계의 길이 × 선택지, 10초 단위 */
export function halfOf(state) {
  const O = CB.opts;
  const raw = CB.tiers[state.club.tier].half * (O.lengths.includes(state.opts.lengthMul) ? state.opts.lengthMul : 1);
  return Math.max(O.minHalf, Math.round(raw / O.lengthStep) * O.lengthStep);
}

/** 상대 AI (난이도 선택지만큼 한 칸 옮긴다). mix = 섞은 세기가 있는 경기의 mixOf 값: 그때의 '어려움' 은 줄을 건너뛰지 않고 몫이 올린다 (6.1). sim 은 'normal' 인 팀만 섞는다 */
export function aiOf(state, mix = null) {
  const i = DIFFICULTIES.indexOf(CB.tiers[state.club.tier].ai) + state.opts.difficulty, ai = DIFFICULTIES[clamp(i, 0, DIFFICULTIES.length - 1)];
  return mix && state.opts.difficulty > 0 ? CB.tiers[state.club.tier].ai : ai;
}

/** 상대 에이스: 필드의 별이 있으면 그 칸, 없으면 필드 선수 가운데 종합 능력이 가장 높은 선수의 칸 (같으면 앞 칸). '에이스의 공 뺏기' 미션이 본다 */
const aceOf = (squad, star) => (star && star.slot) || squad.reduce((best, d, i) => (i && (!best || d.ovr > squad[best].ovr) ? i : best), 0);

/**
 * 상대 선수단. 단계의 tiers[].opp 와 난이도의 몫('쉬움' 은 opts.easyOpp, '조금 쉽게' 는 opts.soft)만큼 sim 능력치를 옮긴다 — 종합 능력 숫자가 아니라 경기에 들어가는 값이라
 * 경기 전 화면의 막대에도 그대로 보인다. 순위표를 굴리는 어림 계산(quicksim)은 종합 능력만 본다. band = 컵의 띠가 더하는 세기 (cup.js 의 cupFixture), null 이면 리그의 경기.
 * 컵의 날에는 리그의 깎는 값을 걸지 않는다: 막대에 보이는 세기가 그대로 뛰는 세기이고, 띠의 숫자(FB.cup.band)도 그렇게 재서 맞췄다
 */
export function oppSquad(state, clubId, band = null) {
  const list = squadOf(state, clubId, boostOf(state) + (band || 0));
  const cut = [band === null ? CB.tiers[state.club.tier].opp : null, state.opts.difficulty < 0 ? CB.opts.easyOpp : isSoft(state) ? softOf(state).opp : null].filter(Boolean);
  if (!cut.length) return list;
  return list.map((d, i) => {
    const stats = { ...d.stats };
    for (const c of cut) for (const k of Object.keys(c)) if (i || k === 'defense') stats[k] = Math.round(clamp(stats[k] + c[k], 1, 10) * 100) / 100;   // 골키퍼는 손(defense)만
    return { ...d, stats };
  });
}

/**
 * 난이도 · 길이 · 편의 선택지를 바꾼다. 모르는 값은 버린다. 난이도는 'level' 로 바꾼다: -1 | 'soft' | 0 | 1 (gen.js 의 diffOf 가 돌려주는 값 그대로, 되돌릴 때도 이 함수).
 * 'difficulty' 는 옛 이름이다: 세 칸만 알고, 고르면 '조금 쉽게' 는 풀린다.
 */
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
const withSp = (d, sp) => (sp ? { ...d, specials: { ...d.specials, ...sp.specials }, spPow: { ...d.spPow, ...sp.spPow } } : d);
/** 꾸밈 · 기술 · 필살기를 두 선수단에 싣는다 → [우리, 상대]. 동료는 유니폼만 함께 입고, 필드의 동료는 내가 조종할 때만 쓰는 기술(abilHand)을 받는다 */
function equip(state, mine, opp, oppId, ace) {
  const me = MY_SLOT[state.me.role], wear = gearDef(state), kit = wear && wear.kt ? { kt: wear.kt } : null, A = abilDef(state);
  const cupStar = state.book.seasons.some((x) => x.s === state.season.n - 1 && x.cup === 4);      // 지난 시즌에 컵을 든 선수의 구단: 가슴의 금색 별 (3.6). 그림만 읽는다
  const foe = foeGear(state, oppId, ace), foeA = foeAbil(state, oppId, ace), sp = foeSp(state, oppId, ace);
  return [
    mine.map((d, i) => (i === me ? withSp(plus(d, { gear: wear, abil: A.abil, cupStar }), spDef(state)) : plus(d, { gear: kit, abilHand: i ? A.hand : null, cupStar }))),
    opp.map((d, i) => withSp(plus(d, { gear: foe[i], abil: foeA[i] }), i === spSeat(state, oppId, ace) ? sp : null)),
  ];
}

/** 경기 전 화면의 값. 시즌이 끝났으면 null. plain = 써 보기와 훈련: 컵의 날이어도 리그의 경기로 본다 */
export function preview(state, { plain: bare = false } = {}) {
  const f = currentFixture(state);
  if (!f) return null;
  const cup = bare ? null : cupFixture(state), { opp: foe, home } = cup || f, rival = cup ? getClub(state.club.id).rival === foe : f.rival;      // 컵의 날의 상대와 홈 (home 은 결승이면 null)
  const plain = [mySquad(state), oppSquad(state, foe, cup ? cup.boost : null)], ace = aceOf(isSoft(state) ? squadOf(state, foe) : plain[1], starOf(state, foe));      // 조금 쉽게 해도 에이스는 그 사람이다 (gear.js 의 starSlot 과 같은 규칙)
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

/**
 * 킥오프: tries 를 올린 새 state 와 경기 의도. opts = { device, cutin, autoSwitch, ball, intro, controlScheme } (설정에서 온 값, 없으면 뺀다)
 * opts.plain = 써 보기와 훈련이 빌려 쓰는 길 (TOP_SPEC 16.1): 컵의 날이어도 리그의 연습 설정을 내고 aiMix · stylePow · golden 을 넣지 않는다.
 * options 와 context 에는 값이 있을 때만 칸을 적는다: T0 ~ T3 의 리그 경기의 설정은 시험판 9 와 글자까지 같다.
 * config.lineup 에는 선수 정의 객체가 들어 있다 (S-1). options.mySlot = 내 선수의 칸: 킥오프를 내 선수로 시작한다. 조종을 붙들어 두는 lockSlot(S-11)은 CA2 의 일이다.
 */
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

/**
 * 경기 맥락에 더하는 것. 있는 것만 적는다: { wear: { brand: 걸친 상표들 }, spon 상표, W 그 리그의 수당 (후원금을 셈한다: loop.js 의 sponRate),
 *   teach: { id, abil, key 세는 칸, need, have }, abil: [고른 기술], sp 필살기 id }
 */
function shopCtx(s, p) {
  const out = {}, me = p.squads[0][p.mySlot], brand = [...new Set(Object.values(me.gear || {}).map((id) => gearOf(id).brand).filter(Boolean))];
  if (brand.length) out.wear = { brand };
  if (s.spon.id && sponRate(s.spon.id, s.me.role, 1)) { out.spon = s.spon.id; out.W = CB.tiers[s.club.tier].W; }
  const teach = lessonCtx(s);
  if (teach) out.teach = teach;
  if (me.abil) { out.abil = me.abil.map((x) => x[0]); out.abilUse = Object.fromEntries(out.abil.map((id) => [id, s.me.abil.own[id][1]])); }      // 킥오프 때까지 성공한 횟수: 경기 중에 단계가 오르는 순간을 화면이 안다
  const sp = Object.values(me.specials).find(Boolean);
  if (sp) out.sp = sp;
  return out;
}

// ── 결과 적용 ─────────────────────────────────────────────────────────────────

const stale = (state, ctx) => !state.club || !state.season || seasonOver(state) || !ctx || ctx.seed !== state.seed || ctx.season !== state.season.n || ctx.round !== state.season.round || strayCup(state, ctx);
/** 컵의 날에 온 리그의 결과, 리그의 날에 온 컵의 결과, 지난 단계나 앞의 킥오프의 결과는 물리친다 (3.9) */
function strayCup(state, ctx) {
  const day = dayOf(state);
  return day.kind === 'cup' ? !ctx.cup || ctx.cup.stage !== day.stage || ctx.tries !== state.season.cup.tries : Boolean(ctx.cup);
}

/** 열 명의 평점 [{ id, team, slot, rate }] 과 경기 최우수 선수의 id (평점이 같으면 이긴 팀, 그다음 앞 번호). won = 이긴 팀 0 | 1 (컵: 판정승은 점수가 같다). 없으면 점수로 본다. myId = 내 선수: 셈(summary.mis)에 적힌 큰 장면까지 넣는다 */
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

/** 컵의 경기를 어떻게 이기고 졌는가 → null 정규 시간 | 'golden' 골든골 | 'on' · 'shots' · 'poss' 판정: 유효 슈팅, 슈팅, 점유율의 차례 (sim 의 judgeWinner 와 같다) */
function howOf(summary) {
  if (!summary.judged) return summary.golden ? 'golden' : null;
  const [a, b] = summary.teams || [{}, {}];
  return a.onTarget !== b.onTarget ? 'on' : a.shots !== b.shots ? 'shots' : 'poss';
}
/** 푸하하스상의 네 표시 (5.3): 감아 차기 1 · 먼 거리 2 · 공중 4 · 필살기 8. 리그와 컵의 골을 모두 센다 */
const fineOf = (mis, goals) => (mis['g.curl'] > 0 ? 1 : 0) | (mis['g.far'] > 0 ? 2 : 0) | (mis['g.air'] > 0 ? 4 : 0) | ((goals || []).some((g) => !g.assist && g.kind === 'special') ? 8 : 0);

/** 컵의 날을 넣는다 (제자리에서): 대진 · 상금 · 우승과 준우승의 인기도 · 책 → { cup: report.cup, coin 상금 }. raw = 내 기록. next = 다음 단계 1 | 2 | null */
function _cupDay(s, { gf, ga, win, how }, raw) {
  const f = cupFixture(s), c = s.season.cup, coin = _cupTurn(s, { gf, ga, win, how }), P = SB.cup.pop;
  const plus = c.end === 'win' ? P.win : c.end && f.stage === 2 ? P.second : 0;
  if (plus) s.me.pop = Math.min(CB.pop.max, round2(s.me.pop + plus));                 // 적힌 만큼 그대로 (리그 우승의 인기도와 같다)
  bookCup(s, raw, c.end ? cupMark(c) : 0);
  return { cup: { stage: f.stage, won: win, how, end: c.end, coin, next: c.end ? null : c.at, up: f.up }, coin };
}

/** 경기 요약을 넣는다. 이미 넣은 경기거나 다른 저장의 경기면 { ok: false, state } — 두 번 불러도 안전하다 */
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

/** 리그의 경기 하나를 시즌 기록에 더한다 (제자리에서). 컵의 경기는 지나지 않는다: book.cup.raw 에 모인다 (3.6) */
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

/** 경기 포기: 0 대 3. 경험치 · 수당 · 인기도 · 훈련 기회가 없고 평점은 바닥이다 (13.4 의 9). 컵이면 탈락이다: 거기까지 올라온 상금은 받는다 */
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

// ── 결과만 보기 (TOP_SPEC 4장) ────────────────────────────────────────────────

const resOf = (gf, ga) => (gf > ga ? 'W' : gf < ga ? 'L' : 'D');

/** 이번 시즌에 몇 번 남았고 오늘 쓸 수 있는가 → { left, why: null 쓸 수 있다 | 'tier' | 'none' 다 썼다 | 'cup' | 'rival' | 'last' | 'tries' }. why 가 있으면 화면은 단추를 그리지 않는다 (S-7) */
export function skipOf(state) {
  const K = SB.skip, S = state.season;
  if (!state.club || !S || state.club.tier < K.from) return { left: 0, why: 'tier' };
  const n = roundCount(state), left = Math.max(0, Math.floor(n * K.share) - (S.skips || []).length), day = dayOf(state);
  return { left, why: !day ? 'last' : !left ? 'none' : day.kind === 'cup' ? 'cup' : S.round >= n - K.lastKeep ? 'last' : currentFixture(state).rival ? 'rival' : S.tries > 0 ? 'tries' : null };
}

/** 라운드 하나를 동료들에게 맡긴다 (제자리에서): 결과 한 줄 · 동료의 골 · 기본 수당 · 순위표. 내 기록과 책에는 적지 않는다 (4.4). weak = 우리 구단의 세기를 낮추는 값 */
function _passRound(s, weak = 0) {
  const f = currentFixture(s), { score, mates } = earlyResult(s, f.round, weak), [gf, ga] = score;
  mates.forEach(([g, a], i) => { s.season.mates[i][0] += g; s.season.mates[i][1] += a; });
  s.season.results.push(`${resOf(gf, ga)}${gf}-${ga}`);
  s.wallet.coin += s.club.wage;
  return { f, score, others: _playRound(s, score) };
}

/** 이 라운드를 동료들에게 맡긴다 → { ok, why, state, report: { skip: true, season, round, home, opp, res, score, coin, xp, rank: { from, to }, others, ended } | null }. 화면보다 먼저 저장한다 (S-7) */
export function skipRound(state) {
  const { why } = skipOf(state);
  if (why) return { ok: false, why, state, report: null };
  const s = clone(state), from = s.season.round ? rankOf(s, s.club.id) : 0, lv = s.me.lv;
  const { f, score, others } = _passRound(s, SB.skip.weak);
  const xp = _addXp(s, CB.tiers[s.club.tier].xf * CB.xp.base);
  _slots(s, lv);
  s.season.skips.push(f.round);                                // 시계(clockOf)가 읽는다: 스페셜을 거두고 다음 라운드를 열기 앞에 적는다
  _dropDaySpecial(s);
  _turnRound(s, null);                                      // 넘긴 라운드의 셋도 지난 것으로 적는다: 적지 않으면 다음 라운드에 같은 셋이 또 나온다
  return { ok: true, why: null, state: s, report: { skip: true, season: s.season.n, round: f.round, home: f.home, opp: f.opp, res: resOf(...score), score, coin: s.club.wage, xp: xp.gain, rank: { from, to: rankOf(s, s.club.id) }, others, ended: false } };
}

/**
 * 초대장의 '지금 가기': 남은 라운드를 동료들이 대신 뛴다. 내 선수의 기록 · 평점 · 경험치는 그대로이고, 한 경기에 기본 수당만큼 받는다.
 * 시즌이 닫히면 보통의 시즌 끝과 같다(상금 · 기사 · 제안). 초대한 리그의 제안이 반드시 하나 있다 (transfer.js 의 calledOffer). 두 번 부르면 { ok: false }
 */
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

/**
 * 경기 앞에서 '다음 경기는 조금 쉽게' 단추를 권할 때의 말 → 글의 열쇠 | ''. 감독님의 말씀(season.tip)이 먼저고, 없으면 새 무대의 첫 경기 앞(그 단계를 뛴 시즌이 없고, 지난 시즌보다 위로 올라왔을 때).
 * 이미 '조금 쉽게' 나 '쉬움' 이면 권하지 않는다: 더 쉬운 칸은 스스로 고르게 둔다. 너무 쉽다는 말씀이면 그 말이고, 단추는 한 칸 위를 권한다
 */
export function softWord(state) {
  const S = state.season, H = state.history;
  if (S && S.tip === 'harder' && state.opts.difficulty < 1) return 'career.note.harder';
  if (!S || state.opts.difficulty < 0 || isSoft(state)) return '';
  if (S.tip === 'easier') return 'career.note.easier';
  const tier = state.club ? state.club.tier : 0;
  return S.round === 0 && H.length && tier > H[H.length - 1].tier && !H.some((h) => h.tier === tier) ? 'career.tip.stage' : '';
}

/**
 * '조금 쉽게 해도 괜찮다' 를 말할 때인가. 두 번 잇달아 졌거나(기권도 센다), 뛴 경기 하나를 크게 졌을 때. 말한 뒤에는 그 뒤로 두 번 더 잇달아 져야 다시 말한다: 같은 말이 두 경기 이어서 나오지 않는다.
 * 말한 라운드는 season.advisedAt 에 적는다(없으면 아직). season.advised 는 옛 판이 읽는 칸이라 함께 남긴다. 더 쉬운 칸(조금 쉽게 · 쉬움)에서는 말하지 않는다.
 */
function easierNow(s, report, mine) {
  const O = CB.opts, S = s.season, at = Number.isInteger(S.advisedAt) ? S.advisedAt : -1;
  if (s.opts.difficulty < 0 || isSoft(s) || report.res !== 'L') return false;
  if (at < 0 && !report.forfeit && report.score[1] - report.score[0] >= O.lossBig) return true;
  const run = S.results.filter((x, i) => i > at && mine(x, i)).slice(-O.lossAdvice);
  return run.length === O.lossAdvice && run.every((x) => x[0] === 'L');
}

/** 케이크에서 별이 있는 구단을 이겼다 (6.5): 책의 stars 에 적고 → { club, name 그 별, held 골을 넣지 못하게 막았는가, first 처음 이겼는가 } | null */
function _starDay(s, report, mis) {
  const x = report.res === 'W' && starOf(s, report.opp), list = s.book.stars;
  if (!x) return null;
  const first = !list.includes(report.opp);
  if (first) list.push(report.opp);
  return { club: report.opp, name: x.name, held: !(mis && mis['o.star.g'] > 0), first };
}
/** 이 경기가 남기는 기사: 한 날에 하나, 앞의 것부터 (10.4). 틀이 아직 없는 갈래는 지나친다 */
function _tell(s, report, kinds) {
  const foe = { foe: report.opp, foeL: getLeague(leagueOf(s, report.opp)).tier };
  for (const kind of kinds) if (!report.news && kind && _makeArticle(s, kind, foe)) report.news = kind;
}

/** 알림 띠에 쓸 쪽지(코드)를 모으고, 마지막 라운드였으면 시즌을 닫는다. 컵의 날(report.cup)에는 조언 · 라운드 넘기기 · 시즌 닫기를 지나지 않는다 (3.9) */
/** 다음 경기에 스페셜을 앞당길까 (문 K5): 오늘 스페셜 · 레벨 · 별 · 약속의 진행이 모두 없었고, 다음 경기에 걸린 것도 오늘과 같은 말이거나 없다. 컵케이크 리그부터 */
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

/**
 * 꾸밈과 기술의 뒷일 (8.5): 누적 → 단계 → 새로 열린 칸 → 선물 → 세트 → 새로 열린 물건과 오늘 본 물건. 기권한 경기는 뛴 수만 세고, 우승 선물만 준다.
 *   report.gear = { gift: 이번 화면이 알릴 선물 하나, open, seen, set: [{ id, brand, kind, coin }] }      세트의 상은 경기 수당(report.coin)에 넣지 않고 따로 적는다
 *   report.abil = { up: [[id, 새 단계]], open: [이번에 열린 칸], gift: 스타일과 함께 받은 기술 | '', lesson: 막 시작한 수업 | '' }
 */
function _after(s, report, { summary, ctx, spUsed }) {
  const played = !report.forfeit;
  _tally(s, played ? report.rec : null, { mvp: report.mvp, mis: report.mission.done });
  const up = played ? _grow(s, ctx.abil, summary.ab, ctx.sp, spUsed) : [];
  const open = _slots(s, report.xp.from.lv), gift = _styleGift(s);
  const next = report.teach && report.teach.next ? '' : _startLesson(s);
  _gifts(s);
  const set = _sets(s), ware = played ? _wares(s, summary) : { open: [], seen: [] };
  const learned = Boolean(report.teach && report.teach.done);              // 새 기술을 배운 날에는 선물을 다음 경기로 미룬다: 축하는 하나 (7.6)
  report.gear = { gift: learned ? [] : _tellGift(s), ...ware, set };
  report.abil = { up, open, gift, lesson: next };
}
