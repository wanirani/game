// src/ui/screens/career_parts.js — 도전 모드 화면들이 함께 쓰는 부품. 담당 ui.
//# allFunctionsCalledOnLoad
// WHY cpnq

import { t } from '../text.js';
import { el } from '../hud.js';
import { anim, stillMode, calmMode, menuPath, onColor } from '../stagekit.js';
import { fetchBits } from '../menupics.js';
import { rareFont } from '../rarefont.js';
import { fz } from '../../core/textzoom.js';
import { topClub } from '../../data/career/clubs_top.js';
import { wpStar } from '../../data/career/wordplay.js';
import { breathe } from '../../core/slice.js';
import { again } from '../../core/retry.js';
import { s as svg, crest, cupMark, kitOf, dressShirt, shirtInk, swatch } from '../career_art.js';
import { CB } from '../../data/career/career_balance.js';
import { SHIP } from '../../data/career/loop.js';
import { LOOK_PICK, NO_BAND } from '../../data/playerdef.js';
import { getClub, getLeague, clubShort, leagueTag } from '../../data/career/leagues.js';
import { num, clubName, signed, around, rankText } from '../career_view.js';
import { buildOf } from '../../career/attrs.js';
import { myLeague, standings } from '../../career/season.js';
import { stakeOf } from '../../career/stake.js';
import { fill } from '../../career/news.js';

export { el, num, clubName, cupMark, fill };

/** 소리의 이름 → 'ui:sfx' 로 부를 이름 */
const CUES = {
  tick: 'count_tick', total: 'count_zero', level: 'ui_levelup', reveal: 'ui_reveal', pen: 'ui_pen', stamp: 'ui_stamp', paper: 'ui_paper',
  bar: 'ki_bar', good: 'prompt_perfect', bad: 'ui_error', cheer: 'crowd_cheer', start: 'whistle_start', full: 'whistle_full', move: 'ui_move', ok: 'ui_ok', tab: 'ui_switch',
};
export const cue = (kit, name) => kit.sfx(CUES[name] || name);

// ── 색 · 바탕 ──

const lin = (v) => (v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4);
const rgb = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));
const lum = (h) => { const [r, g, b] = rgb(h).map((v) => lin(v / 255)); return 0.2126 * r + 0.7152 * g + 0.0722 * b; };
const ratio = (a, b) => { const [x, y] = [lum(a), lum(b)].sort((p, q) => q - p); return (x + 0.05) / (y + 0.05); };
const INK = '#0b0c10';
/** 구단의 한 색과 그 위의 글자색. (WHY bxuh) */
export function tintOf(club) {
  if (!club) return ['#ff7043', INK];
  let c = club.colors.find((x) => lum(x) < 0.8 && lum(x) > 0.045) || club.colors.find((x) => { const v = rgb(x); return Math.max(...v) - Math.min(...v) > 90; }) || '#8e94a3';      // 흰색 · 검은색은 강조색이 못 되지만 밝은 노랑은 된다
  while (lum(c) < 0.1) c = '#' + rgb(c).map((v) => Math.round(v + (255 - v) * 0.06).toString(16).padStart(2, '0')).join('');      // 짙은 남색 · 청록은 어두운 바탕에서 막대가 안 보인다
  if (ratio(c, INK) >= 4.6) return [c, INK];
  for (let k = 0; k < 8 && ratio(c, '#ffffff') < 4.6; k++) c = '#' + rgb(c).map((v) => Math.round(v * 0.95).toString(16).padStart(2, '0')).join('');
  return [c, '#ffffff'];
}
export function tint(node, club, a = '--c', b = '--on') { const [c, on] = tintOf(club); node.style.setProperty(a, c); node.style.setProperty(b, on); return c; }
/** 리그가 오르면 뒤 그림도 자란다 … (WHY rumm) */
export const groundOf = (tier) => ['dawn', 'town', 'town', 'night', 'night'][tier] || 'tunnel';

// ── 시즌과 컵의 글 (TOP_SPEC 2 · 3 · 11장) ──

