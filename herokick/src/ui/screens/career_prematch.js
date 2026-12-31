// src/ui/screens/career_prematch.js — 경기 전 (docs/CAREER_SPEC.md 14장). 담당 ui.
//# allFunctionsCalledOnLoad
// 자세한 말: docs/career/WHY.md 79

import { t, tk, keyDevice } from '../text.js';
import { el, num, careerBar, shirtOf, tint, crest, cupMark, cupRound, skyText, foeRank, headName, clubName, say as line, reel, groundOf, stakeText, cue, pop, gate, softTip } from './career_parts.js';
import { cupTree } from './career_post.js';
import { getClub, getLeague, clubLines, leagueTag } from '../../data/career/leagues.js';
import { topClub } from '../../data/career/clubs_top.js';
import { preview, skipOf, softWord, oppSquad } from '../../career/match.js';
import { stakeOf, heavy, cupNew } from '../../career/stake.js';
import { cupWinOf } from '../../career/cup.js';
import { teamBars } from '../../career/attrs.js';
import { CB } from '../../data/career/career_balance.js';
import { TEXT_CUP } from '../../data/career/text_cup.js';
import { myLeague } from '../../career/season.js';
import { SLOT_ROLES, diffOf, starOf } from '../../career/gen.js';
import { cardOf, wornKit, crowdText, vsText } from '../career_view.js';
import { rareFont } from '../rarefont.js';
import { howText, prizeTexts, aceText } from '../missionkit.js';
import { sponList } from '../../career/loop.js';
import { spDef, spWhere, slotOpen } from '../../career/ability.js';
import { SHIP } from '../../data/career/loop.js';
import { abilityOf } from '../../data/abilities.js';
import { commonSpecial } from '../../data/playerdef.js';
import { brandOf, gearOf } from '../../data/career/gear.js';
import { sponText, brandMark } from './career_shop.js';
import { newsCards } from './career_hub.js';

/** 상대 에이스와 그 기술, 오늘의 후원금: 많아야 두 줄 (SHOP_SPEC 5.7) */
function newsLines(st, p, X) {
  const ace = p.squads[1][p.ace], out = [], foe = ace && ace.abil && ace.abil[0], club = clubName(getClub(p.opp)), star = X.star;
  if (X.tier === SKY && X.head) out.push(line('career.star.face', { club, name: X.head }));      // 컵케이크의 간판 선수: 이름 한 줄
  else if (X.tier > SKY) {                                                                                       // 케이크의 별: 누구인지와 필살기
    const sp = star && star.sp && commonSpecial(star.sp);
    out.push(star ? line('career.star.foe', { club, name: star.name }) + (sp ? ' ' + line('career.star.sp', { sp: sp.name }) : '') : line('career.star.none', { club }));
  } else if (ace) out.push(foe ? t('career.abil.foe', { name: ace.name, ability: abilityOf(foe[0]).name }) : t('career.pre.ace', { name: ace.name }));
  const s = SHIP.sponsor && st.spon && st.spon.id ? sponList(st).find((x) => x.on) : null;
  if (s) out.push(Object.values(st.gear.wear).some((id) => id && gearOf(id) && gearOf(id).brand === s.id) ? [s.id, `${t('career.spon.by', { brand: brandOf(s.id).name })} ${sponText(s, 'pre')}`] : t('career.spon.bare', { brand: brandOf(s.id).name }));
  return out;
}

/** 상대의 리그와, 그 구단의 별 또는 간판 선수. (WHY hmpg) */
const foeInfo = (st, p) => { const tier = p.cup ? getLeague(p.cup.lid).tier : st.club.tier, star = starOf(st, p.opp), head = tier === SKY ? headName(p.opp) : ''; return { tier, star, head, top: topClub(p.opp), face: star ? star.slot : head ? p.squads[1].findIndex((d) => d.name === head) : -1 }; };

