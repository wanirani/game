// src/ui/misline.js — 도전 모드의 경기 중에 미션을 세고 보이는 곳 (docs/CAREER_SPEC.md 6.5). 담당 ui.
//   missionSession(ui, intent) → 경기 장면의 고리 { begin(match), step(match), ended(), summary(요약), dispose() }  (ui/index.js 의 matchHook)
//     매 sim.step 뒤에 career/counter.js 에 그 틱의 사건을 넣는다. 읽기만 한다: 같은 경기면 화면이 있든 없든 같은 수가 나온다.
//     경기를 다시 시작하면 처음부터 센다. 요약에는 센 것을 mis 로 붙인다: 경기 뒤의 판정(career/match.js)이 화면에서 본 수와 늘 같다.
//   createLine(ui)             → 경기 화면의 두 칸 { sync(match), end() }  (MatchHud 가 부른다)
//     두 팀의 얼굴 줄 바로 아래에 한 줄씩: 왼쪽이 고른 미션, 오른쪽이 스페셜 미션. 칭찬은 그 아래에서 시작하고(notices.js), 공이 지나가면 비친다.
//     이어 가기 미션은 지금 이어지고 있는 수를 보인다: 공을 잃으면 0 으로 떨어지고, 가장 길게 이은 수는 옆에 작게 남는다.
//     상대 에이스를 말하는 미션이면 누가 에이스인지 네 곳에 같은 빨간 표시를 단다: 줄 안의 번호와 이름, 얼굴 줄, 머리 위, 작은 지도(hud.js 가 starNow 를 묻는다). 미션이 끝나면 걷는다.
//     해낸 순간에는 그 줄이 1.8초 동안 커지며 '미션 성공!' 으로 바뀐다. 소리의 이름은 'mission.done' · 'mission.special' (missionkit.js 의 missionCue).

import { t } from './text.js';
import { el, anim } from './stagekit.js';
import { rareFont } from './rarefont.js';
import { nowText, bestText, aceText, missionCue } from './missionkit.js';
import { newCounter, feed, countsAt, liveOf } from '../career/counter.js';
import { missionInfo, missionStatus } from '../career/missions.js';
import { specialLine, specialStatus } from '../career/quest.js';

const SHOW_TICKS = 108;                                  // '미션 성공!' 이 서 있는 동안
const PAD = 8;
const OVER = new Set(['fulltime', 'ended']);
export function missionSession(ui, intent) {
  const ctx = ui.ctx, C = intent.context.career;
  const { role, half } = C;
  const mis = missionInfo(C.mission, role, half), sp = specialLine(C.special, role, half);
  const rows = [];
  if (mis) rows.push({ info: mis, text: t(mis.key, { n: mis.n }), short: t(mis.short, { n: mis.n }), pay: C.pay, read: (v) => missionStatus(C.mission, v) });
  if (sp) rows.push({ info: sp, special: true, text: t(sp.goal, { n: sp.n }), short: t(sp.short, { n: sp.n }), pay: 0, read: (v) => specialStatus(C.special, v) });
  if (!rows.length) return null;
  let c = null;
  function read(match) {
    const over = OVER.has(match.phase), v = { role, half, mis: c.n, period: match.period, over };
    let hit = '';
    for (const r of rows) {
      const was = r.now ? r.now.state : '';
      r.now = r.read(v);
      r.run = r.info.run ? liveOf(c, r.info.run) : null;
      if (r.now.state === 'done' && was !== 'done') { r.at = match.tick; hit = r.special ? 'mission.special' : hit || 'mission.done'; }
    }
    if (hit) missionCue(ctx, hit);                               // 둘이 한 번에 되면 스페셜의 소리 하나만
  }
  const session = {
    rows, ace: C.aceWho || null, slot: C.mySlot,
    /** 지금 찾아야 하는 상대 에이스의 번호, 없으면 -1 (그 미션이 아니거나 이미 정해졌다) */
    starNow: () => (Number.isInteger(C.ace) && rows.some((r) => r.info.star && r.now && (r.now.state === 'run' || r.now.state === 'ok')) ? C.ace : -1),
    begin(match) {
      c = newCounter({ slot: C.mySlot, half, star: Number.isInteger(C.ace) ? C.ace : -1 });
      for (const r of rows) { r.now = null; r.run = null; r.at = -1; }
      read(match);
    },
    step(match) {
      const quiet = match.tick === c.tick || !(match.events.length || match.phase !== c.seen);
      feed(c, match);
      c.seen = match.phase;
      if (!quiet) read(match);
    },
    ended: () => false,
    summary: (sum) => ({ ...sum, mis: countsAt(c) }),
    dispose() { if (ui.mission === session) ui.mission = null; },
  };
  ui.mission = session;
  return session;
}