/** 조사가 붙은 글({club|이})까지 채운다 */
export const say = (key, vars) => fill(t(key), vars || {});
/** 컵의 단계의 이름: 8강 · 4강 · 결승 */
export const cupRound = (stage) => t('career.cup.r.' + stage);
/** 컵의 결과 글자('W2-1g') → '2:1' */
export const cupScore = (res) => String(res).slice(1).replace(/[gj]$/, '').replace('-', ':');
/** 하늘의 말: 낮 경기 · 노을 경기 · 저녁 경기 (구장의 stage.sky 는 낮이면 false) */
export const skyText = (sky) => t('career.sky.' + (sky || 'day'));
/** 지금 걸린 것 한 줄 (S-8) → 글 | ''. (WHY uepj) */
export function stakeText(st) {
  const x = stakeOf(st);
  return x && (st.club.tier >= 2 || String(x.id).startsWith('title')) ? say('career.stake.' + x.id, x.vars) : '';
}
/** 상대의 순위: 컵에서 다른 리그의 구단을 만나면 그 리그의 이름을 앞에 */
export const foeRank = (st, p) => (p.cup ? t('career.cup.rank', { league: leagueTag(getLeague(p.cup.lid)), n: p.ranks[1] }) : rankText(st, p.ranks[1]));
/** 구단 화면이 리그 탭의 어느 쪽을 펼지 적어 두는 자리 (한 번 읽으면 지운다) */
export const jump = { league: '' };
/** 대진표를 연다. 화면 파일은 처음 열 때 받는다 */
export async function openBoard(ui, state) {
  const m = await again(() => import('./career_cup.js')).catch(() => null);
  if (m) await m.careerCup(ui, { state });
}

// ── 유니폼 ──

const worn = new Map();                    // 구단 id + 산 유니폼의 id → 칠해 둔 캔버스
let cloth = null;
const loadCloth = (ctx) => (cloth ||= fetchBits(ctx, menuPath('shirt.webp')).then((m) => { if (m) return m; cloth = null; throw new Error('shirt'); }));      // 다 풀어 둔 그림: 칠하는 순간에 풀지 않는다

/** 등판. o = { club(없으면 흰 연습복) … (WHY crad) */
export function shirtOf(kit, parent, o) {
  const b = el('div', 'cr-shirt' + (o.cls ? ' ' + o.cls : ''), parent), cv = el('canvas', null, b);
  // 등의 글씨는 그림이다: 옷과 같은 눈금(616 x 760) 위에 얹어 크기를 따로 셈하지 않는다
  const g = svg('svg', { viewBox: '0 0 616 760', 'aria-hidden': 'true' }), n1 = svg('text', { x: 308, y: 208, class: 'cr-shirt-name' }, g), n2 = svg('text', { x: 308, y: 466, class: 'cr-shirt-no' }, g);
  b.appendChild(g);
  const st = { club: null, gear: '', name: '', no: '', w: 200, ...o };
  const key = () => (st.club ? st.club.id + (st.gear ? '|' + st.gear : '') : '');
  const paint = () => {
    const id = key(), k = kitOf(st.club, st.gear), { ink, edge } = shirtInk(k);
    b.style.setProperty('--ink1', ink);
    b.style.setProperty('--edge1', edge);
    b.classList.toggle('cr-shirt-sash', k.gear ? k.gear !== 'kt_polo' && k.gear !== 'kt_grid' : k.pattern === 3 || k.pattern === 1);      // 무늬에 닿는 글씨는 바탕색 테를 두른다
    if (cv.shown === id) return;
    const put = (c) => { if (key() !== id) return; cv.width = c.width; cv.height = c.height; cv.getContext('2d').drawImage(c, 0, 0); cv.shown = id; };
    const have = worn.get(id);
    if (have) put(have);
    else return loadCloth(kit.ctx).then(async (m) => { await breathe(0); const c = worn.get(id) || await dressShirt(k, m); worn.set(id, c); await breathe(0); put(c); }).catch(() => {});
    return null;
  };
  const lay = () => {
    const W = st.w * kit.U, name = String(st.name || '');
    b.style.width = W.toFixed(2) + 'px';
    n1.textContent = name; n2.textContent = String(st.no ?? '');
    n1.style.fontSize = fz(616 * Math.min(0.095, (kitOf(st.club).pattern === 1 ? 0.44 : 0.56) / Math.max(4, [...name].length * (/^[ -~]*$/.test(name) ? 0.72 : 1)))).toFixed(1) + 'px';      // 긴 이름은 어깨 솔기 안에, 세로 줄 옷에서는 두 줄 사이에 든다
    if (name) rareFont(kit.ctx, name);
  };
  const first = paint();
  if (first) kit.waitFor(first);
  kit.onLay(lay);
  return { el: b, set: (x) => { Object.assign(st, x); paint(); lay(); }, st };
}

