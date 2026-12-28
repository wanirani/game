// src/ui/screens/career_hub.js — 도전 모드 허브의 '운동장' 탭과 도전 모드 설정 (docs/CAREER_SPEC.md 14장). 담당 ui.
//# allFunctionsCalledOnLoad
// 스페셜 미션이 걸린 경기면 금색 띠와 일정의 금색 칸이 먼저 알린다.
// 뒤 그림이 우리 동네 운동장이고 리그가 오르면 자란다. 왼쪽에 다음 상대가 가장 크고, 가운데 내 유니폼, 오른쪽에 순위표. 들어오자마자 결정 한 번이면 경기 전 화면이다.
// params = { state, memory(저장되지 않는 곳), level(난이도의 칸) → 새 state } → 'play' | 'end' | 'tab.player' | 'tab.league' | 'shop'(상점. 'shop.spon' · 'shop.abil' 은 그 자리로) | 'options' | 'news' | 'keep'(저장하기) | 'call'(초대장) | 'back'

import { t } from '../text.js';
import { el, num, careerBar, leagueTable, shirtOf, groundOf, tint, crest, clubName, gate, cue, softTip } from './career_parts.js';
import { s as svg } from '../career_art.js';
import { getClub, clubLines, clubShort, leagueOfTier, leagueTag } from '../../data/career/leagues.js';
import { preview, softWord } from '../../career/match.js';
import { diffOf, DIFFS } from '../../career/gen.js';
import { fixtureAt, roundCount, seasonOver, rankOf, standings, callOf, myLeague } from '../../career/season.js';
import { CB } from '../../data/career/career_balance.js';
import { scoutReport } from '../../career/transfer.js';
import { slotOpen, spDef } from '../../career/ability.js';
import { sponList, lessonNow, titleOf } from '../../career/loop.js';
import { SHIP, SPON_RULE, LESSONS } from '../../data/career/loop.js';
import { AB_CATS, abilityOf } from '../../data/abilities.js';
import { wantInfo, freshAll, brandMark, abilMark, goodsPic } from './career_shop.js';
import { gearOf, FIRST_GIFT } from '../../data/career/gear.js';
import { gearDef } from '../../career/gear.js';
import { cardOf, wornKit, rankText, goalText, scoutLine, crowdText } from '../career_view.js';

/** 내 이번 시즌 한 줄: 포지션마다 세는 것이 다르다 */
export function recordLine(st) {
  const r = st.season.my.raw;
  if (!r.m) return t('career.look.rec.none');
  const s = t('career.look.rec.' + st.me.role, { m: r.m, g: r.g, a: r.a, st: r.st, sv: r.sv, p: r.p });
  return st.season.my.m ? `${s}, ${t('career.look.rate', { n: (st.season.my.rateSum / st.season.my.m).toFixed(1) })}` : s;
}

/** 일정 띠: 지난 경기는 결과(이기면 초록, 지면 빨강), 다음 경기는 하얀 칸 */
export function calendarStrip(parent, st) {
  const box = el('div', 'cr-cal', parent);
  const n = roundCount(st);
  for (let k = 0; k < n; k++) {
    const f = fixtureAt(st, k), r = st.season.results[k];
    const cell = el('div', 'cr-cd' + (r ? ' cr-cd-' + r[0].toLowerCase() : k === st.season.round ? ' cr-cd-now' : ''), box);
    el('span', null, cell, t(f.home ? 'career.cal.home' : 'career.cal.away'));
    cell.appendChild(crest(getClub(f.opp), 'cr-cd-crest'));
    el('b', 'k2-num', cell, r ? r.slice(1).replace('-', ':') : `${k + 1}R`);
    if (!r && k === st.season.round && st.quest && st.quest.on) cell.classList.add('cr-cd-sp');      // 스페셜 경기의 날
  }
  return box;
}

/**
 * 상점에서 지금 할 일 하나 (SHOP_SPEC 5.6): 후원 제안 → 열렸는데 비어 있는 필살기나 기술 칸 → 듣고 있는 수업(시즌이 끝났으면 뛸 경기가 없으므로 뺀다).
 * → { value 누르면 갈 곳, a 큰 글, b 작은 글, mark 상표, abil 배우는 기술, bar 0…1 } | null
 */
