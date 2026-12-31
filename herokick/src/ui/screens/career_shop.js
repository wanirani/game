// src/ui/screens/career_shop.js — 상점의 세 탭과 후원 화면이 함께 쓰는 것: 위 띠, 내 선수의 방, 상표와 문신의 그림, 값과 조건의 글 (SHOP_SPEC 5장). 담당 ui.
//# allFunctionsCalledOnLoad
// WHY jfhg

import { t } from '../text.js';
import { el, num, shirtOf, shirtPic, calmMode, anim, spinRoom } from './career_parts.js';
import { fetchBits, menuPath } from '../menupics.js';
import { s as svg } from '../career_art.js';
import { SHIP, SP_KINDS, shipsSlot } from '../../data/career/loop.js';
import { GEAR_SLOTS, TATTOOS, brandOf, gearOf, gearName } from '../../data/career/gear.js';
import { abilityOf, AB_CATS } from '../../data/abilities.js';
import { gamesFor, wantOf, priceOf } from '../../career/style.js';
import { gearDef, goodsList, wantAll } from '../../career/gear.js';
import { abilList, spDef, spPend } from '../../career/ability.js';
import { lessonNow, lessonList, spWaits } from '../../career/loop.js';
import { styleOf } from '../../data/career/styles.js';
import { buildOf } from '../../career/attrs.js';
import { cardOf, myClub, wornKit } from '../career_view.js';

/** 이번 판에 나오는 꾸미기의 자리와 상점의 탭 */
export const SLOTS = GEAR_SLOTS.filter((x) => shipsSlot(x));
export const TABS = ['gear', 'abil', 'style'].filter((x) => (x === 'gear' ? SLOTS.length : x === 'abil' ? SHIP.abil.length : true));
const NAME = { gear: 'career.gear.tab', abil: 'career.abil.tab', style: 'career.style.entry' };
export const SEEN_MS = 800;                     // 새로 열린 줄을 이만큼 보면 표시가 사라진다
const FAR = 40;                                 // 이보다 많은 경기가 남았으면 경기 수를 적지 않는다

const NOTE = /^(body|up)\./;                    // 기다리는 꼬리표와 업데이트 소식도 gear.fresh 에 있다: 상점의 새것이 아니다 (GROW_SPEC 2.4 · 8.7)
/** 새로 들어온 것이 있는 탭인가: 꾸미기 · 기술은 gear.fresh 를 함께 쓴다 */
export function freshIn(st, tab) {
  if (tab === 'style') return st.style.fresh.length;
  const list = st.gear ? st.gear.fresh.filter((k) => !NOTE.test(k)) : [], isAb = (k) => !!abilityOf(k) || k.startsWith('slot.');
  return TABS.includes(tab) ? list.filter((k) => isAb(k) === (tab === 'abil')).length : 0;
}