let small = null;
/** 상점의 작은 유니폼 그림: 구단의 옷에 산 무늬. 큰 등판과 같은 붓이고 천만 작다 */
export function shirtPic(kit, parent, club, gear) {
  const cv = el('canvas', null, parent), id = `s|${club.id}|${gear}`;
  const put = (c) => { cv.width = c.width; cv.height = c.height; cv.getContext('2d').drawImage(c, 0, 0); };
  if (worn.has(id)) { put(worn.get(id)); return cv; }
  loadCloth(kit.ctx).then(async (m) => {
    if (!small) { small = document.createElement('canvas'); small.width = 154; small.height = 190; const g = small.getContext('2d'); g.imageSmoothingQuality = 'high'; g.drawImage(m, 0, 0, 154, 190); }
    await breathe(0);
    const c = worn.get(id) || await dressShirt(kitOf(club, gear), small);
    worn.set(id, c); put(c);
  }).catch(() => {});
  return cv;
}

// ── 위 띠 ──

export const TABS = ['home', 'player', 'league'];
/** 구단의 위 띠: 문장 · 구단 이름 … (WHY upbc) */
export function careerBar(kit, st, o = {}) {
  const club = getClub(st.club.id);
  const bar = kit.bar(clubName(club), { note: o.note || '', back: o.back });
  bar.classList.add('cr-bar');
  const back = bar.querySelector('.k2-back');
  if (back) back.classList.add('cr-back');
  bar.insertBefore(crest(club, 'cr-bar-crest'), bar.title2);
  if (o.tab) {
    const at = TABS.indexOf(o.tab);
    const g = kit.tabs(bar, TABS.map((x) => t('career.hub.tab.' + x)), at, (i) => { if (i !== at && kit.alive()) kit.close('tab.' + TABS[i], i < at ? 'back' : 'go'); });
    g.items.forEach((it) => it.el.classList.add('cr-tab'));
    if (st.me.ap > 0) { g.items[1].el.classList.add('cr-tab-ap'); const n = el('i', 'cr-ap', g.items[1].el, String(st.me.ap)); n.setAttribute('aria-label', t('career.hub.ap', { n: st.me.ap })); }
  }
  if (o.memory) el('span', 'cr-warn', bar.end(), t('career.save.memory.short'));
  if (o.keep) kit.item(el('button', 'k2-item cr-keep-btn', bar.end(), t('career.keep.title')), { key: 'keep', value: 'keep' });
  const lv = kit.coin(bar, o.lv ?? st.me.lv, t('career.look.lv'));
  const coin = kit.coin(bar, num(o.coin ?? st.wallet.coin), t('career.coin'));
  return { bar, lv, coin };
}

// ── 표 · 숫자 칸 · 줄 ──

/** 구단 화면의 순위표에 보일 줄 → [줄들 … (WHY ccns) */
export function tableRows(st, n = 8) {
  const all = standings(st);
  if (all.length <= n) return [all, -1];
  const mid = around(st, n - 1);
  return mid[0].rank <= 2 ? [all.slice(0, n), -1] : [[all[0], ...mid], 1];
}
/** 순위표. 우리 팀 줄만 구단 색이고 … (WHY vnma) */
export function leagueTable(kit, parent, st, rows, full) {
  const begun = st.season.round > 0;                         // 아직 한 경기도 없으면 순위가 없다
  const cols = [{ w: 30 }, { label: leagueTag(myLeague(st)), left: true }, { label: t('career.table.p') }, ...(full ? ['w', 'd', 'l'].map((k) => ({ label: t('career.table.' + k) })) : []), { label: t('career.table.gd') }, { label: t('career.table.pts') }];
  return kit.table(parent, cols, rows.map((r) => {
    const c = getClub(r.club), n = el('span', 'cr-tc', null);
    n.appendChild(crest(c, 'cr-tc-crest'));
    el('span', null, n, clubShort(c));
    return { me: r.club === st.club.id, cells: [begun ? r.rank : '-', n, r.p, ...(full ? [r.w, r.d, r.l] : []), signed(r.gd), r.pts] };
  }), 'cr-table' + (full ? ' cr-table-full' : ''));
}

