// src/ui/screens/career_hub.js — 허브의 '운동장' 탭과 도전 모드 설정 (CAREER_SPEC 14장). 담당 ui.
//# allFunctionsCalledOnLoad
// 자세한 말: docs/career/WHY.md 73

import { t, clean, addText } from '../text.js';
import { el, num, careerBar, leagueTable, tableRows, shirtOf, groundOf, tint, crest, cupMark, cupRound, cupScore, skyText, stakeText, foeRank, jump, openBoard, clubName, gate, cue, softTip } from './career_parts.js';
import { s as svg } from '../career_art.js';
import { getClub, clubLines, clubShort, leagueOfTier, leagueTag } from '../../data/career/leagues.js';
import { topClub } from '../../data/career/clubs_top.js';
import { SB } from '../../data/career/season_balance.js';
import { dayOf, calendarOf } from '../../career/cup.js';
import { stakeOf, heavy, cupNew } from '../../career/stake.js';
import { lineOf, issueNow, renderArticle } from '../../career/news.js';
import { toast } from '../toast.js';
import { DRILLS } from '../practice.js';
import { rareFont } from '../rarefont.js';
import { preview, softWord } from '../../career/match.js';
import { diffOf, DIFFS } from '../../career/gen.js';
import { fixtureAt, roundCount, seasonOver, rankOf, standings, callOf, myLeague } from '../../career/season.js';
import { CB } from '../../data/career/career_balance.js';
import { scoutReport } from '../../career/transfer.js';
import { slotOpen, spDef, spPend, spChoices } from '../../career/ability.js';
import { sponList, lessonNow, lessonList, spWaits, titleOf } from '../../career/loop.js';
import { SHIP, SPON_RULE, LESSONS, SP_LESSONS, SP_OPEN } from '../../data/career/loop.js';
import { AB_CATS, abilityOf } from '../../data/abilities.js';
import { wantInfo, freshAll, brandMark, abilMark, bestOf, teachText, goodsPic } from './career_shop.js';
import { gearOf, FIRST_GIFT } from '../../data/career/gear.js';
import { gearDef, NEWS12 } from '../../career/gear.js';
import { wishRow } from './career_league.js';
import { cardOf, wornKit, rankText, goalText, scoutLine, crowdText } from '../career_view.js';
import { dialog } from '../stagekit.js';

/** 소식 한 장 (GROW_SPEC 8.7) … (WHY qtrp) */
export function newsCards(ui, kit, list, saw) {
  const [now, ...rest] = list.slice(0, 2);
  if (!now || !saw) return;
  kit.after(420, () => dialog(ui, {
    title: t('career.up.title'), cells: [{ label: t('common.ok'), value: 'ok', key: 'ok' }, ...(now[2] ? [{ label: t('career.hub.yard'), value: 'yard', key: 'yard', sfx: 'ui_start' }] : [])], back: 'ok', under: kit.c, name: 'career_up',
    build(box) { box.classList.add('cr-upcard'); for (const x of now[1]) el('p', null, box, x); },
  }).then((v) => { if (v !== 'ok' && v !== 'yard') return; saw(...now[0]); if (!kit.alive()) return; if (v === 'yard') kit.close(now[2]); else newsCards(ui, kit, rest, saw); }));
}
/** 허브가 알릴 것. 11.1 의 장이 있으면 훈련장 … (WHY kqmm) */
function hubNews(st) {
  const F = (st.gear && st.gear.fresh) || [], has = (k) => F.includes('up.' + k), out = [];
  if (has('111')) out.push([['up.111'], [t('career.up.111'), ...(st.me.rebuild === 1 ? [t('career.rebuild.hub')] : []), t(has('110') ? 'career.up.110.top' : 'career.up.111.top')]]);
  else if (has('110') && !has('rebuild')) out.push([['up.110'], ['', '.look', '.cut', '.top'].map((x) => t('career.up.110' + x)), SHIP.yard && 'yard']);
  for (const k of ['sp3', 'sp2']) if (has(k)) { out.push([['up.sp2', 'up.sp3'], [t('career.up.' + k)]]); break; }
  if (has('111') && SHIP.sp3 && st.me.role !== 'GK' && st.me.lv < SP_OPEN[1]) out[0][1].splice(1, 0, t(SHIP.third ? 'career.up.111.sp3' : 'career.up.111.sp', { a: SP_OPEN[1], b: SP_OPEN[2] }));
  if (st.gear && !st.gear.seen.includes(NEWS12)) out.push([[NEWS12], ['', '.look'].map((x) => t('career.up.120' + x))]);
  return out;
}

