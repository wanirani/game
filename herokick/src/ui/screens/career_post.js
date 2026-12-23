// src/ui/screens/career_post.js — 경기 뒤 (docs/CAREER_SPEC.md 14장). 담당 ui.
// 결과는 이미 저장돼 있다: 여기는 보여 주기만 한다. 숫자가 다 올라가기를 기다리지 않아도 결정 한 번에 다음 경기 전 화면으로 간다.
// 처음 0.4초의 누름은 흘린다(경기 끝에 연타하던 손). params = { state(적용 뒤), report } → 'next' | 'hub' | 'end' | 'spend'(포인트 쓰러 가기)

import { t } from '../text.js';
import { el, frame, plate, button, clubName, paintClub, cue, num, meter, delta, countUp, timeline, gate, chip } from '../kitx.js';
import { face as faceOf, crest } from '../career_art.js';
import { getClub } from '../../data/career/leagues.js';
import { CB } from '../../data/career/career_balance.js';
import { need } from '../../career/growth.js';
import { missionInfo } from '../../career/missions.js';
import { roundCount } from '../../career/season.js';
import { attrName, popText } from '../career_view.js';

// 레벨과 능력치는 화면에 크게 보인다. 그 밖의 쪽지는 이 넷만, 아래 줄의 왼쪽 빈자리에 하나를 처음부터 보인다(알림 띠는 점수를 가렸고, 빨리 넘기면 뜨기도 전이었다)
const SAY = ['career.note.easier', 'career.note.harder', 'career.note.first', 'career.note.cap'];
/** 쓰지 않은 포인트가 이만큼 쌓였는데 레벨이 또 오르면 '포인트 쓰기' 에 초점을 둔다 */
const HEAP = CB.xp.ap * 2;
const WORD = { W: 'career.post.win', D: 'career.post.draw', L: 'career.post.loss' };