/** 큰 숫자와 이름 하나 → 숫자 요소 */
export function fig(parent, value, label, cls = '') { const d = el('div', 'cr-fig ' + cls, parent); const b = el('b', 'k2-num', d, String(value)); el('span', null, d, label); return b; }
/** 가는 줄 하나: 이름과 값 → 값 요소 */
export function pf(parent, label, value, cls = '') { const r = el('div', 'cr-pf ' + cls, parent); el('span', null, r, label); const b = el('b', null, r, value === undefined ? '' : String(value)); b.row = r; return b; }
/** 컵케이크와 케이크 구단의 별이나 간판 선수의 이름. 없으면 빈 글 */
export const headName = (id) => { const s = (topClub(id) || {}).star; return s ? s.name || (wpStar(s.id) || {}).name || '' : ''; };
/** 두 팀의 결과 한 줄 (다른 운동장 · 일정) */
export function game(parent, f, mine) {
  const a = getClub(f.home), b = getClub(f.away);
  const l = el('div', 'cr-game' + (f.mine ? ' cr-game-me' : ''), parent);
  el('span', 'cr-game-a', l, clubShort(a));
  l.appendChild(crest(a, 'cr-game-crest'));
  el('b', 'k2-num', l, f.score ? `${f.score[0]} : ${f.score[1]}` : mine || 'VS');
  l.appendChild(crest(b, 'cr-game-crest'));
  el('span', 'cr-game-b', l, clubShort(b));
  return l;
}


/** 난이도의 제안 (POLISH_SPEC 6.1): 글과 단추 하나. (WHY tahx) */
export function softTip(kit, parent, { say, was, set, open = () => true, changed = null }) {
  const p = el('p', 'cr-tip-t', parent), b = el('button', 'k2-item cr-link cr-soft', parent);
  const up = say === 'career.note.harder', to = !up ? 'soft' : was === 0 ? 1 : was === 'soft' ? 0 : 'soft';
  let on = false, ready = open;
  const put = () => {
    p.textContent = t(on ? (up ? 'career.tip.hard.done' : 'career.tip.done') : say);
    b.textContent = b.dataset.label = t(on ? 'career.tip.undo' : up ? 'career.tip.hard' : 'career.tip.soft');
    p.classList.toggle('cr-tip-on', on);
  };
  put();
  return kit.item(b, { key: 'tip', sfx: '', press: () => {
    if (!ready()) return;
    on = !on;
    const st = set(on ? to : was);
    put();
    cue(kit, on ? 'good' : 'tab');
    pop(p, 1.12, 160);
    ready = gate(450);                                      // 두 번 두드린 손이 바로 되돌리지 않게
    if (changed) changed(st);
    kit.focusOn(kit.main, true);
  } });
}

// ── 받는 맛: 하나씩 세어 올린다 ──