/** 스페셜 미션의 카드. cup = 컵 스페셜: 우승컵의 문장과 함께 크게 */
function specialCard(ui, kit, parent, x, cup = false) {
  const c = kit.enter(el('section', 'cr-sp' + (cup ? ' cr-sp-cup' : ''), parent), 'up');
  if (cup) c.appendChild(cupMark('cr-sp-mark'));
  const h = el('div', 'cr-sp-h', c);
  el('b', 'cr-sp-tag', h, t(cup ? 'career.cup.sp' : 'career.special.tag'));
  if (cup) { /* 이어지는 이야기가 아니다: 오늘 한 경기 */ } else if (x.len > 1) el('span', null, h, `${t('career.special.chain', { len: x.len })}, ${t('career.special.step', { step: x.turn })}`);
  else el('span', null, h, t('career.special.free'));
  el('b', 'k2-cut cr-sp-t', c, t(x.key + '.t'));
  el('p', 'cr-sp-story', c, t(x.key + '.story'));
  el('p', 'cr-sp-goal', c, t(x.goal, { n: x.n }) + (x.want && x.turn > 1 ? ` (${t('career.mis.count', { have: x.sum, need: x.want })})` : ''));
  const g = el('p', 'cr-sp-prize', c);
  el('span', null, g, t('career.special.prize'));
  el('b', null, g, prizeTexts(x.prize).join(', '));
  for (const k of ['.t', '.story']) rareFont(ui.ctx, t(x.key + k));
  return c;
}

const BARS = ['attack', 'defense', 'speed', 'tech', 'special'];
const SKY = 4;                                      // 구장과 하늘, 강한 곳과 빈 곳, 간판 선수가 있는 리그: 컵케이크부터
/** 컵의 상금 한 줄 */
export const prizeText = (st) => t('career.cup.prize', { n: num(Math.round(cupWinOf(st.club.tier) * CB.tiers[st.club.tier].W)) });
const SAY = { big: 0, small: 1, final: 2 };         // preview.cup.say → career.cup.say.<n>

const helped = new Set();                           // 이 창에서 골키퍼의 손을 알려 준 커리어
/** 첫 경기 앞에 한 번 알릴 것 (GROW_SPEC 8.7) … (WHY dhep) */
function firstCards(st, ctx) {
  const F = (st.gear && st.gear.fresh) || [], S = spWhere(st), out = [], how = (k) => howText(ctx, { how: k }) || t(k);
  if (SHIP.sp3 && S.includes('.') && F.includes('up.where')) out.push([['up.where'], [t('career.sp.where.' + S), ...(S.startsWith('shot.dribble') ? [how('career.sp.turn.h')] : [])]]);
  if (SHIP.gk && st.me.role === 'GK' && !helped.has(st.seed) && (F.includes('up.gk') || !(st.season.round || st.history.length))) { helped.add(st.seed); out.push([['up.gk'], [tk('career.gk.first', keyDevice(ctx))]]); }
  return out;
}

/** 결과만 보기와 컵 쉬기는 한 번 더 묻는다. 처음 놓이는 답은 '돌아가기' 다 */
export default async function careerPrematch(ui, o) {
  let state = o.state, focus = 'go';
  const keep = (fn) => (fn ? (...v) => { const got = fn(...v); if (got) state = got; return got; } : null), swap = keep(o.swap), level = keep(o.level), saw = keep(o.saw);
  for (;;) {
    const v = await prematch(ui, { state, swap, level, focus, saw }), act = v && v.act;
    if (act !== 'skip' && act !== 'rest') return v;
    const k = act === 'skip' ? 'career.skip' : 'career.cup.rest';
    const yes = await ui.confirm({ title: act === 'skip' ? t(k, { n: skipOf(state).left }) : t(k), body: t(k + '.q', { n: num(state.club.wage) }), yes: t(k + '.yes'), no: t(k + '.no') });
    if (yes) return v;
    focus = act;
  }
}