/** 내 이번 시즌 한 줄: 포지션마다 세는 것이 다르다 */
export function recordLine(st) {
  const r = st.season.my.raw;
  if (!r.m) return t('career.look.rec.none');
  const s = t('career.look.rec.' + st.me.role, { m: r.m, g: r.g, a: r.a, st: r.st, sv: r.sv, p: r.p });
  return st.season.my.m ? `${s}, ${t('career.look.rate', { n: (st.season.my.rateSum / st.season.my.m).toFixed(1) })}` : s;
}

const FULL = 10, SEE = 8, BACK = 2;                // 이만큼까지는 모두 그리고, 넘으면 지금을 낀 여덟 칸(앞의 둘 · 지금 · 뒤의 다섯)만
/** 일정 띠: 지난 경기의 결과, 다음 경기 … (WHY cdcv) */
function calendarStrip(ui, kit, parent, st) {
  const all = calendarOf(st), today = dayOf(st), S = st.season;
  const now = today ? all.findIndex((d) => d.kind === today.kind && (d.kind === 'cup' ? d.stage === today.stage : d.round === today.round)) : -1;
  if (st.club.tier < SB.cup.from) all.push({ kind: 'lock' });
  const n = all.length > FULL ? SEE : all.length, from = Math.max(0, Math.min(all.length - n, (now < 0 ? all.length : now) - BACK));
  const box = el('button', 'cr-cal cr-cal-' + (n > SEE ? 'thin' : 'wide'), parent);
  const more = (k) => { if (k > 0) el('i', 'cr-cal-more k2-num', box, t('career.cal.more', { n: k })); };
  more(from);
  for (let k = from; k < from + n; k++) {
    const d = all[k], on = k === now ? ' cr-cd-now' : '';
    if (d.kind !== 'league') {                             // 컵의 날
      const won = d.res && d.res[0] === 'W', cell = el('div', 'cr-cd cr-cd-cup' + (d.kind === 'lock' ? ' cr-cd-lock' : d.rest ? ' cr-cd-rest' : d.res ? (won ? ' cr-cd-won' : ' cr-cd-lost') : '') + on, box);
      el('span', null, cell, d.kind === 'lock' ? t('career.cup.name') : cupRound(d.stage));
      cell.appendChild(cupMark('cr-cd-mark', true));
      if (d.res && !d.rest) el('b', 'k2-num', cell, cupScore(d.res));
      continue;
    }
    const f = fixtureAt(st, d.round), r = S.results[d.round];
    const cell = el('div', 'cr-cd' + (r ? ' cr-cd-' + r[0].toLowerCase() : on) + (d.skip ? ' cr-cd-skip' : ''), box);
    el('span', null, cell, t(f.home ? 'career.cal.home' : 'career.cal.away'));
    cell.appendChild(crest(getClub(f.opp), 'cr-cd-crest'));
    el('b', 'k2-num', cell, r ? r.slice(1).replace('-', ':') : `${d.round + 1}R`);
    if (!r && on && st.quest && st.quest.on) cell.classList.add('cr-cd-sp');      // 스페셜 경기의 날
  }
  more(all.length - from - n);
  let hit = null;
  box.addEventListener('click', (ev) => { hit = ev.target.closest('.cr-cd-cup'); }, true);
  box.dataset.label = t('career.league.fixtures');
  box.setAttribute('aria-label', box.dataset.label);
  kit.item(box, { key: 'cal', press: (byKey) => {
    const cup = byKey ? null : hit;
    hit = null;
    if (cup && cup.classList.contains('cr-cd-lock')) { toast(ui, t('career.cup.locked')); return undefined; }
    if (cup) return 'board';
    jump.league = 'fixtures';
    return 'tab.league';
  } });
  return box;
}