/** 차례로 터지는 장면들. (WHY abcn) */
export function reel(kit) {
  const jobs = [], runs = new Set();
  let fast = stillMode(), last = 0;
  const run = (j) => { if (j.ran || !kit.live) return; j.ran = true; j.off(); j.fn(fast); };
  const r = {
    get fast() { return fast; },
    at(ms, fn) { const j = { ms, fn, ran: false, off: () => {} }; jobs.push(j); j.off = kit.after(fast ? 0 : ms, () => run(j)); },
    sweep(ms, step, done) {
      const end = () => { runs.delete(end); step(1); if (done) done(); };
      if (fast || ms <= 0) { end(); return; }
      runs.add(end);
      const t0 = performance.now();
      const go = (now) => {
        if (!runs.has(end) || !kit.live) return;
        const k = Math.max(0, (now - t0) / ms);
        if (k >= 1) { end(); return; }
        step(1 - (1 - k) ** 2.2);
        requestAnimationFrame(go);
      };
      requestAnimationFrame(go);
    },
    count(node, from, to, ms, { fmt = num, tick = true, done } = {}) {
      let shown = null;
      r.sweep(ms, (k) => {
        const s = fmt(k >= 1 ? to : from + (to - from) * k);
        if (s === shown) return;
        shown = s; node.textContent = s;
        const now = performance.now();
        if (tick && !fast && k < 1 && now - last > 55) { last = now; cue(kit, 'tick'); }
      }, done);
    },
    skip() { if (fast) return; fast = true; for (const j of jobs.sort((a, b) => a.ms - b.ms)) run(j); for (const f of [...runs]) f(); },
    get busy() { return jobs.some((j) => !j.ran) || runs.size > 0; },
  };
  return r;
}
/** 도장처럼 한 번 튀어 오른다 */
export const pop = (node, from = 1.5, ms = 200) => anim(node, [{ scale: String(from), opacity: 0.2 }, { scale: '1', opacity: 1 }], { duration: ms });

/** 한 방: 화면을 가로지르는 색 띠에 큰 글. (WHY qusz) */
export function strike(kit, big, small, ms = 620, top = '') {
  const s = el('div', 'cr-strike', kit.root);
  const band = el('div', 'cr-strike-band', s);
  const tx = el('div', 'cr-strike-text', s);
  if (top) el('em', null, tx, top);
  el('b', 'k2-cut', tx, big);
  if (small) el('span', null, tx, small);
  const end = () => s.remove();
  if (stillMode() || calmMode(kit.ctx)) { s.classList.add('cr-strike-calm'); kit.after(ms, end); return; }
  const out = ms - 130;
  band.animate([{ transform: 'translateX(-104%) skewX(-16.7deg)' }, { transform: 'translateX(0) skewX(-16.7deg)', offset: 110 / ms }, { transform: 'translateX(2%) skewX(-16.7deg)', offset: out / ms, easing: 'ease-in' }, { transform: 'translateX(110%) skewX(-16.7deg)' }], { duration: ms, fill: 'both', easing: 'cubic-bezier(.16,1,.3,1)' });
  tx.animate([{ transform: 'translateX(26%)', opacity: 0 }, { transform: 'none', opacity: 1, offset: 170 / ms }, { transform: 'translateX(-2%)', opacity: 1, offset: out / ms, easing: 'ease-in' }, { transform: 'translateX(-40%)', opacity: 0 }], { duration: ms, fill: 'both', easing: 'cubic-bezier(.16,1,.3,1)' }).onfinish = end;
  kit.after(ms + 200, end);
}

/** 처음 ms 동안의 누름은 흘린다 (경기 끝에 연타하던 손) */
export function gate(ms) { const t0 = performance.now(); return () => performance.now() - t0 >= ms; }