/** 수업에서 할 일 한 줄. (WHY fcjz) */
export const teachText = (st, l) => t(`career.teach.${l.id}.g${st.me.role === 'DF' && (l.id === 'T08' || l.id === 'T22') ? '.DF' : ''}`, { n: l.b });
/** 그 종류의 필살기 수업을 나타내는 그림: 내 포지션에 처음 권하는 것 */
export const bestOf = (st, kind) => SP_KINDS[kind].best[st.me.role] || SP_KINDS[kind].learn[0];
/** 값 없이 고를 것 … (WHY vymn) */
const waits = (st, tab) => tab === 'abil' && !!st.gear && ((!!spDef(st) && !(st.me.sp.slots && st.me.sp.slots.first)) || spPend(st).length > 0 || spWaits(st) || (!lessonNow(st) && lessonList(st).some((x) => !x.done)));
/** 위 띠: 상점 · 이름표 셋 · 이용권 · 코인 → { bar, tabs, coin, paint(st) } */
export function shopBar(kit, st, tab) {
  const bar = kit.bar(t(TABS.length > 1 ? 'career.shop.title' : 'career.style.title'));
  bar.classList.add('cr-bar');
  bar.querySelector('.k2-back').classList.add('cr-back');
  let dots = [], tabs = null;
  if (TABS.length > 1) {
    const at = TABS.indexOf(tab);
    tabs = kit.tabs(bar, TABS.map((x) => t(NAME[x])), at, (i) => { if (i !== at && kit.alive()) kit.close('shop.' + TABS[i], 'cut'); });
    tabs.items.forEach((it) => it.el.classList.add('cr-tab'));
    dots = tabs.items.map((it) => el('i', 'cr-st-dot', it.el));
  }
  const coin = kit.coin(bar, num(st.wallet.coin), t('career.coin'));
  coin.el.classList.add('cr-coin');
  const cards = el('span', 'cr-st-cards', bar);                      // 스페셜 미션에서 받은 이용권. 기술에는 쓰지 못하므로 거기서는 보이지 않는다
  const paint = (x) => {
    dots.forEach((d, i) => { d.hidden = i === TABS.indexOf(tab) || !(freshIn(x, TABS[i]) || waits(x, TABS[i])); });
    cards.textContent = tab === 'abil' ? '' : [[100, 'career.style.coupon100'], [50, 'career.style.coupon50']].map(([o, k]) => [k, x.quest ? x.quest.coupons.filter((c) => c.off === o).length : 0]).filter((c) => c[1]).map(([k, n]) => t(k, { n })).join(', ');
  };
  paint(st);
  return { bar, tabs, coin, paint };
}

/** 상점 전체에 하나뿐인 목표의 형편 → { id, name … (WHY dthb) */
export function wantInfo(st) {
  const id = wantAll(st), g = gearOf(id), a = abilityOf(id);
  if (!id) return null;
  if (!g && !a) { const w = wantOf(st); return w && { id, name: styleOf(id).name, price: priceOf(st, id).price, left: w.left, ready: w.ready }; }
  const x = (g ? goodsList(st, g.slot) : abilList(st, a.cat)).find((y) => y.id === id);
  if (!x || x.state === 'own' || x.state === 'worn') return null;
  return { id, name: g ? gearName(g) : a.name, price: x.price, left: Math.max(0, x.price - st.wallet.coin), ready: x.state === 'can' };
}
/** 세 탭을 통틀어 새로 들어온 것의 수 */
export const freshAll = (st) => TABS.reduce((n, x) => n + freshIn(st, x), 0);

/** 후원의 글: 규칙이 준 이름('g')이나 … (WHY hvfz) */
export const sponText = (x, kind = 'pay') => t(`career.spon.${kind}.${String(x.txt).split('.').pop()}`, { n: num(x.coin), m: num(x.half) });

/** 모자란 코인을 몇 경기면 모으는지와 함께 */
export function shortLine(st, miss) { const m = gamesFor(st, miss); return t(m > FAR ? 'career.style.short.far' : 'career.style.short', { n: num(miss), m }); }

// ── 그림 ──