/** 오늘의 신문: 오늘 기사의 제목이 먼저 … (WHY gjeb) */
function paperLines(st) {
  const line = lineOf(st), a = st.season.round ? st.news[st.news.length - 1] : null, cup = !!line && String(line.id).startsWith('cup.');
  const mine = a && a.s === st.season.n && a.issue === issueNow(st) && !(cup && a.kind === 'special') ? clean(renderArticle(a).head) : '';      // 컵을 뛴 날에는 지난 라운드의 스페셜 기사보다 컵의 줄이 새 소식이다
  return mine || line ? [mine || clean(line.text), mine && line ? clean(line.text) : ''] : null;
}

/** 상점에서 지금 할 일 하나 (SHOP_SPEC 5.6) … (WHY swcm) */
function shopCall(st, over) {
  if (SHIP.sponsor && st.me.lv >= SPON_RULE.lv && st.spon && !st.spon.id) { const x = sponList(st)[0]; if (x) return { value: 'shop.spon', a: t('career.hub.spon'), b: t('career.hub.spon.go'), mark: x.id }; }
  if (SHIP.special && slotOpen(st, 'sp') && st.me.sp && !st.me.sp.slots.first) return { value: 'shop.abil', a: t('career.hub.sp'), b: t('career.hub.sp.go') };
  if (spPend(st).length) return { value: 'shop.abil', a: t('career.hub.sp'), b: t(st.me.role === 'GK' ? 'career.sp.gk.more' : 'career.hub.sp.go') };      // 수업을 마쳤다: 고를 때까지 부른다
  const c = SHIP.abil.length && st.gear ? AB_CATS.find((k) => st.gear.fresh.includes('slot.' + k) && slotOpen(st, k) && !st.me.abil.wear[k]) : null;      // 한 번 들여다본 칸은 비워 두어도 다시 부르지 않는다
  if (c) return { value: 'shop.abil', a: t('career.hub.slot', { name: t('career.abil.slot.' + c) }), b: t('career.hub.slot.go') };
  const l = SHIP.lessons && !over ? lessonNow(st) : null, L = l && [...LESSONS, ...SP_LESSONS].find((x) => x.id === l.id);
  const n = SHIP.sp3 && !over && st.gear && !(L && L.sp) ? [2, 3].find((k) => st.gear.fresh.includes('slot.sp' + k) && !spChoices(st, k > 2 ? 'third' : 'second').length) : 0;      // 필살기 수업이 열렸다: 한 번 들여다볼 때까지
  if (n) return { value: 'shop.abil', a: t('career.sp.open' + n), b: t(!SHIP.third && lessonList(st).filter((x) => x.sp && !x.done).length > 1 ? 'career.sp.lesson.two' : 'career.sp.lesson') };
  return l ? { value: 'shop.abil', a: t('career.teach.hub', { title: t(`career.teach.${l.id}.t`), a: l.a, b: l.b }), b: teachText(st, l), bar: Math.min(1, l.a / l.b), abil: L.sp ? bestOf(st, L.sp) : L.abil } : null;
}

