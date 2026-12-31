// src/ui/misline.js — 도전 모드의 경기 중에 미션을 세고 보인다 (CAREER_SPEC 6.5). 담당 ui.
//# allFunctionsCalledOnLoad
//   missionSession(ui, intent) → 경기 장면의 고리 { begin(match), step(match), ended(), summary(요약), dispose() }  (ui/index.js 의 matchHook)
//     매 sim.step 뒤에 counter.js 에 그 틱의 사건을 넣는다. 읽기만 한다: 화면이 있든 없든 같은 수다.
//     다시 시작하면 처음부터 센다. 센 것은 요약의 mis: 경기 뒤의 판정이 같은 수를 쓴다.
//   createLine(ui)             → 경기 화면의 두 칸 { sync(match), end() }  (MatchHud 가 부른다)
//     두 팀의 얼굴 줄 아래에 한 줄씩: 왼쪽이 고른 미션, 오른쪽이 스페셜. 공이 지나가면 비친다.
//     이어 가기 미션은 지금 이어지는 수를, 옆에 작게 가장 길게 이은 수를 보인다.
//     상대 에이스의 미션이면 끝날 때까지 네 곳에 빨간 표시: 줄, 얼굴 줄, 머리 위, 작은 지도(hud.js 의 starNow).
//     수업의 수와 후원금은 1초씩 끼어든다. 골 장면 · 컷인 · 붓글씨 동안에는 기다린다. 기술의 단계는 알림 띠 한 줄 (SHOP_SPEC 5.8)
//     해낸 순간에는 그 줄이 1.8초 동안 '미션 성공!' 이 된다. 소리는 missionkit.js 의 missionCue.

import { t, addText } from './text.js';
import { toggle } from './domset.js';
import { el, anim } from './stagekit.js';
import { rareFont } from './rarefont.js';
import { nowText, bestText, aceText, missionCue } from './missionkit.js';
import { newCounter, feed, countsAt, abAt, spAt, spByAt, liveOf } from '../career/counter.js';
import { missionInfo, missionStatus } from '../career/missions.js';
import { specialLine, specialStatus } from '../career/quest.js';
import { sponRate } from '../career/loop.js';
import { fill } from '../career/news.js';
import { CB } from '../data/career/career_balance.js';
import { getClub, clubName } from '../data/career/leagues.js';
import { LESSONS, SP_LESSONS, TEXT_LOOP } from '../data/career/loop.js';
import { abilityOf, AB_GROW } from '../data/abilities.js';
import { BALANCE, getPitch } from '../data/index.js';
import { createStyleName } from './stylename.js';

addText(TEXT_LOOP);