export default function careerPost(ui, { state: st, report: r }) {
  const me = getClub(st.club.id);
  const opp = getClub(r.opp);
  const open = gate(400);
  const stops = [];
  const ap = st.me.ap;
  const grew = r.xp.levels.length > 0;
  // 처음 레벨이 오른 날, 그리고 쌓아 두기만 할 때는 포인트 쓰기가 먼저다. 그 밖에는 결정 한 번에 다음 경기로 (2.6)
  const nudge = ap > 0 && grew && !r.ended && (r.xp.from.lv === 1 || ap >= HEAP);
  return ui.screen({
    name: 'career_post', cls: `cr-scr cr-post cr-post-${r.res.toLowerCase()}`, back: null, focusKey: nudge ? 'spend' : 'next',
    build(panel, kit) {
      const last = r.round + 1 === roundCount(st);
      frame(ui, kit, { back: false, title: t('career.post.title'), sub: `${t('career.hub.season', { n: r.season })}, ${last ? t('career.hub.last') : t('career.hub.round', { n: r.round + 1 })}` });

      // 점수 띠
      const strip = el('div', 'cr-score', panel);
      el('div', 'cr-score-word', strip, t(r.forfeit ? 'career.post.forfeit' : WORD[r.res]));
      const mid = el('div', 'cr-score-mid', strip);
      const team = (c, right) => { const b = paintClub(el('div', 'cr-score-team' + (right ? ' cr-score-r' : ''), mid), c); b.appendChild(crest(c, 'cr-score-crest')); el('span', 'cr-score-name', b, clubName(c)); };
      team(me, false);
      const nums = el('div', 'cr-score-num', mid);
      el('b', null, nums, String(r.score[0])); el('i', null, nums, ':'); el('b', null, nums, String(r.score[1]));
      team(opp, true);

      const body = el('div', 'cr-post-body', panel);

      // 평점
      const L = paintClub(plate(body, 'cr-post-me'), me);
      const face = el('div', 'cr-post-face', L);
      face.appendChild(faceOf(ui, st.me, me));
      const rb = el('div', 'cr-rate' + (r.rate >= 7.5 ? ' cr-rate-hi' : r.rate < 5.5 ? ' cr-rate-lo' : ''), L);
      el('span', 'cr-rate-l', rb, t('career.post.rate'));
      const rate = el('b', 'cr-rate-v', rb, '0.0');
      const mvp = r.mvp ? chip(L, 'mvp', t('career.post.mvp')) : null;
      if (mvp) mvp.classList.add('cr-hold');
      const rec = el('div', 'cr-post-rec', L);
      const keys = st.me.role === 'GK' ? [['sv', 'sv'], ['p', 'p'], ['a', 'a']] : st.me.role === 'DF' ? [['g', 'g'], ['a', 'a'], ['st', 'steal'], ['p', 'p']] : [['g', 'g'], ['a', 'a'], ['p', 'p'], ['st', 'steal']];
      for (const [k, l] of keys) { const m = el('div', 'cr-mini', rec); el('b', null, m, String(k === 'st' ? r.rec.st + r.rec.kd : r.rec[k])); el('span', null, m, t('career.post.' + l)); }

      // 성장
      const M = plate(body, 'cr-post-grow', t('career.post.grow'));
      const xpRow = el('div', 'cr-xp', M);
      const lv = el('span', 'cr-xp-lv', xpRow, t('career.hub.lv', { n: r.xp.from.lv }));
      const bar = meter(xpRow, r.xp.from.xp / Math.max(1, need(r.xp.from.lv)), 1, 'cr-meter-xp cr-meter-big');
      const gain = el('span', 'cr-xp-gain', xpRow, t('career.post.xp', { n: 0 }));
      const lvUp = el('div', 'cr-lvup cr-hold', M);
      const tr = el('div', 'cr-post-train cr-hold', M);
      if (r.train.length) { const cap = el('div', 'cr-train-cap', tr); el('b', null, cap, t('career.post.train')); el('span', null, cap, t('career.post.train.bar')); }
      for (const x of r.train) {
        const c = el('div', 'cr-gain' + (x.up ? ' cr-gain-up' : ''), tr);
        el('span', 'cr-gain-n', c, attrName(x.attr));
        el('b', 'cr-gain-v', c, String(x.now));
        delta(c, x.up);
        meter(c, x.gauge, gaugeMax(x.now), 'cr-meter-thin');
      }
      const info = missionInfo(r.mission.id, st.me.role, halfNow(st));
      const mis = el('div', 'cr-post-mis cr-hold', M);
      el('span', 'cr-post-mis-t', mis, info ? t(info.key, { n: r.mission.need || info.n }) : '');
      const stamp = el('span', 'cr-stamp ' + (r.mission.done ? 'cr-stamp-ok' : 'cr-stamp-no'), mis, t(r.mission.done ? 'career.mission.done' : 'career.mission.fail'));

      // 수입 · 인기도 · 순위
      const R = el('div', 'cr-post-side', body);
      const money = plate(R, 'cr-post-money');
      const coinRow = el('div', 'cr-line2', money);
      el('span', null, coinRow, t('career.coin'));
      const coin = el('b', 'cr-coinv', coinRow, '0');
      const parts = el('div', 'cr-pay', money);
      for (const [k, n] of r.coin.parts) el('span', null, parts, `${t('career.pay.' + k)} ${n}`);
      const popRow = el('div', 'cr-line2', money);
      el('span', null, popRow, t('career.hub.pop'));
      const pop = el('b', null, popRow, popText(r.pop.from));
      const popGain = delta(popRow, Math.round((popText(r.pop.to) - popText(r.pop.from)) * 10) / 10);
      if (popGain) popGain.classList.add('cr-hold');
      const rk = plate(R, 'cr-post-rank cr-hold');
      const move = r.rank.from ? r.rank.from - r.rank.to : 0;
      el('b', 'cr-post-rankv', rk, t('career.post.rank', { n: r.rank.to }));
      el('span', 'cr-post-rankm ' + (move > 0 ? 'cr-up' : move < 0 ? 'cr-down' : ''), rk, !r.rank.from ? t('career.post.first') : move > 0 ? t('career.post.up', { n: move }) : move < 0 ? t('career.post.down', { n: -move }) : t('career.post.same'));
      const oth = plate(R, 'cr-post-oth', t('career.post.others'));
      for (const g of r.others) {
        const l = el('div', 'cr-oth', oth);
        const a = getClub(g.home), b = getClub(g.away);
        el('span', 'cr-oth-a', l, a.nick); el('b', null, l, `${g.score[0]} : ${g.score[1]}`); el('span', 'cr-oth-b', l, b.nick);
      }

      const foot = el('div', 'cr-foot', panel);
      const said = SAY.find((k) => r.notes.some((n) => n.key === k));
      const note = said ? t(said) : r.xp.capped ? t('career.post.bank') : ap > 0 ? t('career.post.apLeft', { n: ap }) : '';
      el('div', 'cr-foot-note' + (said ? ' cr-foot-said' : ''), foot, note);
      const act = (v) => () => (open() ? v : undefined);
      if (!r.ended) button(kit, foot, t('career.post.hub'), { key: 'hub', onActivate: act('hub') });
      if (ap > 0) { const b = button(kit, foot, t('career.me.spend'), { key: 'spend', cls: 'cr-btn-spend', onActivate: act('spend') }); el('span', 'cr-btn-count', b.node, String(ap)); }
      button(kit, foot, r.ended ? t('career.hub.toEnd') : t('career.post.next'), { key: 'next', main: true, onActivate: act(r.ended ? 'end' : 'next') });

      // 흐름
      const show = (n) => n && n.classList.remove('cr-hold');
      const beats = [
        [0, () => { kit.root.classList.add('cr-go'); cue(ui, r.res === 'W' ? 'cheer' : 'full'); }],
        [260, (fast) => stops.push(countUp(rate, 0, r.rate, fast ? 0 : 520, { fmt: (v) => v.toFixed(1), step: tick(ui, 70), done: () => { rb.classList.add('cr-pop'); cue(ui, r.rate >= 7.5 ? 'good' : 'total'); } }))],
        [820, () => { if (mvp) { show(mvp); cue(ui, 'reveal'); } }],
        [900, (fast) => stops.push(countUp(gain, 0, r.xp.gain, fast ? 0 : 700, { fmt: (v) => t('career.post.xp', { n: Math.round(v) }) }))],
        ...xpBeats(ui, r, { bar, lv, lvUp, show }, 900),
      ];
      const t1 = beats[beats.length - 1][0] + 160;
      beats.push(
        [t1, () => { show(tr); if (r.train.some((x) => x.up)) cue(ui, 'good'); }],
        [t1 + 160, (fast) => { stops.push(countUp(coin, 0, r.coin.total, fast ? 0 : 480, { fmt: (v) => '+' + num(v), step: tick(ui, 60) })); stops.push(countUp(pop, r.pop.from, r.pop.to, fast ? 0 : 480, { fmt: popText })); if (r.coin.total) cue(ui, 'coin'); }],
        [t1 + 520, () => { show(popGain); if (!r.forfeit) { show(mis); stamp.classList.add('cr-stamp-hit'); cue(ui, r.mission.done ? 'stamp' : 'move'); } }],
        [t1 + 800, () => { show(rk); cue(ui, move > 0 ? 'good' : 'move'); }],
      );
      const line = timeline(kit, beats);
      kit.root.addEventListener('pointerdown', (ev) => { if (!ev.target.closest('button')) { line.skip(); for (const f of stops) f(); } });
    },
  });
}