/** 상표의 그림 한 장: 바탕색 네모 위에 로고 (데이터는 data/career/gear.js BRANDS) */
export function brandMark(id, parent, cls = '') {
  const b = brandOf(id), g = svg('svg', { viewBox: '-4 -4 32 32', class: 'cr-mark ' + cls, 'aria-hidden': 'true' }), L = b.logo;
  svg('path', { d: 'M-4 -4H28V28H-4Z', fill: b.bg }, g);
  if (L.f) svg('path', { d: L.f, fill: b.ink }, g);
  if (L.s) svg('path', { d: L.s, fill: 'none', stroke: b.ink, 'stroke-width': L.w || 2, 'stroke-linecap': 'round', 'stroke-linejoin': 'round' }, g);
  if (L.n) svg('path', { d: L.n, fill: 'none', stroke: b.ink, 'stroke-width': 0.9 }, g);
  if (L.p) svg('path', { d: L.p, fill: b.ink }, g);
  if (L.cut) svg('path', { d: L.cut, fill: b.bg }, g);
  if (L.dot) svg('path', { d: L.dot, fill: b.ink }, g);
  parent.appendChild(g);
  return g;
}
/** assets/ui/menu/goods.webp 의 칸 (128 씩 8칸 네 줄). (WHY rhyf) */
export const GOODS_AT = Object.freeze(('hd_rear hd_visor hd_pot hd_straw hd_pop hd_nice hd_lab hd_back hd_gat hd_lux ar_towel ar_flower ar_black ar_guard ar_lab ar_scale ar_lux sk_half sk_odd sk_dot sk_fire '
  + 'bt_rear bt_gomu bt_bus bt_rain bt_pop bt_nice bt_lab bt_horse bt_gold bt_lux').split(' '));
let goods = null;
const loadGoods = (ctx) => (goods ||= fetchBits(ctx, menuPath('goods.webp')).then((m) => { if (!m) goods = null; return m; }));
/** 물건의 작은 그림과 상표. (WHY nqnq) */
export function goodsPic(kit, x, parent, club) {
  if (x.slot === 'tt') return tattooMark(x.art, parent);
  const box = el('span', 'cr-gp', parent);
  if (x.slot === 'kt') shirtPic(kit, box, club, x.id);
  else {
    const c = el('canvas', null, box), i = GOODS_AT.indexOf(x.id);
    c.width = c.height = 128;
    loadGoods(kit.ctx).then((m) => { if (m && i >= 0) c.getContext('2d').drawImage(m, (i % 8) * 128, (i >> 3) * 128, 128, 128, 0, 0, 128, 128); else { c.remove(); box.lastChild.classList.add('cr-gp-only'); } });
  }
  brandMark(x.brand, box);
  return box;
}
/** 문신 한 장: 살색 네모 위의 판박이 */
export function tattooMark(art, parent, cls = '') {
  const T = TATTOOS[art], g = svg('svg', { viewBox: '-14 -2 66 66', class: 'cr-mark cr-mark-tt ' + cls, 'aria-hidden': 'true' });
  if (T.f) svg('path', { d: T.f, class: 'cr-tt-f' }, g);
  if (T.s) svg('path', { d: T.s, class: 'cr-tt-s', 'stroke-width': T.w || 3 }, g);
  if (T.cut) svg('path', { d: T.cut, class: 'cr-tt-c' }, g);
  parent.appendChild(g);
  return g;
}