function shopCall(st, over) {
  if (SHIP.sponsor && st.me.lv >= SPON_RULE.lv && st.spon && !st.spon.id) { const x = sponList(st)[0]; if (x) return { value: 'shop.spon', a: t('career.hub.spon'), b: t('career.hub.spon.go'), mark: x.id }; }
  if (SHIP.special && slotOpen(st, 'sp') && st.me.sp && !st.me.sp.slots.first) return { value: 'shop.abil', a: t('career.hub.sp'), b: t('career.hub.sp.go') };
  const c = SHIP.abil.length && st.gear ? AB_CATS.find((k) => st.gear.fresh.includes('slot.' + k) && slotOpen(st, k) && !st.me.abil.wear[k]) : null;      // 한 번 들여다본 칸은 비워 두어도 다시 부르지 않는다
  if (c) return { value: 'shop.abil', a: t('career.hub.slot', { name: t('career.abil.slot.' + c) }), b: t('career.hub.slot.go') };
  const l = SHIP.lessons && !over ? lessonNow(st) : null;
  return l ? { value: 'shop.abil', a: t('career.teach.hub', { title: t(`career.teach.${l.id}.t`), a: l.a, b: l.b }), b: t(st.me.role === 'DF' && l.id === 'T08' ? 'career.teach.T08.g.DF' : `career.teach.${l.id}.g`, { n: l.b }), bar: Math.min(1, l.a / l.b), abil: l.abil || LESSONS.find((x) => x.id === l.id).abil } : null;
}

/** 두 줄로 크게 적는 이름 */
function twoLines(kit, parent, a, b) {
  const n = kit.enter(el('b', 'k2-cut cr-big', parent), 'left');
  n.append(a);
  if (b) n.append(document.createElement('br'), b);
  return n;
}

/** 상대의 승 무 패 */
const wdl = (st, id) => { const r = standings(st).find((x) => x.club === id); return r && r.p ? t('career.look.wdl', { w: r.w, d: r.d, l: r.l }) : ''; };