const SHOW_TICKS = 108;                                  // '미션 성공!' 이 서 있는 동안
const SAY_TICKS = 60;                                     // 수업의 수 · 후원금이 떠 있는 동안
const PAD = 8;
const TAGS = { max: 3, gap: 96, color: '#ffc93c' };         // 꼬리표: 한 경기에 셋, 띠 하나가 걷힌 뒤에 다음 것
const OVER = new Set(['fulltime', 'ended']);
export function missionSession(ui, intent) {
  const ctx = ui.ctx, C = intent.context.career;
  const { role, half } = C;
  const mis = missionInfo(C.mission, role, half), sp = specialLine(C.special, role, half);
  const rows = [];
  if (mis) rows.push({ info: mis, text: t(mis.key, { n: mis.n }), short: t(mis.short, { n: mis.n }), pay: C.pay, read: (v) => missionStatus(C.mission, v) });
  if (sp) rows.push({ info: sp, special: true, text: t(sp.goal, { n: sp.n }), short: t(sp.short, { n: sp.n }), pay: 0, read: (v) => specialStatus(C.special, v) });
  const loop = newLoop(ui, intent);
  // 다른 구장의 전반까지의 점수 (TOP_SPEC 2.5): 하프 타임 판이 쓴다
  const o = C.other, foe = o && getClub(o.club), other = foe && Number.isInteger(o.gf) && Number.isInteger(o.ga) ? fill(t('career.other.half'), { club: clubName(foe), gf: o.gf, ga: o.ga }) : '';
  if (!rows.length && !loop && !other) return null;
  let c = null;
  function read(match) {
    const over = OVER.has(match.phase), g = match.golden, won = over && g && g.judged && g.winner === 0 && match.score[0] === match.score[1];      // 컵의 판정승도 이긴 것이다: 점수는 같으므로 한 골을 얹어 읽는다
    const v = { role, half, mis: won ? { ...c.n, 't.g': (c.n['t.g'] || 0) + 1 } : c.n, period: match.period, over };
    let hit = '';
    for (const r of rows) {
      const was = r.now ? r.now.state : '';
      r.now = r.read(v);
      r.run = r.info.run ? liveOf(c, r.info.run) : null;
      if (r.now.state === 'done' && was !== 'done') { r.at = match.tick; hit = r.special ? 'mission.special' : hit || 'mission.done'; }
    }
    session.star = Number.isInteger(C.ace) && rows.some((r) => r.info.star && r.now && (r.now.state === 'run' || r.now.state === 'ok')) ? C.ace : -1;
    if (hit) missionCue(ctx, hit);                               // 둘이 한 번에 되면 스페셜의 소리 하나만
  }
  const session = {
    rows, loop, other, ace: C.aceWho || null, slot: C.mySlot,
    /** 지금 찾아야 하는 상대 에이스의 번호, 없으면 -1 (그 미션이 아니거나 이미 정해졌다) */
    star: -1,
    starNow: () => session.star,                    // 사건이 있을 때 read 가 적는다 (그림마다 세 곳이 묻는다)
    begin(match) {
      c = newCounter({ slot: C.mySlot, half, star: Number.isInteger(C.ace) ? C.ace : -1 });
      for (const r of rows) { r.now = null; r.run = null; r.at = -1; }
      if (loop) loop.begin();
      read(match);
    },
    step(match) {
      const quiet = match.tick === c.tick || !(match.events.length || match.phase !== c.seen);
      if (loop && loop.tags && match.tick !== c.tick) loop.tags(match);
      feed(c, match);
      c.seen = match.phase;
      if (!quiet) { read(match); if (loop) loop.read(c, match); }
    },
    ended: () => false,
    summary: (sum) => ({ ...sum, mis: countsAt(c), ...(Array.isArray(C.abil) ? { ab: abAt(c) } : null), ...(C.sp ? { sp: spAt(c) } : null), ...(Array.isArray(C.sp) ? { spBy: spByAt(c) } : null), ...(loop && loop.felt.length ? { felt: loop.felt.slice() } : null) }),      // ab: 기술마다 성공한 횟수, sp: 필살기를 쓴 횟수 (경기 뒤의 단계, career/match.js)
    dispose() { if (ui.mission === session) ui.mission = null; },
  };
  ui.mission = session;
  return session;
}

const levelAt = (n) => { let k = 0; for (const at of AB_GROW.at) if (n >= at) k++; return k; };

/**
 * 경기 중에 끼어드는 것 셋: 후원금 · 듣고 있는 수업의 수 · 기술의 단계 (SHOP_SPEC 5.8). 하나도 없으면 null.
 * 킥오프 때 적은 맥락(context.career)만 본다. 저장은 보지 않는다.
 *   coin 지금까지의 후원금 · shown 그 가운데 보여 준 것     teach { a, b } 센 수 · said 보여 준 수     up [띠의 글 …]
 */
function newLoop(ui, intent) {
  const C = intent.context.career, V = intent.context.venue || {}, tier = CB.tiers[V.tier] || CB.tiers[0];
  const sp = typeof C.spon === 'string' ? C.spon : C.spon && C.spon.id;
  const pay = sp && C.wear && Array.isArray(C.wear.brand) && C.wear.brand.includes(sp) ? sponRate(sp, C.role, C.W || tier.W) : null;
  const T = C.teach && C.teach.id ? LESSONS.concat(SP_LESSONS).find((x) => x.id === C.teach.id) : null, key = T ? (T.keyOf && T.keyOf[C.role]) || T.key : '';
  const abil = Array.isArray(C.abil) && C.abilUse ? C.abil.filter((id) => abilityOf(id) && Number.isInteger(C.abilUse[id])) : [];
  if (!pay && !T && !abil.length && !C.feel) return null;
  const L = {
    what: T ? 'career.near.what.' + key : '', need: T ? C.teach.need : 0, step: key === 'ball' ? 5 : 1, coin: 0, shown: 0, a: 0, said: 0, up: [], lv: abil.map(() => 0), was: 0,
    felt: [],                                     // 이 경기에서 꼬리표를 띄운 능력치들 (요약의 felt → growth.js 의 _feelTurn). L.tags 가 적는다
    tags: C.feel ? newTags(C, (id, text) => { L.felt.push(id); L.up.push(text, TAGS.color); }) : null,
    begin() { L.felt.length = 0; if (L.tags) L.tags(null); L.coin = L.shown = pay ? pay.play : 0; L.a = L.said = T ? C.teach.have || 0 : 0; L.up.length = 0; L.was = 0; for (let i = 0; i < abil.length; i++) L.lv[i] = levelAt(C.abilUse[abil[i]]); },
    read(c, match) {
      if (pay) {
        // 여기는 한 일의 값만 더한다: 경기 뒤의 합은 이보다 적지 않다
        const v = c.n[pay.key] || 0;
        if (v !== L.was) { L.was = v; L.coin = Math.min(pay.cap, pay.play + pay.coin * v); }
      }
      if (T) L.a = Math.min(L.need, (C.teach.have || 0) + (key === 'ball' ? Math.floor(c.n.ball / 60) : c.n[key] || 0));
      if (c.ab) for (let i = 0; i < abil.length; i++) {
        const n = levelAt(C.abilUse[abil[i]] + Math.min(AB_GROW.perMatch, c.ab[abil[i]] || 0));
        if (n > L.lv[i]) { L.lv[i] = n; L.up.push(t('career.abil.live', { name: abilityOf(abil[i]).name, n }), abilityOf(abil[i]).color); }
      }
    },
  };
  return L;
}