/** 기술과 필살기의 그림 (24×24, 한 색). f 채운 곳 · s 선 · d 바탕색으로 뚫은 곳 */
const AB_ART = Object.freeze({
  ab_phantom: { f: 'M5 22V11a7 7 0 0 1 14 0v11l-3.5-3L12 22l-3.5-3z', d: 'M8.5 9h2.5v3.5H8.5zM13 9h2.5v3.5H13z' },
  ab_step: { f: 'M14.5 1L4 14h6.5L8.5 23 20 9.5h-7z' },
  ab_burst: { s: 'M0 5l7 7-7 7M7.5 5l7 7-7 7', f: 'M21 9a3 3 0 1 1 0 6 3 3 0 0 1 0-6z' },
  ab_roulette: { s: 'M20 12.5a8 8 0 1 1-2.6-5.9', f: 'M21.5 2v8h-8zM12 10a2.5 2.5 0 1 1 0 5 2.5 2.5 0 0 1 0-5z' },
  ab_cannon: { s: 'M1.5 7H8M1.5 12h4.5M1.5 17H8', f: 'M16 5.5a6.5 6.5 0 1 1 0 13 6.5 6.5 0 0 1 0-13z' },
  ab_banana: { s: 'M4 21C4 11 9.5 5.5 17 5.5', f: 'M14.5 .5L23 5.5l-8.5 5zM10.5 17a3 3 0 1 1 6 0 3 3 0 0 1-6 0z' },
  ab_knuckle: { s: 'M1.5 13c2-5.5 4.5-5.5 6 0s4 5.5 6 0', f: 'M19 8a4 4 0 1 1 0 8 4 4 0 0 1 0-8z' },
  ab_long: { s: 'M1.5 12h10M15.5 3.5H21v17h-5.5', f: 'M10.5 7l7 5-7 5z' },
  ab_cut: { s: 'M12 2.5v19M1.5 12h3.5M7 12h2', f: 'M18 8.5a3.5 3.5 0 1 1 0 7 3.5 3.5 0 0 1 0-7z' },
  ab_clean: { s: 'M21 2.5l-8.5 9.5M15.5 21.5h7', f: 'M10.5 9.5l5 4.5-3.5 7.5H2.5z', d: 'M7.2 15.5l1 .8-3.2 5.2H3.8zM10.4 17.5l1 .6-2 3.4H8.2z' },
  ab_through: { s: 'M16 4.5v11a5.5 5.5 0 0 1-11 0V13', f: 'M1.5 14.5L5 8l3.5 6.5zM16 .5a2.5 2.5 0 1 1 0 5 2.5 2.5 0 0 1 0-5z' },
  ab_head: { s: 'M4 22l9-12', f: 'M10.5 1.5l11 8-4.5 6-11-8z' },
  c_shot_blast: { f: 'M12 1l2.6 6.7L21.5 5l-3 6.6L23 17l-7-.6L12 23l-3-6.9L1.5 17 6 11.6 3 5l6.5 2.7z' },
  c_shot_curve: { f: 'M16.5 2.5a10 10 0 1 0 5 14.5A9.5 9.5 0 0 1 16.5 2.5z' },
  c_shot_zigzag: { s: 'M3 4.5h14L7 12h12L8 20.5' },
  c_shot_ground: { s: 'M1 21.5h5l2.5-5 3 5H23M2.5 11H8', f: 'M17 6a5 5 0 1 1 0 10 5 5 0 0 1 0-10z' },
  c_shot_split: { s: 'M1.5 12L14 5.5M1.5 12H15M1.5 12L14 18.5', f: 'M18.5 1.5a3.2 3.2 0 1 1 0 6.4 3.2 3.2 0 0 1 0-6.4zM19.8 8.8a3.2 3.2 0 1 1 0 6.4 3.2 3.2 0 0 1 0-6.4zM18.5 16.1a3.2 3.2 0 1 1 0 6.4 3.2 3.2 0 0 1 0-6.4z' },
  c_dribble_whirl: { s: 'M12 12.5a2 2 0 1 1 2-2.5c0 4-5.5 5.5-7.5 2S8 3.5 13 3.5s8.5 4 8.5 8.5-4 9-9.5 9-9-3-9-3' },
  c_dribble_ride: { s: 'M1.5 9c3-5 6 5 10.5 0s7 3 10.5 0M1.5 17c3-5 6 5 10.5 0s7 3 10.5 0' },
  c_dribble_dash: { s: 'M3 4.5L10.5 12 3 19.5M12 4.5l7.5 7.5-7.5 7.5' },
  c_dribble_blink: { s: 'M8.5 7A5.2 5.2 0 0 0 3 8.6M1.6 12.5A5.2 5.2 0 0 0 4 16.6M7.5 17.2l1.5-.4', f: 'M17 6.5a5.5 5.5 0 1 1 0 11 5.5 5.5 0 0 1 0-11z' },
  c_dribble_clone: { s: 'M2.5 21v-6M4 9.5a2 2 0 0 1 0-4M21.5 21v-6M20 9.5a2 2 0 0 0 0-4', f: 'M12 2.5a3.2 3.2 0 1 1 0 6.4 3.2 3.2 0 0 1 0-6.4zM7.3 22v-7a4.7 4.7 0 0 1 9.4 0v7z' },
  c_defense_wall: { f: 'M2 4h9v5H2zM13 4h9v5h-9zM2 16h9v5H2zM13 16h9v5h-9zM2 10.3h4.5v4.4H2zM8.3 10.3h7.4v4.4H8.3zM17.5 10.3H22v4.4h-4.5z' },
  c_defense_freeze: { s: 'M12 1.5v21M3 6.8l18 10.4M21 6.8L3 17.2M8.5 3.5L12 7l3.5-3.5M8.5 20.5L12 17l3.5 3.5' },
  c_defense_rush: { f: 'M12 1.5l9 3.5v7c0 5.5-4 9-9 10.5C7 21 3 17.5 3 12V5z', d: 'M11 7h5l-3 4h3.5L10 18l1.5-5H8z' },
  c_defense_pull: { s: 'M22.5 12H13M17.5 6.5L12 12l5.5 5.5', f: 'M5.5 7.5a4.5 4.5 0 1 1 0 9 4.5 4.5 0 0 1 0-9z' },
  c_defense_shock: { s: 'M3 21.5a9 9 0 0 1 18 0M8.5 21.5a3.5 3.5 0 0 1 7 0', f: 'M10.6 1h2.8v4h3.4L12 9.8 7.2 5h3.4z' },
  c_save_punch: { f: 'M5 8.5h3V5h3.5v3.5h1V5H16v3.5h1V6h3.5v8L18 21H8.5L5 16z' },
  c_save_wall: { f: 'M12 1.5l9 3.5v7c0 5.5-4 9-9 10.5C7 21 3 17.5 3 12V5z', d: 'M10.5 7h3v3.5H17v3h-3.5V17h-3v-3.5H7v-3h3.5z' },
  c_save_catch: { s: 'M3 9c0 8 4 12 9 12s9-4 9-12', f: 'M12 4a5 5 0 1 1 0 10 5 5 0 0 1 0-10z' },
});
const SP_BG = Object.freeze({ shot: '#ff8a4d', dribble: '#7cf0c8', defense: '#8fc2ff', save: '#ffd62e' });
/** 기술 한 장: 그 기술의 색 네모 위에 그림. 모르는 것이면 아무것도 그리지 않는다 */
export function abilMark(id, parent, cls = '') {
  const k = String(id).split('@')[0], A = AB_ART[k], a = abilityOf(k), bg = a ? a.color : SP_BG[k.split('_')[1]];
  if (!A) return null;
  const g = svg('svg', { viewBox: '-4 -4 32 32', class: 'cr-mark ' + cls, 'aria-hidden': 'true' }), ink = '#12141c';
  svg('path', { d: 'M-4 -4H28V28H-4Z', fill: bg }, g);
  if (A.s) svg('path', { d: A.s, fill: 'none', stroke: ink, 'stroke-width': 2.8 }, g);
  if (A.f) svg('path', { d: A.f, fill: ink }, g);
  if (A.d) svg('path', { d: A.d, fill: bg }, g);
  parent.appendChild(g);
  return g;
}