/** 다른 할 일이 없는 날의 못 딴 연습 메달 하나 … (WHY tmaj) */
function medalCall(st) {
  const had = (st.train && st.train.medal) || {}, m = (d) => had[d.id] || 0, low = Math.min(...DRILLS.map(m)), list = DRILLS.filter((d) => m(d) === low);
  return low > 2 || seasonOver(st) || !(st.season.round || st.history.length) ? null : { drill: list[(st.season.n + st.season.round) % list.length].id, m: low + 1 };
}
let words = null;                                   // 수련의 글은 처음 쓸 때 받는다
const drillWords = () => words || (words = Promise.all([import('../../data/text_practice.js'), import('../text_modes.js')]).then(([x]) => { addText(x.PRACTICE_TEXT); return true; }, () => (words = null)));

const TOP = 4;                                      // 구장 · 하늘 · 서포터스가 있는 리그: 컵케이크부터

/** 두 줄로 크게 적는 이름 */
function twoLines(kit, parent, a, b) {
  const n = kit.enter(el('b', 'k2-cut cr-big', parent), 'left');
  n.append(a);
  if (b) n.append(document.createElement('br'), b);
  return n;
}

/** 상대의 승 무 패 (컵에서는 그 구단의 리그에서) */
const wdl = (st, id, lid) => { const r = standings(st, lid).find((x) => x.club === id); return r && r.p ? t('career.look.wdl', { w: r.w, d: r.d, l: r.l }) : ''; };

/** 대진표는 이 화면 위에서 열고 닫으면 돌아온다 */
export default async function careerHub(ui, o) {
  let state = o.state;
  const level = o.level ? (v) => (state = o.level(v)) : null, saw = o.saw ? (...ids) => (state = o.saw(...ids)) : null;
  for (;;) {
    const medal = shopCall(state, false) ? null : medalCall(state);
    const v = await hub(ui, { ...o, state, level, saw, medal: medal && (await drillWords()) ? medal : null });
    if (v !== 'board') return v;
    await openBoard(ui, state);
  }
}