/** 숫자가 도는 동안의 소리: 너무 잦지 않게 */
function tick(ui, ms) { let last = 0; return () => { const now = performance.now(); if (now - last >= ms) { last = now; cue(ui, 'tick'); } }; }
const gaugeMax = (v) => { for (const [lt, n] of CB.train.need) if (v < lt) return n; return CB.train.need[CB.train.need.length - 1][1]; };
const halfNow = (st) => CB.tiers[st.club.tier].half;

/** 경험치 막대: 레벨마다 끝까지 찼다가 다음 레벨로 */
function xpBeats(ui, r, { bar, lv, lvUp, show }, t0) {
  const out = [];
  let at = t0;
  const X = r.xp;
  const each = X.levels.length ? Math.max(240, 700 / (X.levels.length + 1)) : 600;
  X.levels.forEach((L) => {
    out.push([at, () => { bar.set(1); cue(ui, 'tick'); }]);
    at += each;
    out.push([at, () => {
      lv.textContent = t('career.hub.lv', { n: L.lv });
      bar.classList.add('cr-meter-cut'); bar.set(0); void bar.offsetWidth; bar.classList.remove('cr-meter-cut');
      lvUp.textContent = '';
      el('b', null, lvUp, t('career.post.lv', { n: L.lv }));
      el('span', null, lvUp, t('career.post.ap', { n: L.ap }));
      show(lvUp);
      lvUp.classList.remove('cr-hit'); void lvUp.offsetWidth; lvUp.classList.add('cr-hit');
      cue(ui, 'level');
    }]);
    at += 60;
  });
  out.push([at, () => { bar.set(X.capped ? 1 : X.to.xp / Math.max(1, need(X.to.lv))); }]);
  out.push([at + (X.levels.length ? 200 : 500), () => {}]);
  return out;
}