// ── 내 선수가 서는 방 ──

/** 방에 세우는 선수의 정의. (WHY zzsg) */
export function meDef(st, gear = gearDef(st)) {
  const p = cardOf(st, false), club = myClub(st);
  const d = { id: 'me', kind: 'custom', ext: {}, look: p.look, build: buildOf(p.h, p.w), height: p.h / 100, role: p.role, no: p.no, name: p.name, nameEn: p.nameEn, club: club ? club.id : '' };
  if (gear) d.gear = gear;
  return d;
}

let everTurned = false;
/** 오른쪽에 선 내 선수 (gfx/lookroom.js — 경기의 그 몸). (WHY brdd) */
export function roomOf(ui, kit, parent, st) {
  const box = kit.enter(el('div', 'cr-st-view k2-noswipe', parent), 'fade');
  const kick = el('span', 'cr-st-kick', box), P = ui.ctx.portraits;
  const hint = P && P.lookRoom && !everTurned ? el('span', 'cr-st-turn', box, t('career.shop.turn')) : null;      // 한 번 돌려 보면 다시 나오지 않는다
  let room = null, shut = false, act = null, turned = false, want = null, onRoom = null;
  const flat = () => { if (!shut) { const p = cardOf(st, false); shirtOf(kit, box, { club: myClub(st), gear: wornKit(st), name: p.name, no: p.no, w: Math.min(box.clientHeight * 0.72, 230 * kit.U) }); } };
  const face = () => {
    if (!room || !want) return;
    const o = { calm: calmMode(ui.ctx), ruler: null, side: want.side };
    if (turned) room.show(want.def, { ...o, view: want.view === 'head' ? 'body' : 'head' });              // 돌려 본 뒤 줄을 바꾸면 정면으로: 보는 자리가 바뀔 때만 방이 각을 처음으로 되돌린다
    turned = false;
    room.show(want.def, { ...o, view: want.view });
  };
  const play = () => {
    kick.textContent = '';
    if (!room || typeof room.play !== 'function') return;
    room.play(act ? { ...act, kick: act.kick || null, onKick: (k) => { if (!shut && act && act.names) kick.textContent = k ? t('career.style.kick', { kind: t('career.style.kick.' + k) }) : ''; } } : null);
  };
  if (P && P.lookRoom) {
    P.lookRoom().then((r) => {
      if (shut) { if (r) r.close(); return; }
      if (!r) { flat(); return; }
      room = r;
      r.el.className = 'cr-room3d';
      box.prepend(r.el);
      face();
      if (act) play();
      if (onRoom) onRoom();
    }, flat);
    spinRoom(kit, box, () => room, () => { turned = everTurned = true; if (hint) hint.remove(); });
  } else flat();
  kit.onClose(() => { shut = true; if (room) { if (typeof room.play === 'function') room.play(null); if (typeof room.match === 'function') room.match(null); room.close(); } });
  return {
    el: box,
    show(def, view = 'body', side = 'R') { want = { def, view, side }; box.classList.toggle('cr-room-cut', view === 'arm' || view === 'feet' || view === 'shoe'); box.classList.toggle('cr-room-bust', view === 'head'); face(); },
    /** 걸치는 순간의 번쩍임 하나 */
    flash() {
      const f = el('i', 'cr-st-flash', box), a = anim(f, [{ opacity: 0.9, transform: 'scale(.5)' }, { opacity: 0, transform: 'scale(1.25)' }], { duration: 320, easing: 'ease-out' });
      if (a) a.onfinish = () => f.remove(); else f.remove();
    },
    play(o) { act = o; if (turned) face(); play(); },
    again: () => { if (act) play(); },
    match(o) { box.classList.toggle('cr-room-cut', !o && !!want && (want.view === 'arm' || want.view === 'feet' || want.view === 'shoe')); box.classList.toggle('cr-room-bust', !o && !!want && want.view === 'head'); if (hint) hint.hidden = !!o; if (room && typeof room.match === 'function') room.match(o); },
    get canMatch() { return !!room && typeof room.match === 'function'; },
    get canAbil() { return !!room && room.abil === true; },
    ready(fn) { if (room) fn(); else onRoom = fn; },
  };
}
export { AB_CATS };

/** 목록에서 옆으로: 왼쪽은 자리 … (WHY uyfs) */
export function sideways(kit, dir, of) {
  if (of && of.more && of.more(dir)) return true;
  if ((dir !== 'left' && dir !== 'right') || !of || !kit.at || kit.at.g !== of.list) return false;
  const to = dir === 'left' ? of.left && of.left() : of.right();
  if (to && !to.hidden) kit.focusOn(to);
  return true;
}