export function createLine(ui) {
  let box = null, cells = [], of = null, tag = null, face = null, low = false;

  function mount(host, S) {
    of = S;
    host.classList.add('hud-has-mis');
    box = el('div', 'k2-vars hud-mis', host);
    cells = S.rows.map((r) => {
      const b = el('div', 'hud-mis-c' + (r.special ? ' hud-mis-sp' : ''), box);
      el('b', null, b, r.short);
      if (r.info.star) { const who = aceText(S.ace); el('span', 'k2-ace', b, who); rareFont(ui.ctx, who); }
      const n = el('i', null, b), best = el('small', null, b);
      const flag = el('em', null, b);
      rareFont(ui.ctx, r.short);
      return { r, b, n, best, flag, state: '', txt: '', top: '', run: 0, at: -1, box: null };
    });
    if (S.rows.some((r) => r.info.star)) tag = el('div', 'hud-ace k2-ace hud-hidden', host, t('career.mis.ace'));
  }
  /** 상대 에이스의 표시: 얼굴 줄의 작은 마름모, 머리 위의 이름표. 공을 가리면 비친다 */
  function markAce(match, hud, id) {
    const mini = id >= 0 && hud && hud.minis ? hud.minis[1].find((m) => m.id === id) : null;
    if (mini !== face) { if (face) face.box.classList.remove('hud-mini-ace'); face = mini; if (face) face.box.classList.add('hud-mini-ace'); }
    if (!tag) return;
    const p = id >= 0 ? match.players[id] : null, M = ui.ctx.chars && ui.ctx.chars.markers, k = M && M.list && M.list[id], g = k && k.group ? k.group.position : p;
    const on = !!p && (match.phase === 'play' || match.phase === 'kickoff') && !match.cine && !match.clash && p.state !== 'out' && !(M && M.root && !M.root.visible);
    const q = on && hud && hud._toScreen ? hud._toScreen(g.x, (p.y || 0) + 1.95, g.z) : null, show = !!q && q.on, at = q ? { x: q.x, y: q.y } : null;          // _toScreen 은 늘 같은 물건을 고쳐 쓴다
    if (show) {
      // 우리 선수의 이름표(잡은 선수 · 내 선수)와 겹치면 발 아래로 비켜선다. 한 번 비켜서면 조금 더 떨어져야 돌아온다(깜박이지 않게)
      const s = hud.u || 1, far = low ? 1.25 : 1, near = [match.teams[0].ctrl, of.slot].some((i) => {
        const w = i >= 0 && i < 5 ? match.players[i] : null, o = w && hud._toScreen(w.x, (w.y || 0) + 1.95, w.z), x = o ? o.x : 0, y = o ? o.y : 0;
        return !!o && Math.abs(x - at.x) < 82 * s * far && Math.abs(y - at.y) < 40 * s * far;
      });
      low = near;
      if (low) { const f = hud._toScreen(g.x, 0, g.z); at.x = f.x; at.y = f.y + 14 * s; }
      tag.style.transform = `translate(${Math.round(at.x)}px, ${Math.round(at.y)}px) translate(-50%, ${low ? '0' : '-100%'})`;
      const b = hud.help && hud.help.ballBox;
      tag.classList.toggle('hud-ace-dim', !!b && b.on && Math.abs((b.x0 + b.x1) / 2 - at.x) < 36 && b.y1 > at.y - (low ? 4 : 26) && b.y0 < at.y + (low ? 26 : 4));
    }
    tag.classList.toggle('hud-hidden', !show);
  }
  function flagText(r) {
    if (!r.special) return r.pay ? `${t('career.mis.hit')} ${t('career.mis.pay', { n: r.pay })}` : t('career.mis.hit');
    return t(r.info.last ? 'career.mis.hitS' : 'career.special.stepHit');
  }
  return {
    sync(match, hud) {
      const S = ui.mission, host = ui.ctx.dom && ui.ctx.dom.hud && ui.ctx.dom.hud.querySelector('.hud-root');
      if (!S || !host) { this.end(); return; }
      if (of !== S || !box || box.parentNode !== host) { this.end(); mount(host, S); }
      const ball = hud && hud.help && hud.help.ballBox;
      markAce(match, hud, S.starNow());
      for (const x of cells) {
        const now = x.r.now, run = x.r.run, txt = nowText(now, x.r.info.show, run), top = bestText(now, run);
        if (top !== x.top) { x.top = x.best.textContent = top; x.box = null; }
        const cut = run !== null && run < x.run;
        if (run !== null) x.run = run;
        if (txt !== x.txt) {
          if (cut) anim(x.n, [{ translate: '-5px 0', color: 'var(--bad)' }, { translate: '5px 0', color: 'var(--bad)' }, { translate: '-3px 0', color: 'var(--bad)' }, { translate: '0 0', color: 'var(--bad)' }], { duration: 380 });      // 끊겼다: 붉게 흔들리고 0 부터
          else if (x.txt && now && now.state !== 'fail') anim(x.n, [{ scale: '1.5' }, { scale: '1' }], { duration: 180 });
          x.txt = x.n.textContent = txt; x.box = null;
        }
        const st = now ? now.state : 'run';
        if (st !== x.state) { x.state = st; x.b.dataset.s = st; }
        const live = x.r.at >= 0 && match.tick - x.r.at < SHOW_TICKS && match.tick >= x.r.at;
        if (live && x.at !== x.r.at) { x.flag.textContent = flagText(x.r); anim(x.b, [{ scale: '1.35' }, { scale: '1' }], { duration: 220 }); }
        if (x.at !== (live ? x.r.at : -1)) { x.at = live ? x.r.at : -1; x.b.classList.toggle('hud-mis-hit', live); x.box = null; }
        const p = ball && ball.on ? ball : null;
        if (p && !x.box) { const a = host.getBoundingClientRect(), q = x.b.getBoundingClientRect(); x.box = [q.left - a.left - PAD, q.top - a.top - PAD, q.right - a.left + PAD, q.bottom - a.top + PAD]; }
        x.b.classList.toggle('nt-ball', !!p && p.x0 < x.box[2] && p.x1 > x.box[0] && p.y0 < x.box[3] && p.y1 > x.box[1]);
      }
    },
    end() { if (box) { if (box.parentNode) box.parentNode.classList.remove('hud-has-mis'); box.remove(); } if (tag) tag.remove(); if (face) face.box.classList.remove('hud-mini-ace'); box = tag = face = null; cells = []; of = null; },
  };
}