export default function careerHub(ui, { state: st, memory = false, level = null }) {
  const over = seasonOver(st);
  const pre = over ? null : preview(st);
  const call = over ? null : callOf(st);
  const me = getClub(st.club.id);
  return ui.screen({
    k2: 'dense', name: 'career_hub', cls: 'cr-hub', back: 'back', focusKey: 'go', onAlt: (kit) => kit.close('options'),
    onNav: (dir, kit) => {                                  // 아랫줄에서 위로: 초대장(없으면 감독님의 말씀이나 상점의 할 일)이 먼저다. 가까운 칸을 찾는 셈으로는 오른쪽 위의 '저장하기' 로 건너뛴다
      const it = kit.at, to = dir === 'up' && it && (it === kit.main || it.g === kit.foot) && ['call', 'tip', 'todo'].map((k) => kit.c.items.find((x) => x.key === k)).find(Boolean);
      if (to) kit.focusOn(to);
      return !!to;
    },
    build(s, kit) {
      kit.bg(groundOf(st.club.tier)).classList.add('cr-hub-bg');
      tint(s, me);
      careerBar(kit, st, { tab: 'home', memory, keep: true });
      if (pre) kit.after(1200, () => ui.warmMatch({ tier: st.club.tier, special: !!spDef(st) }));      // 여기서 쉬는 동안 다음 경기의 것을

      // 다음 상대
      const L = el('div', 'cr-foe', s);
      if (pre) {
        const opp = getClub(pre.opp);
        const last = pre.round + 1 === roundCount(st);
        const eye = el('div', 'cr-foe-eye', L);
        el('span', null, eye, `${leagueTag(myLeague(st))} ${last ? `${t('career.hub.season', { n: st.season.n })} ${t('career.hub.last')}` : t('career.hub.season.now', { season: st.season.n, round: pre.round + 1 })}, ${t(pre.home ? 'career.look.homeGame' : 'career.look.awayGame')}`);
        if (pre.rival) el('b', 'cr-hot', eye, t('career.pre.rival'));
        twoLines(kit, L, ...clubLines(opp));
        const r = el('div', 'cr-foe-row', L);
        r.appendChild(crest(opp, 'cr-foe-crest'));
        const tx = el('div', null, r);
        const rec = st.season.round ? wdl(st, pre.opp) : '';
        el('b', null, tx, rankText(st, pre.ranks[1]) + (rec ? ', ' + rec : ''));
        el('span', 'k2-sm', tx, crowdText(st, pre));
      } else {
        el('div', 'cr-foe-eye', L, `${leagueTag(myLeague(st))} ${t('career.hub.season', { n: st.season.n })}`);
        twoLines(kit, L, t('career.look.final'), t('career.post.rank', { n: rankOf(st, st.club.id) }));
        const r = el('div', 'cr-foe-row', L);
        r.appendChild(crest(me, 'cr-foe-crest'));
        el('b', null, el('div', null, r), wdl(st, st.club.id));
      }
      // 감독님의 말씀이 있으면 그것을, 다음은 상점에서 지금 할 일을, 없으면 이번 시즌에 바라볼 것을 (스페셜 경기의 날에도 금색 띠 아래에 한 줄로 남는다). 시즌이 끝났으면 기다리는 제안을
      const sp = pre && pre.special, tip = st.season.tip, todo = sp || call || tip ? null : shopCall(st, over);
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
        el('b', 'k2-cut', r, t('career.special.hub'));
        el('span', null, r, `${t(sp.key + '.who')}: ${t(sp.key + '.t')}`);
      }
      if (tip === 'easier' && level && softWord(st)) softTip(kit, say, { say: softWord(st), was: diffOf(st), set: level, open: gate(300) });
      else if (tip) {
        el('p', 'cr-tip-t', say, t('career.note.' + tip));
        kit.item(el('button', 'k2-item cr-link', say, t('career.tip.go')), { key: 'tip', value: 'options' });
      } else if (todo) {
        const b = el('button', 'cr-call cr-todo' + (todo.bar === undefined ? '' : ' cr-todo-lesson'), say);
        if (todo.mark) brandMark(todo.mark, b); else if (todo.abil) abilMark(todo.abil, b);
        const x = el('span', null, b);
        el('b', null, x, todo.a);
        el('i', null, x, todo.b);
        if (todo.bar !== undefined) el('i', null, el('u', 'cr-todo-bar', x)).style.setProperty('transform', `scaleX(${todo.bar.toFixed(3)})`);
        kit.item(b, { key: 'todo', value: todo.value });
      } else if (over) el('p', null, say, t('career.goal.wait'));
      else if (!call) {
        const sc = scoutReport(st);
        if (!sp) el('span', 'k2-sm', say, t('career.goal.head'));
        el('p', null, say, sc.open ? scoutLine(sc) : goalText(st)[0]);
      }
      calendarStrip(L, st);

      // 내 유니폼
      const p = cardOf(st, false);
      const M = kit.enter(el('div', 'cr-hub-me', s), 'fade');
      shirtOf(kit, M, { club: me, gear: wornKit(st), name: p.name, no: p.no, w: kit.phone ? 200 : 236 });
      el('div', 'cr-hub-cap', M, t('career.look.role', { role: t('career.role.' + p.role), n: p.ovr }));
      const badge = SHIP.titles ? titleOf(st) : null;
      if (badge) el('div', 'cr-hub-title', M, t('career.title.line', { title: t(badge) }));

      // 순위
      const R = kit.enter(el('div', 'cr-hub-r k2-plate', s), 'right');
      leagueTable(kit, R, st, standings(st), false);
      const ld = el('div', 'cr-hub-rec', R);
      el('span', 'k2-sm', ld, t('career.look.mine'));
      el('b', null, ld, recordLine(st));

      kit.act(over ? t('career.hub.toEnd') : t('career.hub.go'), { key: 'go', value: over ? 'end' : 'play' }).el.classList.add('cr-next');
      const g = kit.subs([...(st.news.length ? [{ label: t('career.look.news'), key: 'news', value: 'news' }] : []), { label: t('career.look.opts'), key: 'opt', value: 'options' }]);
      g.items[g.items.length - 1].el.classList.add('cr-hub-opt');
      const want = wantInfo(st), fresh = freshAll(st), hello = SHIP.hats && st.gear && !st.gear.first;      // 처음에는 받을 모자, 살 수 있는 목표가 먼저, 그다음 새로 열린 것, 없으면 목표까지 남은 코인
      const tell = hello ? t('career.shop.free') : want && want.ready ? t('career.style.ready') : fresh ? t('career.style.newN', { n: fresh }) : want && want.left ? t('career.style.toGo', { n: num(want.left) }) : '';
      // 상점의 판: 지금 볼 만한 물건의 그림과 함께. 새것이나 받을 것이 있으면 노란 띠가 선다
      const hot = hello || !!fresh || !!(want && want.ready), b = kit.enter(el('button', 'cr-hub-shop' + (hot ? ' cr-hub-shop-hot' : ''), s), 'fade');
      const has = Object.values(gearDef(st) || {}), show = [want && want.ready ? want.id : '', hello ? FIRST_GIFT.pick[0] : '', ...(st.gear ? st.gear.fresh.slice().reverse() : []), want ? want.id : '', has[has.length - 1], 'hd_rear'].find((k) => gearOf(k) || abilityOf(k));
      if (gearOf(show)) goodsPic(kit, gearOf(show), b, me); else abilMark(show, b);
      const x = el('span', null, b);
      el('b', 'k2-cut', x, t('career.shop.title'));
      el('i', null, x, tell || t('career.shop.sub'));
      kit.item(b, { key: 'shop', value: 'shop' });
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

/**
 * 초대장의 창 (SHOP_SPEC 7.1). 손가락은 답을 고르기만 하고, 고른 답을 한 번 더 누르거나 결정 판을 누르면 정해진다 (시즌 끝의 제안과 같은 손).
 * 골라져 있는 것은 잃을 것이 없는 '다 뛰기' 다. → 'stay' | 'now'
 */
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
      el('p', null, L, t('career.call.body', { from: myLeague(st).short, place: lg.place, n }));
      el('h3', 'cr-lg-h', L, t('career.call.clubs', { league }));
      const g8 = el('div', 'cr-sc-clubs', L);
      for (const id of st.leagues[lg.id].clubs) { const c = getClub(id), x = el('div', null, g8); x.appendChild(crest(c, 'cr-sc-crest')); el('span', null, x, clubShort(c)); }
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