/** 결정 판을 꾹 누르는 판으로 만든다 … (WHY wmer) */
export function holdOn(kit, node, o) {
  const fill = el('i', 'cr-fill', null);
  node.insertBefore(fill, node.children[1] || null);
  let v = 0, on = false, over = false, pad = false, raf = 0, last = 0, t0 = 0, upAt = -1e9;
  const padDown = () => { try { return [...navigator.getGamepads()].some((g) => g && g.connected && g.buttons[0] && g.buttons[0].pressed); } catch { return false; } };
  const put = (x) => { v = x; fill.style.transform = `scaleX(${x.toFixed(4)})`; o.step(x); };
  const frame = (now) => {
    raf = 0;
    if (over || !node.isConnected) return;
    const dt = Math.min(100, Math.max(0, now - last));
    last = now;
    if (on && pad && !padDown()) up();
    put(Math.max(0, Math.min(1, v + (on ? dt : -4 * dt) / o.ms)));
    if (v >= 1) { over = true; node.classList.remove('cr-holding'); o.done(); return; }
    if (on || v > 0) raf = requestAnimationFrame(frame);
  };
  const down = (byPad) => {
    if (on || !o.ready() || over) return;          // ready 를 먼저 묻는다: 다 채운 뒤의 누름은 화면이 받아 다음으로 간다
    on = true; pad = byPad; t0 = last = performance.now();
    node.classList.add('cr-holding');
    o.start();
    if (!raf) raf = requestAnimationFrame(frame);
  };
  const up = () => {
    if (!on) return;
    on = false;
    node.classList.remove('cr-holding');
    if (performance.now() - t0 < 260 && !over) o.tap();
  };
  const keyUp = () => { if (!pad) up(); };
  window.addEventListener('keyup', keyUp);
  kit.onClose(() => window.removeEventListener('keyup', keyUp));
  node.addEventListener('pointerdown', (ev) => { if (ev.button > 0 || !kit.alive()) return; try { node.setPointerCapture(ev.pointerId); } catch { /* 합성한 누름 */ } down(false); });
  for (const k of ['pointerup', 'pointercancel']) node.addEventListener(k, () => { upAt = performance.now(); up(); });
  return () => { if (performance.now() - upAt > 350) down(padDown()); return undefined; };      // 손가락을 뗀 뒤의 click 은 누름이 아니다
}

// ── 능력치 줄 (선수 · 포인트 나누기) ──

/** 능력치 하나: 이름 · 막대 · 값. (WHY gdzc) */
export function attrRow(kit, group, o) {
  const n = el('div', 'cr-at' + (o.step ? ' cr-at-can' : '') + (o.locked ? ' cr-stat-locked' : ''), group.el);
  el('span', 'cr-at-l', n, o.label);
  n.dataset.label = o.label;
  const mt = kit.meter(n, o.value / o.max, 0, 'cr-at-m');
  const can = o.step && !o.locked;
  const go = (d) => { if (kit.at !== it) kit.focusOn(it, true); if (o.step(d)) { cue(kit, d > 0 ? 'tick' : 'move'); return true; } return false; };
  const btn = (d) => { const b = el('button', 'cr-pm ' + (d < 0 ? 'cr-stat-minus' : 'cr-stat-plus'), n); b.type = 'button'; b.tabIndex = -1; b.setAttribute('aria-label', `${o.label} ${d < 0 ? '-1' : '+1'}`); kit._hold(b, () => go(d)); return b; };
  if (can) btn(-1);
  const v = el('b', 'k2-num cr-at-v', n, String(o.value));
  if (can) btn(1);
  const up = el('i', 'cr-at-up k2-num', n);
  if (o.tag) el('span', 'cr-tag', n, o.tag);
  const it = kit.item(n, { group, key: o.key, onFocus: o.onFocus, change: can ? (d) => { if (!go(d)) kit.refuse(n); } : undefined });
  const set = (value, add = 0) => {
    v.textContent = String(value);
    n.classList.toggle('cr-at-more', add > 0);
    up.textContent = add > 0 ? '+' + add : '';
    mt.set((value - Math.max(0, add)) / o.max, Math.max(0, add) / o.max);
  };
  set(o.value, 0);
  return { it, set, el: n, meter: mt };
}

export { crest, kitOf, onColor, anim, stillMode, calmMode };

// ── 외형을 고르는 다섯 줄 (만들기 · 외형 바꾸기) ──

