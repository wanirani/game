// src/ui/screens/career_post.js — 경기 뒤 (docs/CAREER_SPEC.md 14장). 담당 ui.
//# allFunctionsCalledOnLoad
// 결과는 이미 저장돼 있다: 여기는 보여 주기만 한다. 왼쪽에 점수와 내 기록, 오른쪽에 자란 것들이 하나씩 차오른다. 레벨이 오르면 한 방이 지나간다.
// 숫자가 다 올라가기를 기다리지 않아도 결정 한 번에 다음 경기 전 화면으로 간다. 빈 곳을 누르면 숫자가 바로 끝까지 간다.
// 처음 0.4초의 누름은 흘린다(경기 끝에 연타하던 손). params = { state(적용 뒤), report } → 'next' | 'hub' | 'end' | 'spend'(포인트 쓰러 가기) | 'news'(스페셜 미션의 기사)

import { t } from '../text.js';
import { el, careerBar, crest, tint, groundOf, fig, pf, game, reel, pop, strike, gate, cue, num } from './career_parts.js';
import { getClub } from '../../data/career/leagues.js';
import { CB } from '../../data/career/career_balance.js';
import { need } from '../../career/growth.js';
import { missionInfo } from '../../career/missions.js';
import { specialLine } from '../../career/quest.js';
import { roundCount } from '../../career/season.js';
import { wantOf } from '../../career/style.js';
import { styleOf } from '../../data/career/styles.js';
import { rareFont } from '../rarefont.js';
import { attrName, popText } from '../career_view.js';
import { prizeTexts, missionCue } from '../missionkit.js';

// 레벨과 능력치는 화면에 크게 보인다. 그 밖의 쪽지는 이 넷만, 아래 줄의 왼쪽 빈자리에 하나를 처음부터 보인다 (footLine)
const SAY = ['career.note.easier', 'career.note.harder', 'career.note.first', 'career.note.cap'];
/** 쓰지 않은 포인트가 이만큼 쌓였는데 레벨이 또 오르면 '포인트 쓰기' 에 초점을 둔다 */
const HEAP = CB.xp.ap * 2;
const WORD = { W: 'career.post.win', D: 'career.post.draw', L: 'career.post.loss' };
const REC = { GK: [['sv', 'sv'], ['p', 'p'], ['a', 'a']], DF: [['g', 'g'], ['a', 'a'], ['st', 'steal'], ['p', 'p']], MF: [['g', 'g'], ['a', 'a'], ['p', 'p'], ['st', 'steal']], FW: [['g', 'g'], ['a', 'a'], ['p', 'p'], ['st', 'steal']] };
const gaugeMax = (v) => { for (const [lt, n] of CB.train.need) if (v < lt) return n; return CB.train.need[CB.train.need.length - 1][1]; };
/** 막대 하나가 차는 시간과 다음 막대까지의 틈 (SPEC 5장) */
const FILL = 300, STEP = 390;

/** 아래 한 줄 → [글, 눈에 띄게]. 받은 스타일 → 감독님의 말씀 → 목표를 살 수 있음 → 모아 둔 경험치 → 새로 열린 것 → 오늘 본 것 → 목표까지 (남은 포인트는 옆 단추에 적혀 있다) */
function footLine(st, r, said) {
  const S = r.style || { gift: [], open: [], seen: [] }, want = wantOf(st), name = (id) => styleOf(id).name;
  if (S.gift.length) return [t('career.style.post.gift', { name: name(S.gift[0]) }), true];
  if (said) return [said, true];
  if (want && want.ready) return [t('career.style.post.ready', { name: name(want.id) }), true];
  if (r.xp.capped) return [t('career.post.bank'), false];
  if (S.open.length) return [t('career.style.post.open', { name: name(S.open[0]) }), false];
  if (S.seen.length) return [S.seen.length > 1 ? t('career.style.post.seen2', { a: name(S.seen[0]), b: name(S.seen[1]) }) : t('career.style.post.seen', { name: name(S.seen[0]) }), false];
  return [want && want.left ? t('career.style.post.toGo', { name: name(want.id), n: num(want.left) }) : '', false];
}