function hub(ui, { state: st, memory = false, level = null, medal = null, saw = null }) {
  const over = seasonOver(st), tier = st.club.tier;
  const pre = over ? null : preview(st);
  const call = over ? null : callOf(st);
  const me = getClub(st.club.id);
  return ui.screen({
    k2: 'dense', name: 'career_hub', cls: 'cr-hub', back: 'back', focusKey: 'go', onAlt: (kit) => kit.close('options'),
    onNav: (dir, kit) => {                                  // 아랫줄에서 위로: 초대장이나 할 일이 먼저다. 가까운 칸을 찾는 셈으로는 '저장하기' 로 건너뛴다
      const it = kit.at, to = dir === 'up' && it && (it === kit.main || it.g === kit.foot) && ['call', 'tip', 'todo', 'cal'].map((k) => kit.c.items.find((x) => x.key === k)).find(Boolean);
      if (to) kit.focusOn(to);
      return !!to;
    },
    build(s, kit) {
      kit.bg(groundOf(tier)).classList.add('cr-hub-bg');
      tint(s, me);
      careerBar(kit, st, { tab: 'home', memory, keep: true });
      if (pre) kit.after(1200, () => ui.warmMatch({ tier: st.club.tier, special: !!spDef(st), squads: pre.squads }));      // 여기서 쉬는 동안 다음 경기의 것을

      // 다음 상대
      const L = el('div', 'cr-foe', s);
      if (pre) {
        const opp = getClub(pre.opp), cup = pre.cup || null;
        const last = pre.round + 1 === roundCount(st), season = t('career.hub.season', { n: st.season.n });
        const eye = el('div', 'cr-foe-eye', L), where = t(pre.home ? 'career.look.homeGame' : 'career.look.awayGame');
        if (cup) {
          el('b', 'cr-hot cr-foe-cup', eye, t('career.cup.day', { round: cupRound(cup.stage) })).prepend(cupMark('cr-eye-mark', true));
          el('span', null, eye, cup.home === null ? t('career.stage.neutral') : where);
        } else {
          el('span', null, eye, `${leagueTag(myLeague(st))} ${tier >= TOP ? season + (last ? ` ${t('career.hub.last')}` : '') : `${last ? `${season} ${t('career.hub.last')}` : t('career.hub.season.now', { season: st.season.n, round: pre.round + 1 })}, ${where}`}`);
          if (pre.rival) el('b', 'cr-hot', eye, t('career.pre.rival'));
        }
        const names = clubLines(opp); // 말씀이 있는 날에는 한 줄로
        if (st.season.tip) twoLines(kit, L, names.join(' ').trim()).classList.add('cr-foe-one'); else twoLines(kit, L, ...names);
        const r = el('div', 'cr-foe-row', L);
        r.appendChild(crest(opp, 'cr-foe-crest'));
        const tx = el('div', null, r);
        const rec = st.season.round ? wdl(st, pre.opp, cup ? cup.lid : undefined) : '';
        el('b', null, tx, foeRank(st, pre) + (rec ? ', ' + rec : ''));
        // 컵케이크 리그부터는 구장과 하늘이 있다: 홈이면 하늘을, 원정이면 가는 곳을
        el('span', 'k2-sm', tx, tier >= TOP && !cup ? t(pre.home ? 'career.hub.next.home' : 'career.hub.next.away', { n: pre.round + 1, sky: skyText(pre.stage && pre.stage.sky), ground: pre.venue }) : crowdText(st, pre));
      } else {
        el('div', 'cr-foe-eye', L, `${leagueTag(myLeague(st))} ${t('career.hub.season', { n: st.season.n })}`);
        twoLines(kit, L, t('career.look.final'), t('career.post.rank', { n: rankOf(st, st.club.id) }));
        const r = el('div', 'cr-foe-row', L);
        r.appendChild(crest(me, 'cr-foe-crest'));
        el('b', null, el('div', null, r), wdl(st, st.club.id));
      }
      // 감독님의 말씀 → 상점에서 지금 할 일 … (WHY wbya)
      const sp = pre && pre.special, tip = call && sp ? null : st.season.tip, todo = sp || call || tip ? null : shopCall(st, over) || (medal && { value: { act: 'drill', id: medal.drill }, medal, a: `${t('practice.title')}: ${t('practice.drill.' + medal.drill)}`, b: t('career.hub.coin', { n: Object.values(SB.medal)[medal.m - 1] }) });
      const say = el('div', 'cr-aim' + (sp || call ? ' cr-aim-sp' : ''), L);
      if (call) {                                              // 윗리그의 초대장: 다른 말보다 먼저
        const b = el('button', 'cr-call', say);
        b.appendChild(letter());
        const x = el('span', null, b);
        el('b', null, x, t('career.call.line', { league: leagueOfTier(call.tier)[0].ko }));
        el('i', null, x, t('career.call.go'));
        kit.item(b, { key: 'call', value: 'call' });
      }
      if (sp) {
        const r = kit.enter(el('div', 'cr-spday', say), 'left');
        el('b', 'k2-cut', r, t(pre.cup ? 'career.cup.sp' : 'career.special.hub'));
        el('span', null, r, `${t(sp.key + '.who')}: ${t(sp.key + '.t')}`);
      }
      const stake = over ? '' : cupNew(st) && !heavy(stakeOf(st)) ? `${t('career.cup.open')} ${t('career.cup.about')}` : stakeText(st), first = !st.season.round && tier >= TOP && !call;      // 새 리그의 첫 경기 앞에는 그 리그가 어떤 곳인지 한 번
      if (tip && level && softWord(st) === 'career.note.' + tip) softTip(kit, say, { say: softWord(st), was: diffOf(st), set: level, open: gate(300) });
      else if (tip) {
        el('p', 'cr-tip-t', say, t('career.note.' + tip));
        kit.item(el('button', 'k2-item cr-link', say, t('career.tip.go')), { key: 'tip', value: 'options' });
      }
      if (first) say.classList.add('cr-aim-first'), el('p', 'cr-stake', say, t(tier === TOP ? 'career.hub.league.4' : 'career.hub.league.5'));
      else if (stake && !(call && (sp || tip)) && !(sp && tip && kit.phone)) rareFont(ui.ctx, el('p', 'cr-stake', say, stake).textContent);      // 지금 걸린 것 한 줄은 할 일보다 위에 (초대장에 띠나 말씀이, 전화에서 띠에 말씀이 함께 있으면 자리가 없다)
      if ((!todo || todo.medal) && !over && !call && !tip && !stake && !first) {      // 걸린 것이 없는 날에는 이번 시즌에 바라볼 것
        const sc = scoutReport(st);
        if (!sp && !(kit.phone && todo) && tier < SB.cup.from) el('span', 'k2-sm', say, t('career.goal.head'));
        el('p', null, say, sc.open ? scoutLine(sc) : goalText(st)[0]);
      }
      if (todo) {
        const b = el('button', 'cr-call cr-todo' + (todo.bar === undefined ? '' : ' cr-todo-lesson'), say);
        if (todo.mark) brandMark(todo.mark, b); else if (todo.abil) abilMark(todo.abil, b); else if (todo.medal) el('em', 'cr-medal cr-medal-' + todo.medal.m, b, t('practice.medal.' + todo.medal.m));
        const x = el('span', null, b);
        el('b', null, x, todo.a);
        el('i', null, x, todo.b);
        if (todo.bar !== undefined) el('i', null, el('u', 'cr-todo-bar', x)).style.setProperty('transform', `scaleX(${todo.bar.toFixed(3)})`);
        kit.item(b, { key: 'todo', value: todo.value });
      } else if (over) el('p', null, say, t('career.goal.wait'));
      calendarStrip(ui, kit, L, st);

      // 내 유니폼
      const p = cardOf(st, false);
      const top = tier >= TOP ? topClub(me.id) : null, M = kit.enter(el('div', 'cr-hub-me' + (top ? ' cr-hub-top' : ''), s), 'fade');
      if (top) el('i', 'cr-hub-glow', M);                      // 우리 색의 빛 (움직이지 않는다)
      shirtOf(kit, M, { club: me, gear: wornKit(st), name: p.name, no: p.no, w: top ? (kit.phone ? 164 : 200) : kit.phone ? 200 : 236 });
      el('div', 'cr-hub-cap', M, t('career.look.role', { role: t('career.role.' + p.role), n: p.ovr }));
      const badge = SHIP.titles ? titleOf(st) : null;
      if (badge) el('div', 'cr-hub-title', M, t('career.title.line', { title: t(badge) }));
      if (top) { el('b', 'cr-hub-home', M, t('career.hub.home', { ground: top.ground })); el('div', 'cr-hub-title', M, t('career.hub.fans', { fans: top.fans[0] })); rareFont(ui.ctx, top.ground + top.fans[0]); }

      // 순위
      const R = kit.enter(el('div', 'cr-hub-r k2-plate', s), 'right');
      const [rows, gap] = tableRows(st), tb = leagueTable(kit, R, st, rows, false);
      if (gap > 0) tb.body.children[gap].classList.add('cr-tr-gap');
      const ld = el('div', 'cr-hub-rec', R);
      el('span', 'k2-sm', ld, t('career.look.mine'));
      el('b', null, ld, recordLine(st));
      if (wishRow(ui.ctx, R, st)) R.classList.add('cr-hub-wish');
      // 오늘의 신문 한 줄: 내 기록 아래의 신문지 띠. 누르면 신문이다
      const paper = paperLines(st);
      let small = null;
      if (paper) {
        const b = el('button', 'cr-hub-paper', R);
        el('b', null, b, paper[0]);
        if (paper[1]) small = el('span', null, b, paper[1]);
        rareFont(ui.ctx, paper.join(' '));
        b.dataset.label = paper[0];
        kit.item(b, { key: 'paper', value: st.news.length ? 'news' : 'tab.league' });
        R.classList.add('cr-hub-news');
      }

      const go = kit.act(over ? t('career.hub.toEnd') : t('career.hub.go'), { key: 'go', value: over ? 'end' : 'play' }).el;
      go.classList.add('cr-next');
      if (paper) kit.onLay(() => { ld.hidden = false; for (const x of [small, ld]) if (x) { x.hidden = false; x.hidden = R.offsetTop + R.offsetHeight > go.offsetTop - 6; } });      // 자리가 모자라면 작은 줄이, 그다음 내 기록이 비킨다
      const more = SHIP.yard && paper && st.season.round && ((st.train && st.train.hand) || 0) < CB.hand.cap;      // 경기를 뛴 뒤, 받을 훈련이 남은 동안만 (GROW_SPEC 4.4). 그동안 '지난 기사' 는 비킨다: 바로 위의 신문이 같은 기사를 연다
      const g = kit.subs([...(more ? [{ label: t('career.hub.yard'), key: 'yard', value: 'yard', sfx: 'ui_start' }] : st.news.length ? [{ label: t('career.look.news'), key: 'news', value: 'news' }] : []), { label: t('career.look.opts'), key: 'opt', value: 'options' }]);
      if (more) g.items[0].el.classList.add('cr-hub-yard');
      g.items[g.items.length - 1].el.classList.add('cr-hub-opt');
      const want = wantInfo(st), fresh = freshAll(st), hello = SHIP.hats && st.gear && !st.gear.first;      // 받을 모자 → 살 수 있는 목표 → 새로 열린 것 → 목표까지 남은 코인
      const pend = spPend(st).length > 0, wait = pend || (!over && spWaits(st));
      const tell = wait ? t(pend ? 'career.sp.wait.pick' : 'career.sp.wait') : hello ? t('career.shop.free') : want && want.ready ? t('career.style.ready') : fresh ? t('career.style.newN', { n: fresh }) : want && want.left ? t('career.style.toGo', { n: num(want.left) }) : '';
      // 상점의 판: 지금 볼 만한 물건의 그림과 함께. 새것이나 받을 것이 있으면 노란 띠가 선다
      const hot = wait || hello || !!fresh || !!(want && want.ready), b = kit.enter(el('button', 'cr-hub-shop' + (hot ? ' cr-hub-shop-hot' : ''), s), 'fade');
      const has = Object.values(gearDef(st) || {}), show = [want && want.ready ? want.id : '', hello ? FIRST_GIFT.pick[0] : '', ...(st.gear ? st.gear.fresh.slice().reverse() : []), want ? want.id : '', has[has.length - 1], 'hd_rear'].find((k) => gearOf(k) || abilityOf(k));
      if (gearOf(show)) goodsPic(kit, gearOf(show), b, me); else abilMark(show, b);
      const x = el('span', null, b);
      el('b', 'k2-cut', x, t('career.shop.title'));
      el('i', null, x, tell || t('career.shop.sub'));
      kit.item(b, { key: 'shop', value: 'shop' });
      newsCards(ui, kit, hubNews(st), saw);
    },
  });
}