const LEGS = 600;      // 지구력의 장면이 돌아보는 틱
/**
 * 올린 능력치의 첫 장면 (GROW_SPEC 2.4): C.feel = [{ id, was, now }]. sim 을 읽기만 한다 → 그 장면이 나온 틱에 say(id, 글) 한 번.
 * 숫자는 그 장면의 진짜 숫자이고, 올리기 전의 가장 큰 값을 넘어야 부른다. 필살기 · 골 장면 동안에는 기다린다.
 * 달리기는 바닥이 늦추는 만큼(흙 0.97)을 되돌려 견준다: 선수 탭의 숫자는 잔디의 것이다. 퍼펙트는 타이밍이 더한 만큼을 빼고 견준다
 */
function newTags(C, say) {
  const F = {}, wait = [], S = {};
  for (const f of C.feel) F[f.id] = f;
  let left = 0, ground = 1;
  const legs = F.stamina ? new Uint8Array(LEGS) : null;      // 지난 10초 가운데 질주한 틱: 경기 앞에 한 번 만든다
  const hit = (id, n, key = id) => { if (F[id] && !S[id]) { S[id] = true; wait.push(id, t('career.body.first.' + key, { n })); } };
  const big = (id, v, top) => { const f = F[id]; if (f && f.now > 0 && v > top * f.was / f.now) hit(id, Math.round(v * 3.6)); };
  const E = {
    kick(e) { if (e.kind === 'shot') S.v = e.speed; if (e.foot === 'head') hit('heading'); if (e.kind !== 'shot') { S.px = e.x; S.pz = e.z; } },
    shot(e, m, p) {
      const f = p.d.foot, foot = m.core.kickFoot, top = p.d.shotMax * (e.perfect ? BALANCE.shot.perfectSpeedCap : 1);
      if (e.kind === 'normal') { if (foot === 'R' || foot === 'L') big('foot' + foot, S.v, top * f[foot]); big('shotPower', S.v, top * Math.max(f.R, f.L)); }
      if (e.onTarget) hit('shotAcc');
    },
    passDone(e) { if (Math.hypot(e.x - S.px, e.z - S.pz) > 10) hit('pass'); },
    trap(e, m, p) { if (e.speed > 0.4 * p.d.trapMax && e.speed < 0.75 * p.d.trapMax) hit('touch'); },
    tackle(e, m, p) {
      const v = e.victim >= 0 && m.players[e.victim];
      if (e.how === 'slide' && e.result === 'whiff') S.miss = m.tick; else if (e.how === 'slide' && e.result === 'clean' && v && Math.hypot(v.x - p.x, v.z - p.z) > 1) hit('tackle', 0, 'tackle.win');
    },
    hit(e) { if (e.source === 'barge') hit('strength'); },
    save(e, m, p) { const f = F.keeper; if (f && e.gk === p.id && e.kind === 'catch' && e.speed * 3.6 > f.was * 0.6) hit('keeper'); },
  };
  return (m) => {
    if (!m) { for (const k in S) delete S[k]; wait.length = 0; left = TAGS.max; S.miss = -999; S.run = S.turn = S.top = S.far = S.at = ground = 0; if (legs) legs.fill(0); S.px = S.pz = S.yaw = 0; return; }
    if (!ground) ground = getPitch(m.cfg.pitch).physics.moveScale || 1;
    const p = m.players[C.mySlot];
    for (const e of m.events) if (E[e.type] && (e.by === p.id || e.attacker === p.id || e.gk === p.id)) E[e.type](e, m, p);
    if (m.phase !== 'play' || m.cine || m.clash) return;
    // 이어지는 장면 넷: 전력 질주 2초, 10초 사이에 질주 4초 (쉬지 않고 4초는 경기에 거의 없다), 몰던 공을 90도 넘게 꺾고 반 초 지키기, 헛친 뒤 다시 덤비기
    const run = p.sprinting && p.speed > 3;
    S.run = run ? S.run + 1 : 0; S.top = run && !p.hasBall && p.speed <= p.d.sprintSpeed * 1.01 ? Math.max(S.top, p.speed) : 0;
    if (S.run === 121 && F.speed && S.top / ground * 3.6 > F.speed.was) hit('speed', Math.round(S.top / ground * 36) / 10);
    if (legs) { S.at = (S.at + 1) % LEGS; S.far += (run ? 1 : 0) - legs[S.at]; legs[S.at] = run ? 1 : 0; if (S.far > 240 && !p.exhausted) hit('stamina'); }
    if (F.dribble && !S.dribble) {
      if (!p.hasBall || p.speed < 2) S.turn = 0; else if (S.turn) { if (m.tick - S.turn > 30) hit('dribble'); } else if (S.ball && Math.abs(Math.atan2(Math.sin(p.yaw - S.yaw), Math.cos(p.yaw - S.yaw))) > 1.571) S.turn = m.tick;
      if (m.tick % 24 === 0 || !p.hasBall) { S.yaw = p.yaw; S.ball = p.hasBall; }
    }
    if (p.state === 'slide' && p.stateTick < 3 && m.tick - S.miss < 180 && m.tick - S.miss > 5) hit('tackle');
    while (left && wait.length) { say(wait[0], wait[1]); wait.splice(0, 2); left -= 1; }
  };
}