/** 못 해낸 스페셜의 한 줄: 어디까지 갔는지를 먼저 말한다 */
function missText(sp, line, forfeit) {
  if (forfeit) return t('career.special.fail');
  const what = t(line.short, { n: line.n });
  if (line.show === 'most' && sp.have <= sp.need) return t('career.special.lost');          // 막기는 했는데 졌다
  if (line.show === 'most') return t(line.goals ? 'career.special.overGoal' : 'career.special.over', { what, have: sp.have });
  if (sp.step > 0 && !sp.want) return t('career.special.chainEnd', { n: sp.step });
  if (line.show === 'count' && sp.have >= sp.need) return t('career.special.notWon');
  if (line.show === 'count' && sp.have > 0) return t('career.special.near', { what, have: sp.have, need: sp.need });
  return t('career.special.fail');
}

export default function careerPost(ui, { state: st, report: r }) {
  const me = getClub(st.club.id), opp = getClub(r.opp);
  const open = gate(400);
  const ap = st.me.ap, X = r.xp;
  // 처음 레벨이 오른 날, 그리고 쌓아 두기만 할 때는 포인트 쓰기가 먼저다. 그 밖에는 결정 한 번에 다음 경기로 (2.6)
  const nudge = ap > 0 && X.levels.length > 0 && !r.ended && (X.from.lv === 1 || ap >= HEAP);
  return ui.screen({
    k2: 'dense', name: 'career_post', cls: `cr-post cr-res-${r.res.toLowerCase()}`, back: null, focusKey: nudge ? 'spend' : 'next',
    build(s, kit) {
      kit.bg(groundOf(st.club.tier), 'deep');
      tint(s, me);
      const last = r.round + 1 === roundCount(st);
      const top = careerBar(kit, st, { back: false, lv: X.from.lv, coin: Math.max(0, st.wallet.coin - r.coin.total), note: last ? t('career.post.titleLast') : `${t('career.hub.round', { n: r.round + 1 })} ${t('career.post.title')}` });
      const rl = reel(kit);

      // 점수와 내 기록
      const L = el('div', 'cr-post-l', s), sc = el('div', 'cr-score', L);
      sc.appendChild(crest(me, 'cr-score-crest'));
      const g0 = el('b', 'k2-num', sc, String(r.score[0]));
      el('i', null, sc, ':');
      const g1 = el('b', 'k2-num', sc, String(r.score[1]));
      sc.appendChild(crest(opp, 'cr-score-crest'));
      const w = el('div', 'cr-post-word', L);
      el('b', 'k2-cut', w, t(r.forfeit ? 'career.post.forfeit' : WORD[r.res]));
      const mvp = r.mvp ? el('span', 'k2-cut cr-mvp cr-wait', w, t('career.post.mvp')) : null;
      const figs = el('div', 'cr-post-figs', L);
      const rate = fig(figs, '0.0', t('career.post.rate'), r.rate >= 7.5 ? 'cr-rate-hi' : r.rate < 5.5 ? 'cr-rate-lo' : '');
      for (const [k, l] of REC[st.me.role]) fig(figs, k === 'st' ? r.rec.st + r.rec.kd : r.rec[k], t('career.post.' + l));
      const move = r.rank.from ? r.rank.from - r.rank.to : 0;
      const rank = fig(figs, t('career.post.rank', { n: r.rank.from || r.rank.to }), !r.rank.from ? t('career.post.first') : move > 0 ? t('career.post.up', { n: move }) : move < 0 ? t('career.post.down', { n: -move }) : t('career.post.same'), move > 0 ? 'cr-rk-up' : move < 0 ? 'cr-rk-down' : '');
      const oth = el('div', 'cr-post-oth', s);
      el('h3', 'cr-lg-h', oth, t('career.post.others'));
      for (const g of r.others) game(oth, g);

      // 자란 것들: 하나에 한 줄
      const R = el('div', 'cr-post-r' + (r.special ? ' cr-post-snug' : ''), s);      // 스페셜 미션이 있는 날은 한 줄이 더 들어간다
      let at = 620;
      const row = (label, value, { v, add, cls = '' } = {}) => {
        const e = el('div', 'cr-grow ' + cls, R), b = pf(e, label, value);
        const m = v === undefined ? null : kit.meter(e, v, 0);
        if (add !== undefined) { at += STEP; rl.at(at - STEP, () => { e.classList.add('cr-grow-on'); cue(kit, 'bar'); rl.sweep(FILL, (k) => m.set(v, add * k)); }); }
        return { e, b, m, l: b.row.firstChild };
      };

      // 경험치: 레벨마다 끝까지 찼다가 한 방, 그리고 다음 레벨로
      const share = (x) => x.xp / Math.max(1, need(x.lv));
      const xp = row(t('career.hub.lv', { n: X.from.lv }), t('career.post.xp', { n: 0 }), { v: share(X.from), cls: 'cr-grow-xp' });
      rl.at(at, () => { xp.e.classList.add('cr-grow-on'); rl.count(xp.b, 0, X.gain, 520, { fmt: (v) => t('career.post.xp', { n: Math.round(v) }) }); });
      let from = share(X.from);
      const fill = (a, b, ms) => { rl.at(at, () => { cue(kit, 'bar'); rl.sweep(ms, (k) => xp.m.set(a, (b - a) * k)); }); at += ms; };
      X.levels.forEach((v) => {
        fill(from, 1, 280);
        from = 0;
        rl.at(at, (fast) => {
          const name = t('career.hub.lv', { n: v.lv });
          xp.l.textContent = name; top.lv.set(v.lv);
          xp.m.set(0, 0);
          if (fast) return;
          cue(kit, 'level'); pop(xp.l, 1.6); pop(top.lv.el, 1.4);
          strike(kit, name, t('career.post.ap', { n: v.ap }));
        });
        at += 520;                                            // 한 방이 비켜 주면 이어서 찬다
      });
      const end = X.capped ? 1 : share(X.to);
      if (end > from) fill(from, end, X.levels.length ? 220 : FILL);
      at += 90;

      for (const x of r.train) {
        const max = gaugeMax(x.now), was = x.up ? 0 : Math.max(0, x.gauge - x.add) / max;
        const k = row(`${attrName(x.attr)} ${t('career.post.train')}`, String(x.now), { v: was, add: Math.min(1, x.gauge / max) - was });
        const up = el('i', 'k2-num', null, x.up ? '+' + x.up : '');
        k.b.row.insertBefore(up, k.b);
        if (x.up) { k.b.textContent = String(x.now - x.up); up.className += ' cr-wait'; rl.at(at - 90, (fast) => { k.b.textContent = String(x.now); up.classList.remove('cr-wait'); if (!fast) { cue(kit, 'good'); pop(k.b, 1.6); } }); }
      }
      const tens = Math.max(10, Math.ceil(r.pop.to / 10) * 10);
      const pp = row(t('career.hub.pop'), popText(r.pop.from), { v: r.pop.from / tens, add: Math.max(0, r.pop.to - r.pop.from) / tens });
      rl.at(at - STEP, () => rl.count(pp.b, r.pop.from, r.pop.to, FILL, { fmt: popText, tick: false }));
      const gained = Math.round((popText(r.pop.to) - popText(r.pop.from)) * 10) / 10;
      if (gained) pp.b.row.insertBefore(el('i', 'k2-num' + (gained < 0 ? ' cr-down' : ''), null, (gained > 0 ? '+' : '') + gained), pp.b);

      const coin = row(t('career.coin'), '+0', { cls: 'cr-grow-coin' });
      el('p', 'cr-pay', coin.e, r.coin.parts.map(([k, n]) => `${t('career.pay.' + k)} ${n}`).join(', '));
      rl.at(at, (fast) => {
        coin.e.classList.add('cr-grow-on');
        rl.count(coin.b, 0, r.coin.total, 420, { fmt: (v) => '+' + num(v) });
        rl.sweep(420, (k) => top.coin.set(num(st.wallet.coin - r.coin.total * (1 - k))), () => { if (!fast && r.coin.total) { cue(kit, 'total'); pop(top.coin.el, 1.3); } });
      });
      at += 480;
      // 고른 미션과 스페셜 미션: 해냈는가, 무엇을 받았는가
      const verdict = (label, state, small, { cls = '', then } = {}) => {
        const good = state !== 'fail';
        const m = row(label, t(state === 'step' ? 'career.special.stepHit' : cls ? (good ? 'career.special.ok' : 'career.special.no') : good ? 'career.mission.done' : 'career.mission.fail'), { cls: `cr-grow-mis ${cls}${good ? ' cr-mis-done' : ''}` });
        if (small) el('p', 'cr-pay', m.e, small);
        m.b.classList.add('cr-wait');
        rl.at(at, (fast) => { m.e.classList.add('cr-grow-on'); m.b.classList.remove('cr-wait'); if (!fast) { cue(kit, good ? 'stamp' : 'move'); pop(m.b, good ? 2 : 1.2); } if (then) then(fast); });
        at += 240;
      };
      const half = r.half || CB.tiers[st.club.tier].half;                 // 뛴 길이의 말로: 긴 경기의 미션은 횟수와 글이 다르다
      const info = r.forfeit ? null : missionInfo(r.mission.id, st.me.role, half);
      if (info) {
        const n = r.mission.need || info.n, coin = (r.coin.parts.find((x) => x[0] === 'mission') || [0, 0])[1];
        verdict(t(info.key, { n }), r.mission.done ? 'done' : 'fail', r.mission.done ? t('career.mis.got', { coin, xp: Math.round(CB.xp.mission * CB.tiers[st.club.tier].xf) })
          : n > 1 && info.show === 'count' ? `${t(info.short, { n })} ${t('career.mis.count', { have: Math.max(0, r.mission.have), need: n })}` : '');
      }
      const sp = r.special, line = sp && specialLine({ id: sp.id, sum: 0, step: sp.step }, st.me.role, half);
      if (line) {
        const got = sp.prize ? prizeTexts(sp.prize).join(', ') : '';
        const small = sp.state === 'done' ? t('career.special.gotLine', { list: got }) : sp.state === 'step' ? (sp.want ? t('career.special.goingSum', { have: sp.have, need: sp.want }) : `${t('career.special.nextGame')}${sp.coin ? ` ${t('career.mis.pay', { n: sp.coin })}` : ''}`) : missText(sp, line, r.forfeit);
        verdict(t(line.goal, { n: sp.need || line.n }), sp.state === 'step' && sp.want ? 'step' : sp.state, small, {
          cls: 'cr-grow-sp', then: sp.state === 'done' ? (fast) => { if (!fast) { missionCue(ui.ctx, 'mission.special'); strike(kit, t('career.special.done'), t(line.key + '.win'), 1500); } } : null,
        });
      }
      if (move) rl.at(at, (fast) => { rank.textContent = t('career.post.rank', { n: r.rank.to }); if (!fast) { cue(kit, move > 0 ? 'good' : 'move'); pop(rank, 1.6); } });

      // 처음에: 점수, 평점, 오늘의 선수
      rl.at(0, (fast) => { if (r.res === 'W') cue(kit, 'cheer'); if (!fast) { pop(g0, 1.7, 240); pop(g1, 1.7, 240); } });
      rl.at(180, () => rl.count(rate, 0, r.rate, 360, { fmt: (v) => v.toFixed(1), done: () => { if (!rl.fast) { pop(rate, 1.4); if (r.rate >= 7.5) cue(kit, 'good'); } } }));
      if (mvp) rl.at(480, (fast) => { mvp.classList.remove('cr-wait'); if (!fast) { cue(kit, 'reveal'); pop(mvp, 2); } });
      s.addEventListener('pointerdown', (ev) => { if (!ev.target.closest('button')) rl.skip(); });

      // 아래: 감독님의 말씀이나 스타일 상점의 소식 한 줄, 그리고 갈 곳
      const said = SAY.find((k) => r.notes.some((n) => n.key === k));
      const [note, hot] = footLine(st, r, said ? t(said) : '');
      if (note) rareFont(ui.ctx, note);
      if (note) el('p', 'cr-foot-l' + (hot ? ' cr-foot-said' : ''), s, note);
      const go = (v) => () => (open() ? v : undefined);
      const list = [];
      if (!r.ended) list.push({ label: t('career.post.hub'), key: 'hub', press: go('hub') });
      if (r.special && r.special.state === 'done') list.push({ label: t('career.special.news'), key: 'news', press: go('news') });
      if (ap > 0) list.push({ label: t('career.me.spend'), key: 'spend', press: go('spend') });
      const subs = kit.subs(list);
      list.forEach((o, i) => { subs.items[i].el.classList.add('cr-btn'); if (o.key === 'spend') el('b', 'k2-num cr-n', subs.items[i].el, String(ap)); });
      kit.act(r.ended ? t('career.hub.toEnd') : t('career.post.next'), { key: 'next', press: go(r.ended ? 'end' : 'next') }).el.classList.add('cr-btn-main');
    },
  });
}