/** own = 가진 축구화 색: 스페셜 미션으로만 받는 색은 … (WHY hbcs) */
export function lookRows(kit, list, look, onChange, onView, own = []) {
  if (SHIP.names) return lookTabs(kit, list, look, onChange, onView, own);
  const n = (k, from = 0) => Array.from({ length: k }, (_, i) => i + from);
  const all = {};
  const row = (key, vals, label, color) => {
    const it = kit.row(list, { key, label: t('career.look.' + key), onFocus: onView ? () => onView(key) : undefined, choice: { as: color ? 'cells' : 'step', at: Math.max(0, vals.indexOf(look[key])), options: vals.map((v) => ({ value: v, label: label(v) })), onChange: (v) => { look[key] = v; onChange(key); } } });
    if (color) {
      it.el.classList.add('cr-sw');
      [...it.el.querySelectorAll('.k2-cell')].forEach((c, i) => { c.setAttribute('aria-label', c.textContent); c.textContent = ''; c.classList.add('cr-sw-cell'); el('i', null, c).style.setProperty('background', color(vals[i])); });
    }
    all[key] = [it, vals];
  };
  row('skin', n(5, 1), (i) => t('career.look.skin.n', { n: i }), swatch.skin);
  row('face', n(6), (i) => t('career.look.face.n', { n: i + 1 }));
  row('hair', n(CB.create.look.hair), (i) => t('career.look.hair.' + i));
  row('hairCol', n(8), (i) => t('career.look.col.' + i), swatch.hairCol);
  row('boots', [...n(CB.create.look.boots), ...own.filter((i) => i >= CB.create.look.boots).sort((a, b) => a - b)], (i) => t('career.look.boots.' + i), swatch.boots);
  return () => { for (const [key, [it, vals]] of Object.entries(all)) it.choice.set(vals.indexOf(look[key])); };
}

/** 외형 방의 이름표 둘과 줄 (GROW_SPEC 6.10). (WHY xmgm) */
const LOOK_TABS = [['face', ['skin', 'face', 'brow', 'hair', 'hairCol', 'beard']], ['wear', ['acc', 'sock', 'boots']]];
function lookTabs(kit, list, look, onChange, onView, own) {
  const L = { ...CB.create.look, ...LOOK_PICK }, n = (k, from = 0) => Array.from({ length: k }, (_, i) => i + from), rows = {}, BAND = 1, bare = () => NO_BAND.includes(look.hair);   // 고를 수 있는 수는 LOOK_PICK, 뽑는 수는 CB 그대로
  const vals = { skin: n(5, 1), hairCol: n(8 + L.tint - 1), boots: [...n(L.boots), ...own.filter((i) => i >= L.boots).sort((a, b) => a - b)] };
  const label = { skin: (i) => t('career.look.skin.n', { n: i }), face: (i) => t('career.look.face.n', { n: i + 1, kind: t('career.look.faces').split('|')[i] }), hair: (i) => (i < 12 ? t('career.look.hair.' + i) : t('career.look.hairs').split('|')[i - 12]), hairCol: (i) => (i < 8 ? t('career.look.col.' + i) : t('career.look.tint.' + (i - 7))) };
  const now = (key) => (key === 'hairCol' && look.tint ? 7 + look.tint : look[key]);
  const why = el('p', 'cr-look-why', list.el.parentNode), veil = () => { const off = bare(); rows.acc.el.querySelectorAll('.k2-cell')[BAND].classList.toggle('k2-off', off); why.textContent = off && list.wear ? t('career.look.acc.braid') : ''; };
  const put = (key, v) => {
    if (key === 'acc' && v === BAND && bare()) { rows.acc.choice.set(look.acc === BAND ? 0 : look.acc, true); kit.refuse(rows.acc.el); return; }
    if (key === 'hairCol') { if (v > 7) look.tint = v - 7; else { look.tint = 0; look.hairCol = v; } } else look[key] = v;
    veil(); onChange(key);
  };
  for (const key of LOOK_TABS.flatMap((x) => x[1])) {
    const list1 = vals[key] || n(L[key]), text = label[key] || ((i) => t(`career.look.${key}.${i}`)), color = swatch[key];
    const it = rows[key] = kit.row(list, { key, label: t('career.look.' + key), onFocus: onView ? () => onView(key) : undefined, choice: { as: color || L[key] < 5 && key !== 'beard' ? 'cells' : 'step', at: Math.max(0, list1.indexOf(now(key))), options: list1.map((v) => ({ value: v, label: text(v) })), onChange: (v) => put(key, v) } });
    it.vals = list1;
    if (color) {
      it.el.classList.add('cr-sw', 'cr-sw-' + key);
      [...it.el.querySelectorAll('.k2-cell')].forEach((c, i) => { c.setAttribute('aria-label', c.textContent); c.textContent = ''; c.classList.add('cr-sw-cell'); el('i', null, c).style.setProperty('background', color(list1[i])); });
    }
  }
  const A = rows.acc.choice, m = L.acc;
  rows.acc.change = (d) => { let k = (A.at + d + m) % m; if (k === BAND && bare()) k = (k + d + m) % m; A.set(k); }; // 글쇠는 흐린 칸을 건너뛴다
  const show = (at) => {
    list.wear = at === 1;
    kit.root.classList.toggle('cr-look2-wear', list.wear);
    for (const [i, [, keys]] of LOOK_TABS.entries()) for (const k of keys) rows[k].el.hidden = rows[k].hidden = i !== at;
    veil();
    if (kit.at && kit.at.hidden) kit.focusOn(rows[LOOK_TABS[at][1][0]], true);
    if (list.relay) list.relay();
  };
  const bar = kit.root.querySelector('.k2-bar'), tabs = kit.tabs(bar, LOOK_TABS.map(([id]) => t('career.look.tab.' + id)), 0, show, { swipe: false });
  bar.insertBefore(tabs.el, bar.querySelector('.k2-bar-end'));
  tabs.el.classList.add('cr-look-tabs');
  kit.root.classList.add('cr-look2');
  show(0);
  return () => { for (const key of Object.keys(rows)) rows[key].choice.set(rows[key].vals.indexOf(now(key))); };
}