/** 봉투 한 장 */
function letter() {
  const g = svg('svg', { viewBox: '0 0 40 30', class: 'cr-call-env', 'aria-hidden': 'true' });
  svg('path', { d: 'M1 1h38v28H1z', fill: '#fff' }, g);
  svg('path', { d: 'M1 1l19 16L39 1', fill: 'none', stroke: 'currentColor', 'stroke-width': 2.6 }, g);
  svg('circle', { cx: 20, cy: 17, r: 4.6, fill: '#c62c2c' }, g);
  return g;
}

/** 초대장의 창 (SHOP_SPEC 7.1). (WHY jgdf) */
export function careerCall(ui, { state: st }) {
  const lg = leagueOfTier(callOf(st).tier)[0], n = roundCount(st) - st.season.round, league = lg.ko, open = gate(400);
  let pick = 'stay';
  return ui.screen({
    k2: 'dense', name: 'career_call', cls: 'cr-callw', back: 'stay', focusKey: 'stay',
    build(s, kit) {
      kit.bg(groundOf(lg.tier)).classList.add('cr-end-bg');
      tint(s, getClub(st.club.id));
      kit.bar(t('career.call.title', { league }), { note: lg.place }).querySelector('.k2-back').classList.add('cr-back');
      const L = kit.enter(el('div', 'cr-callw-l', s), 'left');
      L.appendChild(letter());
      el('p', null, L, t('career.call.body', { from: leagueTag(myLeague(st)), place: lg.place, n }));
      el('h3', 'cr-lg-h', L, t('career.call.clubs', { league }));
      const up = st.leagues[lg.id].clubs, g8 = el('div', up.length > 8 ? 'cr-sc-clubs cr-sc-12' : 'cr-sc-clubs', L);
      for (const id of up) { const c = getClub(id), x = el('div', null, g8); x.appendChild(crest(c, 'cr-sc-crest')); el('span', null, x, clubShort(c)); }
      const R = kit.enter(el('div', 'cr-callw-r', s), 'right');
      const go = () => (open() ? pick : undefined), keys = ['stay', 'now'];
      const g = kit.group(R, { axis: 'y', follow: true, onPick: (i) => { pick = keys[i]; } });
      for (const [k, a, b] of [['stay', 'career.call.stay', 'career.call.keep'], ['now', 'career.call.now', 'career.call.now.body']]) {
        const x = el('button', 'cr-answer', R);
        el('b', 'k2-cut', x, t(a));
        el('span', null, x, t(b, { league }));
        x.dataset.label = t(a);
        let was = false;
        x.addEventListener('pointerdown', () => { was = kit.at === it; });
        const it = kit.item(x, { group: g, key: k, press: go, sfx: 'ui_ok', tap: false });
        x.addEventListener('click', () => { if (was && kit.alive()) kit.fire(it); });
      }
      kit.act(t('career.call.ok'), { key: 'go', press: go, sfx: 'ui_ok' }).el.classList.add('cr-btn-main');
      kit.after(30, () => cue(kit, 'paper'));
    },
  });
}