function prematch(ui, { state: st, swap, level, focus, saw }) {
  let p = preview(st);
  const me = getClub(st.club.id), opp = getClub(p.opp), cup = p.cup || null, X = foeInfo(st, p);
  let list = null;
  const hot = !cup && heavy(stakeOf(st)) ? stakeText(st) : '', safe = hot && stakeOf(st).id.startsWith('safe');
  // 우리 리그의 구단이 컵의 날에 얼마나 강해졌는가 … (WHY nhdv)
  const rose = () => { const was = cup && cup.lid === myLeague(st).id ? teamBars(oppSquad(st, p.opp)) : null; return (k) => (was ? Math.max(0, p.bars[1][k] - was[k]) : 0); };
  let more = rose();
  return ui.screen({
    k2: 'dense', name: 'career_prematch', cls: 'cr-prem' + (hot ? ' cr-pre-big' : '') + (cup ? ' cr-cupday' : p.special ? ' cr-has-sp' : ''), back: { act: 'back' }, focusKey: focus,
    onNav: (dir) => { if (!list || (dir !== 'prev' && dir !== 'next')) return false; const n = list.items.length; list.choose((list.at + (dir === 'next' ? 1 : n - 1)) % n); return true; },
    build(s, kit) {
      kit.bg(groundOf(st.club.tier)).classList.add('cr-prem-bg');
      tint(s, me);
      kit.after(700, () => ui.warmMatch({ tier: st.club.tier, special: !!spDef(st), squads: p.squads }));
      // 어디에서 뛰는가: 컵케이크 리그부터는 구장의 이름과 하늘, 날씨 한 마디까지
      const venue = p.venue || t('career.pre.venue', { city: (p.home ? me : opp).city }), stage = p.stage;
      // 'motes'(불빛 속의 먼지)는 보이기만 한다
      const at = [cup ? t('career.cup.day', { round: cupRound(cup.stage) }) : t('career.hub.round', { n: p.round + 1 }), stage ? t('career.pre.at', { venue, sky: skyText(stage.sky) }) : venue, ...(stage && stage.air && stage.air !== 'motes' ? [t('career.air.' + stage.air)] : [])].join(', ');
      careerBar(kit, st, { note: at });
      rareFont(ui.ctx, at);

      // 상대와 두 팀의 힘
      const L = kit.enter(el('div', 'cr-pre-l', s), 'left');
      const eye = el('div', 'cr-foe-eye', L);
      if (cup) { const x = el('b', 'cr-hot cr-foe-cup', eye, t('career.cup.day', { round: cupRound(cup.stage) })); x.prepend(cupMark('cr-eye-mark', true)); }
      else el('span', null, eye, `${leagueTag(myLeague(st))}, ${t(p.home ? 'career.look.homeGame' : 'career.look.awayGame')}`);
      if (p.rival) el('b', 'cr-hot', eye, t('career.pre.rival'));
      const diff = el('span', 'cr-pre-diff', eye), putDiff = () => { diff.textContent = t('career.pre.diff', { name: t('career.opt.diff.' + diffOf(st)) }); };
      putDiff();
      const o = el('div', 'cr-pre-foe', L);
      o.appendChild(crest(opp, 'cr-pre-crest'));
      const nm = el('div', null, o);
      for (const x of clubLines(opp)) if (x) el('b', 'k2-cut', nm, x);
      const ko = (cup || hot) && el('b', 'cr-pre-ko' + (hot && !safe ? ' cr-pre-win' : ''), L, hot || t('career.cup.ko'));
      if (hot) rareFont(ui.ctx, hot);
      el('p', 'cr-pre-sub', L, `${foeRank(st, p)}, ${crowdText(st, p)}`);
      const vs = vsText(st, p.opp, p.rival);
      if (vs) el('p', 'cr-pre-sub cr-pre-vs', L, vs);
      const n = el('div', 'cr-pre-news', L), putNews = () => {
        const news = newsLines(st, p, X), P = ui.ctx.portraits;
        n.textContent = '';
        n.hidden = !news.length;
        if (n.hidden) return;
        if (P && P.paint) { const c = el('canvas', 'cr-pre-ace', n); c.width = c.height = 128; P.paint(c, p.squads[1][X.face] || p.squads[1][p.ace], opp); }      // 경기에 쓰는 그 초상이라 여기서 찍어 두면 경기에서 다시 찍지 않는다
        const tx = el('div', null, n);
        for (const x of news) { const q = el('p', null, tx), say = Array.isArray(x) ? x[1] : x; if (say !== x) brandMark(x[0], q); q.append(say); rareFont(ui.ctx, say); }
      };
      putNews();
      // 상대의 색깔 (6.3): 진 다음 날에 가장 필요한 말이라 늘 제자리에 선다
      // 컵케이크부터는 아래의 자리가 더 자세히 말한다. 그 자리가 찬 날과 빈 곳의 글이 없는 색깔은 여기의 한 줄
      const word = level ? softWord(st) : '', tip = st.season.tip, free = !word && !tip, ways = free && X.tier === SKY && X.top && X.top.style && TEXT_CUP['career.foe.weak.' + X.top.style] ? X.top.style : '', guard = !free || X.tier <= SKY ? '' : X.star && X.star.tip ? t(`career.star.tip.${X.star.tip}.${st.season.n % 2}`) : p.foeStyle ? t('career.foe.' + p.foeStyle).replace('. ', '.\n') : '';
      if (p.foeStyle && !(hot && p.special && kit.phone) && !ways && !guard) el('p', 'cr-pre-style', p.special && !cup && kit.phone ? s : L, t('career.foe.' + p.foeStyle).replace('. ', '.\n'));      // 두 문장을 한 줄씩. 전화의 스페셜 미션 날에는 카드 아래에
      const cmp = el('div', 'cr-cmp', L), rl = reel(kit), theirs = {};
      const row = (key, a, b, mine, up, gain) => {
        const r = el('div', 'cr-cmp-r', cmp), x = el('b', 'k2-num' + (a >= b ? '' : ' cr-cmp-less'), r, String(a));
        const ma = kit.meter(r, 0, 0, 'k2-meter-r cr-cmp-a');
        el('span', null, r, t('career.bar.' + key));
        const mb = kit.meter(r, 0, 0, 'cr-cmp-b');
        const y = el('b', 'k2-num' + (b >= a ? '' : ' cr-cmp-less'), r, String(b));
        const plus = el('i', 'k2-num cr-cmp-up cr-cmp-foe', r, gain ? '+' + gain : '');      // 리그에서보다 강해진 만큼
        theirs[key] = (v, g) => { if (v === b) return; const was = b; b = v; gain = g; plus.textContent = g ? '+' + g : ''; y.textContent = String(v); x.classList.toggle('cr-cmp-less', a < v); y.classList.toggle('cr-cmp-less', v < a); pop(y, 1.3); rl.sweep(260, (k) => mb.set((was + (v - was) * k - gain) / 99, gain / 99)); };      // 난이도를 바꾸면 상대의 막대만 움직인다
        if (mine !== undefined) el('u', null, ma.el).style.setProperty('right', `${(mine / 99 * 100).toFixed(1)}%`);      // 내 선수의 자리
        if (up > 0) { el('i', 'k2-num cr-cmp-up', r, '+' + up); x.classList.add('cr-cmp-rose'); }
        rl.at(120, () => rl.sweep(320, (k) => { ma.set(a / 99 * k); mb.set((b - gain) / 99 * k, gain / 99 * k); }));
      };
      for (const k of BARS) if (p.bars[0][k] || p.bars[1][k]) row(k, p.bars[0][k], p.bars[1][k], p.mine[k], p.was ? p.bars[0][k] - p.was.team[k] : 0, more(k));

      // 스페셜 미션, 그리고 미션 셋
      const card = p.special && specialCard(ui, kit, s, p.special, !!cup);
      if (card && hot && kit.phone) kit.onLay(() => { card.style.marginTop = `${ko.offsetHeight + 4}px`; });      // 걸린 것 한 줄만큼 아래로
      const rows = [];
      let tell = null;
      if (cup) {                                               // 컵의 날: 고르는 칸이 없다. 오늘이 어떤 경기인지 세 줄
        const N = el('div', 'cr-cupday-say', s), k = SAY[cup.say] === undefined ? cup.say : SAY[cup.say];
        const up = BARS.some((x) => more(x) > 0), end = cup.stage === 2;
        for (const x of [up ? t('career.cup.say.3') : end ? t('career.cup.say.2') : k === 1 || (k === 0 && cup.up) ? t('career.cup.say.' + k) : '', end ? '' : cupNew(st) ? t('career.cup.about') : p.home ? t('career.cup.home') : line('career.cup.away', { club: clubName(opp) }), t('career.cup.draw')]) if (x) el('p', null, N, x);
        if (end || !kit.phone) el('p', 'cr-hot', N, prizeText(st));
        rareFont(ui.ctx, clubName(opp));
        if (!kit.phone) cupTree(kit, N, st, { stage: cup.stage - 1, won: true }, { fast: true })();
      } else {
        const M = el('div', 'cr-mis', s);
        el('h3', 'cr-lg-h', M, t('career.pre.mission'));
        const gain = el('div', 'cr-mis-gain', s), how = el('p', 'k2-sm', gain), pay = el('p', null, gain);
        tell = (i) => {
          const m = p.missions[i], h = m.star ? t('career.mis.aceMark') : howText(ui.ctx, m);
          how.textContent = h; how.hidden = !h;
          pay.textContent = t('career.mis.gain', { coin: m.reward.coin, xp: m.reward.xp });
        };
        list = kit.list('cr-mis-list', { parent: M, pick: true, onPick: tell });
        rows.push(...p.missions.map((m, i) => {
          const it = kit.row(list, { key: 'm' + i, press: () => { kit.focusOn(go, true); }, sfx: '' });
          it.el.classList.add('cr-ticket');
          const lv = el('span', 'cr-ticket-n', it.el), tx = el('b', 'cr-ticket-t', it.el), co = el('span', 'cr-ticket-c', it.el), n = el('b', 'k2-num', co);
          el('i', null, co, t('career.coin'));
          const put = () => {
            const x = p.missions[i];
            lv.textContent = t('career.mis.lv' + x.level); lv.dataset.lv = x.level;
            tx.textContent = it.el.dataset.label = t(x.key, { n: x.n });
            if (x.star) { const who = aceText(p.squads[1][p.ace]); tx.append(' '); el('span', 'k2-ace', tx, who); it.el.dataset.label += ` ${who}`; rareFont(ui.ctx, who); }
            n.textContent = String(x.reward.coin);
          };
          put();
          return { it, tx, put };
        }));
        list.mark(p.pick, true);
        tell(p.pick);
      }

      // 내 유니폼과 오늘의 다섯
      const c = cardOf(st, false);
      const R = kit.enter(el('div', 'cr-pre-r', s), 'right');
      shirtOf(kit, R, { club: me, gear: wornKit(st), name: c.name, no: c.no, w: kit.phone ? 100 : st.club.tier > SKY ? 156 : 172 });      // 케이크에서는 별의 한 줄이 들어갈 만큼 줄인다
      const five = el('div', 'cr-five', R), ours = st.club.tier > SKY ? starOf(st, me.id) : null;      // 케이크 리그의 우리 별: 이름 옆의 작은 별과 한 줄
      p.squads[0].forEach((d, i) => {
        const f = el('div', i === p.mySlot ? 'cr-five-me' : null, five);
        el('span', null, f, SLOT_ROLES[i]);
        el('b', null, f, d.name);
        if (ours && ours.slot === i) el('i', 'cr-star', f);
        rareFont(ui.ctx, d.name);
      });
      if (st.club.tier > SKY && !cup) el('p', 'cr-pre-mate', R, ours ? line('career.star.mate', { name: ours.name }) : line('career.star.me', { name: c.name }));

      // 난이도의 제안이나 감독님의 말씀, 없으면 막대의 하얀 금이 무엇인지
      const rise = p.was ? Object.keys(p.mine).reduce((n, k) => n + Math.max(0, p.mine[k] - p.was.mine[k]), 0) : 0;
      const say = el('div', 'cr-pre-say', s);
      if (word) softTip(kit, say, { say: word, was: diffOf(st), set: level, open: gate(300), changed: (x) => { st = x; p = preview(st); more = rose(); putDiff(); pop(diff, 1.2); putNews(); for (const k of Object.keys(theirs)) theirs[k](p.bars[1][k], more(k)); rows.forEach((o) => o.put()); } });
      else if (tip) { el('p', 'cr-tip-t', say, t('career.note.' + tip)); kit.item(el('button', 'k2-item cr-link', say, t('career.tip.go')), { key: 'tip', value: { act: 'options' } }); }
      else if (ways) {          // 컵케이크의 구단: 강한 곳과 빈 곳 (6.3)
        const w = el('div', 'cr-pre-ways', say);
        for (const k of ['strong', 'weak']) { const q = el('p', 'cr-pre-' + k, w); el('b', null, q, t('career.foe.' + k)); q.append(t(`career.foe.${k}.${ways}`)); }
      } else if (guard) el('p', 'cr-pre-style', say, guard);      // 케이크: 별을 막는 법, 별이 없는 구단은 색깔의 두 문장
      else { el('u', null, say); el('p', null, say, t(rise ? 'career.pre.key.up' : 'career.pre.key')); }
      const go = kit.act(t('career.pre.go'), { key: 'go', press: () => ({ act: 'go', mission: list ? list.at : 0 }), sfx: 'ui_start' });
      go.el.classList.add('cr-kick');
      // 작은 단추 하나: 결과만 보기, 컵의 8강에는 이번 컵은 쉬기
      const skip = cup ? null : skipOf(st), quiet = cup ? (cup.stage === 0 && !(st.season.cup && st.season.cup.tries > 0) ? ['rest', t('career.cup.rest')] : null) : skip && !skip.why && skip.left > 0 ? ['skip', t('career.skip', { n: skip.left })] : null;
      if (quiet) { const b = el('button', 'k2-item cr-link cr-pre-quiet', s, quiet[1]); b.dataset.label = quiet[1]; kit.item(b, { key: quiet[0], value: { act: quiet[0] } }); }
      const gear = SHIP.sp3 && slotOpen(st, 'sp2') ? [{ label: t('career.abil.slot.sp'), key: 'sp', value: { act: 'sp' } }] : [];      // 배운 필살기는 경기 앞에서 언제든 바꾼다 (GROW_SPEC 8.3)
      newsCards(ui, kit, firstCards(st, ui.ctx), saw);
      if (cup) kit.subs([{ label: t('career.cup.board'), key: 'board', value: { act: 'board' } }, ...gear]);
      else if (!(list && swap && (p.swap || p.swapped !== null))) { if (gear.length) kit.subs(gear); } else {
        const sub = kit.subs([{ label: t('career.mis.swap'), key: 'swap', sfx: '', press: () => {
          const i = list.at, got = p.swap ? swap(i) : null;
          if (!got) { cue(kit, 'bad'); return; }
          st = got; p = preview(st);
          rows[i].put(); tell(i);
          cue(kit, 'paper'); pop(rows[i].tx, 1.25, 220);
          shut();
          kit.focusOn(go, true);
        } }, ...gear]).items[0];
        sub.el.classList.add('cr-sub');
        const small = el('i', null, sub.el);
        const shut = () => { small.textContent = t(p.swap ? 'career.mis.swapSub' : 'career.mis.swap.none'); sub.el.classList.toggle('k2-off', !p.swap); sub.disabled = !p.swap; };
        shut();
      }
    },
  });
}