/** 외형의 줄 → 선수를 보는 자리 … (WHY cmsf) */
export const lookView = (key) => (['skin', 'face', 'hair', 'hairCol', 'brow', 'beard'].includes(key) ? 'head' : key === 'boots' || key === 'sock' ? 'feet' : 'body');

/** 옆으로 밀면 방의 선수가 돌고 … (WHY uvqr) */
export function spinRoom(kit, box, of, turned) {
  let x = 0, on = false, v = 0, at = 0;
  box.addEventListener('pointerdown', (ev) => { if (ev.button > 0 || !kit.alive()) return; on = true; x = ev.clientX; v = 0; at = ev.timeStamp; try { box.setPointerCapture(ev.pointerId); } catch { /* 합성한 누름 */ } });
  box.addEventListener('pointermove', (ev) => {
    const room = of();
    if (!on || !room) return;
    const d = (ev.clientX - x) * 0.55, dt = Math.max(1, ev.timeStamp - at);
    x = ev.clientX; at = ev.timeStamp; v = v * 0.6 + (d / dt) * 0.4;
    if (d) { room.turn(d); turned(); }
  });
  const up = (ev) => { const room = of(); if (on && room && ev.timeStamp - at < 80) room.fling(v * 130); on = false; };
  for (const k of ['pointerup', 'pointercancel']) box.addEventListener(k, up);
}

/** 오른쪽에 선 진짜 선수 (gfx/lookroom.js — 경기의 그 몸). (WHY hcgq) */
export function bodyOf(ui, kit, parent, of, club, { ruler = false, cls = '' } = {}) {
  const box = kit.enter(el('div', 'cr-body k2-noswipe ' + cls, parent), 'fade');
  const P = ui.ctx.portraits;
  let room = null, view = 'body', shut = false;
  const show = () => {
    if (!room) return;
    const p = of(), css = getComputedStyle(box);
    room.show({ id: 'me', kind: 'custom', ext: {}, look: p.look, build: buildOf(p.h, p.w), height: p.h / 100, role: p.role || 'FW', no: p.no, name: p.name, nameEn: p.nameEn, club: club ? club.id : '' },
      { view, calm: calmMode(ui.ctx), ruler: ruler ? { color: css.getPropertyValue('--c').trim(), font: css.getPropertyValue('--cut') } : null });
  };
  if (P && P.lookRoom) {
    P.lookRoom().then((r) => { if (shut) return; room = r; r.el.className = 'cr-room3d'; box.prepend(r.el); show(); }, () => {});
    el('span', 'cr-body-turn k2-sm', box, t('career.look.turn'));
    spinRoom(kit, box, () => room, () => box.classList.add('cr-body-turned'));
  }
  kit.onClose(() => { shut = true; if (room) room.close(); });
  return (to = 'body') => { view = to; box.classList.toggle('cr-body-near', to === 'head'); show(); };
}