export function createLine(ui) {
  let box = null, cells = [], of = null, tag = null, face = null, spot = 0, size = null, say = null, coin = null, sayTo = -1, coinTo = -1, upTo = -1;
  const move = createStyleName(ui);                               // 산 슛 폼 · 드리블의 이름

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
    size = null;
    sayTo = coinTo = upTo = -1;
    say = S.loop && S.loop.need ? el('div', 'hud-mis-c hud-mis-say hud-hidden', box) : null;
    if (say) { el('b', null, say, t(S.loop.what)); el('i', null, say); }
    coin = S.loop ? el('div', 'hud-mis-coin hud-hidden', box) : null;
    if (S.rows.some((r) => r.info.star)) tag = el('div', 'hud-ace k2-ace hud-hidden', host, t('career.mis.ace'));
  }
  /** 상대 에이스의 표시: 얼굴 줄의 작은 마름모, 머리 위의 이름표. 공을 가리면 비친다 */
  function markAce(match, hud, id) {
    const mini = id >= 0 && hud && hud.minis ? hud.minis[1].find((m) => m.id === id) : null;
    if (mini !== face) { if (face) face.box.classList.remove('hud-mini-ace'); face = mini; if (face) face.box.classList.add('hud-mini-ace'); }
    if (!tag) return;
    const p = id >= 0 ? match.players[id] : null, M = ui.ctx.chars && ui.ctx.chars.markers, k = M && M.list && M.list[id], g = k && k.group ? k.group.position : p;
    const on = !!p && (match.phase === 'play' || match.phase === 'kickoff') && !match.cine && !match.clash && p.state !== 'out' && !(M && M.root && !M.root.visible);
    const see = (x, y, z) => { const o = hud._toScreen(x, y, z); return o ? { x: o.x, y: o.y, on: o.on } : null; };                      // _toScreen 은 늘 같은 물건을 고쳐 쓴다
    const q = on && hud && hud._toScreen ? see(g.x, (p.y || 0) + 1.95, g.z) : null, show = !!q && q.on;
    if (show) {
      // 우리 선수의 이름표와 겹치면 비켜선다: 머리 위 → 발 아래 → 머리 위로 한 칸 더. 돌아올 때는 조금 더 떨어져야 한다
      const s = hud.u || 1, f = see(g.x, 0, g.z), names = [];
      if (!size || size[2] !== s) size = [(tag.offsetWidth || 64) / 2, tag.offsetHeight || 22, s];            // 크기는 화면의 크기가 바뀔 때만 잰다
      const [hw, h] = size;
      for (const n of (M && M.list) || []) if (n && n.group && n.group.visible && n.tag && n.tag.visible) { const v = n.group.position, o = see(v.x, v.y + n.tag.position.y, v.z); if (o) names.push(o); }
      const W = hud.W || 1280;
      q.x = Math.min(Math.max(q.x, hw + 8 * s), Math.max(hw + 8 * s, W - hw - 8 * s));                                  // 화면 가장자리의 에이스: 글자가 잘리지 않게 안으로 민다
      const at = [q.y - h, f.y + 14 * s, q.y - h - 34 * s];
      const free = (i, m) => names.every((o) => Math.abs(o.x - q.x) > hw + 54 * s + m || Math.abs(o.y - at[i] - h / 2) > h / 2 + 15 * s + m);
      if (!free(spot, 0)) spot = Math.max(0, [0, 1, 2].findIndex((i) => free(i, 4)));
      else if (spot && free(0, 12)) spot = 0;
      const y = at[spot];
      tag.style.transform = `translate(${Math.round(q.x)}px, ${Math.round(y)}px) translate(-50%, 0)`;
      const b = hud.help && hud.help.ballBox;
      tag.classList.toggle('hud-ace-dim', !!b && b.on && Math.abs((b.x0 + b.x1) / 2 - q.x) < 36 && b.y1 > y - 4 && b.y0 < y + h + 4);
    }
    tag.classList.toggle('hud-hidden', !show);
  }
  /** 후원금 · 수업의 수 · 단계의 띠: 한 번에 하나씩 1초. quiet = 큰 장면이라 기다린다 */
  function talk(match, hud, L, quiet) {
    const now = match.tick;
    if (now < Math.max(sayTo - SAY_TICKS, coinTo - SAY_TICKS, upTo - TAGS.gap)) sayTo = coinTo = upTo = -1;         // 경기를 다시 시작했다
    if (quiet || now >= coinTo) toggle(coin, 'hud-hidden', true);
    if (say && (quiet || now >= sayTo)) { toggle(say, 'hud-hidden', true); toggle(box, 'hud-mis-talk', false); }
    if (quiet || now < coinTo || now < sayTo) return;
    if (L.up.length && now >= upTo && hud.notices && hud.notices.note) { hud.notices.note(L.up[0], L.up[1]); L.up.splice(0, 2); upTo = now + TAGS.gap; }
    if (L.coin > L.shown) {
      coin.textContent = t('career.spon.live', { n: L.coin - L.shown });
      L.shown = L.coin; coinTo = now + SAY_TICKS;
      toggle(coin, 'hud-hidden', false);
      anim(coin, [{ scale: '1.35' }, { scale: '1' }], { duration: 160 });
    } else if (say && (L.a - L.said >= L.step || (L.a > L.said && L.a >= L.need)) && cells.every((x) => x.at < 0)) {
      L.said = L.a; sayTo = now + SAY_TICKS;
      say.lastChild.textContent = t('career.teach.count', { a: L.a, b: L.need });
      toggle(box, 'hud-mis-talk', true); toggle(say, 'hud-hidden', false);
      anim(say.lastChild, [{ scale: '1.5' }, { scale: '1' }], { duration: 180 });
    }
  }
  function flagText(r) {
    if (!r.special) return r.pay ? `${t('career.mis.hit')} ${t('career.mis.pay', { n: r.pay })}` : t('career.mis.hit');
    return t(r.info.last ? 'career.mis.hitS' : 'career.special.stepHit');
  }
  return {
    sync(match, hud) {
      const S = ui.mission, host = hud && hud.root;
      if (!S || !host) { this.end(); return; }
      if (of !== S || !box || box.parentNode !== host) { this.end(); mount(host, S); }
      const ball = hud && hud.help && hud.help.ballBox;
      markAce(match, hud, S.starNow());
      const A = ui.ctx.fx && ui.ctx.fx.feel && ui.ctx.fx.feel.ability, word = !!A && A.busy;
      toggle(host, 'hud-word', word);                                           // 기술의 붓글씨가 떠 있으면 스타일의 이름은 비켜 준다 (css/hud.css)
      if (S.loop) talk(match, hud, S.loop, word || (match.phase !== 'play' && match.phase !== 'kickoff') || !!match.cine || !!match.clash);
      move.sync(match, hud, host);
      for (const x of cells) {
        const now = x.r.now, run = x.r.run;
        if (now !== x.now || run !== x.seen) { x.now = now; x.seen = run; x.txtNow = nowText(now, x.r.info.show, run); x.topNow = bestText(now, run); }      // 센 것이 바뀐 그림에서만 글을 짓는다
        const txt = x.txtNow, top = x.topNow;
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
    end() { move.end(); say = coin = null; if (box) { if (box.parentNode) { box.parentNode.classList.remove('hud-has-mis'); toggle(box.parentNode, 'hud-word', false); } box.remove(); } if (tag) tag.remove(); if (face) face.box.classList.remove('hud-mini-ace'); box = tag = face = null; cells = []; of = null; },
  };
}