/** 도전 모드 설정: 난이도 · 길이 · 자동 포인트. set(key, value) 은 바로 저장한다 */
export function careerOptions(ui, { state: st, set }) {
  return ui.screen({
    k2: 'dense', name: 'career_options', cls: 'cr-opts', back: 'back', focusKey: 'level', onAlt: (kit) => kit.close('back', 'back'),
    build(s, kit) {
      kit.bg(groundOf(st.club.tier), 'deep');
      tint(s, getClub(st.club.id));
      kit.bar(t('career.opt.title'), { note: clubName(getClub(st.club.id)) }).querySelector('.k2-back').classList.add('cr-back');
      const list = kit.list('cr-opts-list');
      const row = (key, label, options, now = st.opts[key]) => {
        const it = kit.row(list, { key, label, choice: { options, at: Math.max(0, options.findIndex((o) => o.value === now)), as: 'cells', onChange: (v) => set(key, v) } });
        for (const c of it.el.querySelectorAll('.k2-cell')) c.classList.add('cr-seg-cell');
      };
      row('level', t('career.opt.diff'), DIFFS.map((v) => ({ value: v, label: t('career.opt.diff.' + v) })), diffOf(st));
      row('lengthMul', t('career.opt.len'), CB.opts.lengths.map((v) => ({ value: v, label: t('career.opt.len.' + v) })));
      row('autoAp', t('career.opt.autoAp'), [{ value: true, label: t('common.on') }, { value: false, label: t('common.off') }]);
      const n = el('div', 'cr-opts-note', s);
      el('p', null, n, t('career.opt.same'));
      el('p', null, n, t('career.opt.note'));
      kit.act(t('common.ok'), { key: 'done', value: 'back', how: 'back' }).el.classList.add('cr-btn-main');
    },
  });
}
