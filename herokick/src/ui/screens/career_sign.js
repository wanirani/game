// src/ui/screens/career_sign.js — 서명 장면 (docs/CAREER_SPEC.md 6.7). 담당 ui.
//# allFunctionsCalledOnLoad
// 책상 위의 계약서: 서명은 내가 한다. [꾹 눌러 서명] 을 0.8초 누르고 있는 동안 종이 위에 이름이 쓰이고, 다 쓰면 도장이 떨어진다. 놓으면 처음으로 돌아간다. 그때까지는 뒤로 갈 수 있다.
// 도장 뒤에는 새 유니폼이 날아 들어오고 기사로 간다(결정 = 바로). 저장은 도장이 찍힐 때 한 번: onStamp(). params = { me, sign, cards, wishes, prev, canBack, onStamp } → 'ok' | 'back'
// 리그가 오르면 서명도 자란다 (TOP_SPEC 10.1 · 10.2). 떡케이크부터는 이번 시즌의 약속을 고른다. 컵케이크는 계약서 밑에 구단의 깃발이 깔리고 계약 카드를 고르며 박수가 이어진다.
//   케이크는 기자 회견장이다: 후원 상표의 벽, 구단의 색으로 덮은 탁자, 카메라의 불빛, 그리고 질문 하나. 대답할 때까지 저절로 넘어가지 않는다. 불빛은 1초에 세 번 아래이고 움직임 줄이기에서는 없다.
// 카드와 약속(TOP_SPEC 16.3)은 컵케이크와 케이크의 계약에만 있다: cards = ['pay', 'grow', 'fame'] | [], wishes = 약속의 id 셋 | [], prev = 지난번에 고른 카드 | null. 고르게 했으면 onStamp({ card, pick }) 으로 돌려준다. 케이크의 회견장까지 했으면 { v: 'ok', say: 0 | 1 | 2 }

import { t } from '../text.js';
import { el, num, clubName, crest, tint, pf, shirtOf, reel, gate, holdOn, strike, cue, anim, stillMode, calmMode } from './career_parts.js';
import { signature, kitOf, s as svg } from '../career_art.js';
import { fz } from '../../core/textzoom.js';
import { getClub, leagueOfTier, clubShort } from '../../data/career/leagues.js';
import { topClub } from '../../data/career/clubs_top.js';
import { CB } from '../../data/career/career_balance.js';
import { SB, WISHES } from '../../data/career/season_balance.js';
import { wpThing } from '../../data/career/wordplay.js';
import { fill } from '../../career/news.js';

export const HOLD_MS = 800;
const PAPER = [400, 470];
/** 책상 그림에서 맨 위 종이의 네 모서리 (그림 너비 · 높이의 몫) */
const CORNERS = [[0.456, 0.266], [0.670, 0.359], [0.546, 0.704], [0.301, 0.592]];

/** w × h 판을 네 점에 얹는 matrix3d */
function quad(w, h, [a, b, c, d]) {
  const x1 = b[0] - c[0], x2 = d[0] - c[0], sx = a[0] - b[0] + c[0] - d[0], y1 = b[1] - c[1], y2 = d[1] - c[1], sy = a[1] - b[1] + c[1] - d[1];
  const z = x1 * y2 - x2 * y1, g = (sx * y2 - x2 * sy) / z, k = (x1 * sy - sx * y1) / z;
  return `matrix3d(${[(b[0] - a[0] + g * b[0]) / w, (b[1] - a[1] + g * b[1]) / w, 0, g / w, (d[0] - a[0] + k * d[0]) / h, (d[1] - a[1] + k * d[1]) / h, 0, k / h, 0, 0, 1, 0, a[0], a[1], 0, 1].map((v) => +v.toFixed(7)).join(',')})`;
}

/** 붉은 도장: 두 겹 테 안에 별명 */
export function seal(text) {
  const g = svg('svg', { viewBox: '0 0 120 120', class: 'cr-art-seal', 'aria-hidden': 'true' });
  svg('circle', { cx: 60, cy: 60, r: 54, fill: 'none', stroke: 'currentColor', 'stroke-width': 6 }, g);
  svg('circle', { cx: 60, cy: 60, r: 45, fill: 'none', stroke: 'currentColor', 'stroke-width': 2 }, g);
  const w = [...text];
  const lines = w.length > 3 ? [w.slice(0, 2).join(''), w.slice(2).join('')] : [text];
  lines.forEach((x, i) => { const n = svg('text', { x: 60, y: lines.length > 1 ? 55 + i * 30 : 71, 'text-anchor': 'middle', 'font-size': fz(lines.length > 1 ? 27 : 32), fill: 'currentColor', class: 'cr-art-back' }, g); n.textContent = x; });
  return g;
}

// ── 계약 카드와 약속 ──

/** 약속 하나 → { id, lv 1 … 3, text, prize }. 다른 화면도 이 글을 쓴다. sign 에서 읽는 것은 club · tier · three(transfer.js 의 threeOf)뿐이다 */
export function wishText(id, { club, tier, three = [] }, role) {
  const w = WISHES.find((x) => x.id === id), T = CB.tiers[tier], riv = getClub((getClub(club) || {}).rival), n = w.by ? w.by[role][tier] : w.n[tier];
  const award = wpThing({ FW: 'top_scorer', MF: 'best_assist', DF: 'best_defender', GK: 'best_keeper' }[role]);
  const key = 'career.wish.' + id + (w.by ? '.' + role : id === 'V13' && !award ? '.any' : id === 'V12' && three.length === 3 ? '.who' : ''), [a, b, c] = three.map((x) => clubName(getClub(x)));
  return { id, lv: w.lv + 1, text: fill(t(key), { n, club: riv ? clubName(riv) : '', award: award ? award.name : '', a, b, c }), prize: t(w.lv === 2 ? 'career.wish.prize.gold' : 'career.wish.prize', { n: num(Math.round(SB.wish.pay[w.lv] * T.W)) }) };
}

/** 카드의 그림 (한 가지 색): 쌓인 동전 · 공에서 돋은 새싹 · 확성기 */
const ICON = {
  pay: 'M4 7a8 3 0 1 0 16 0a8 3 0 1 0-16 0M4 7v5a8 3 0 0 0 16 0V7M4 12v5a8 3 0 0 0 16 0v-5',
  grow: 'M5 17a7 6 0 1 0 14 0a7 6 0 1 0-14 0M12 14l2.600 1.900l-1 3h-3.200l-1-3zM12 11V6M12 7Q12 2 6 2Q6 7 12 7M12 9Q12 4.500 18 4Q18 9 12 9',
  fame: 'M3 10v5h4l8 5V5L7 10zM7 15l1.500 5.500h3M18 9.500q1.800 3 0 6M20.500 7q3 5.500 0 11',
};
function icon(id) { const g = svg('svg', { viewBox: '0 0 24 24', class: 'cr-art-card', 'aria-hidden': 'true' }); svg('path', { d: ICON[id], fill: 'none', stroke: 'currentColor', 'stroke-width': 1.9, 'stroke-linecap': 'round', 'stroke-linejoin': 'round' }, g); return g; }

/** 조건 아래의 두 묶음을 놓는다 → 지금 고른 것 { card, pick }. 처음부터 골라져 있어 바로 도장으로 갈 수 있다. 전화기에서는 이름표 둘로 한 쪽씩 본다 */
function choices(kit, T, { cards, wishes, prev, sign, role }) {
  const sel = { card: null, pick: null }, box = el('div', 'cr-pick', T), pages = [];
  const mark = (b) => el('i', 'cr-pick-on', b, t('career.card.on'));
  const group = (cls, title, note, axis, list, make, on) => {
    const P = el('section', cls, box), h = el('h3', 'cr-lg-h', P, title);
    if (note) el('span', null, h, note);
    const g = kit.group(el('div', 'cr-pick-row', P), { axis, follow: true, sfx: 'ui_switch', onPick: (i) => on(list[i]) });
    list.forEach((x, i) => { const b = el('button', 'k2-item ' + cls + '-one', g.el); make(b, x); kit.item(b, { group: g, key: cls.slice(3) + i }); });
    pages.push(P);
    return g;
  };
  if (cards.length) {
    const g = group('cr-card', t('career.card.title'), '', 'x', cards, (b, x) => { const [name] = t('career.card.' + x).split(':'); b.appendChild(icon(x)); el('b', null, b, name); mark(b); }, (x) => { sel.card = x; say.textContent = t('career.card.' + x).split(/:\s*/)[1] || ''; });
    const say = el('p', 'cr-card-say', g.el.parentNode);
    g.mark(Math.max(0, cards.indexOf(prev)), true);
  }
  if (wishes.length) {
    group('cr-wish', t('career.wish.title'), t('career.wish.note'), 'y', wishes, (b, x) => { const w = wishText(x, sign, role); el('em', 'cr-wish-lv' + w.lv, b, t('career.wish.lv.' + w.lv)); const d = el('span', null, b); el('b', null, d, w.text); el('small', null, d, w.prize); mark(b); }, (x) => { sel.pick = x; }).mark(0, true);
  }
  if (pages.length > 1) {
    const n = el('nav', 'cr-pick-tabs', null), g = kit.group(n, { axis: 'x', follow: true, sfx: 'ui_switch', onPick: (i) => pages.forEach((p, k) => p.classList.toggle('cr-pick-off', k !== i)) });
    box.insertBefore(n, box.firstChild);
    ['card', 'wish'].forEach((k) => kit.item(el('button', 'k2-item', n, t(`career.${k}.tab`)), { group: g, key: 'page.' + k }));
    g.mark(0, true);
  }
  return sel;
}

// ── 큰 무대의 그림: 모두 CSS 와 SVG 다 ──

let nth = 0;

/** 회견장: 벽 · 탁자 · 마이크 · 앞줄의 사진 기자들. 불빛은 따로 켠다 */
function pressRoom(s, kit, club) {
  const R = el('div', 'cr-press', null), id = 'crpw' + ++nth;
  s.insertBefore(R, s.firstChild);
  const w = svg('svg', { class: 'cr-press-wall', 'aria-hidden': 'true' }, R), p = svg('pattern', { id, width: 600, height: 132, patternUnits: 'userSpaceOnUse' }, svg('defs', {}, w));
  t('career.press.wall').split(', ').forEach((x, i) => { const n = svg('text', { x: 100 + (i % 3) * 200 - (i > 2 ? 100 : 0), y: i > 2 ? 112 : 46, 'text-anchor': 'middle', 'font-size': fz(25), fill: '#fff', class: 'cr-art-back' }, p); n.textContent = x; if (i === 3) { const m = n.cloneNode(true); m.setAttribute('x', 600); p.appendChild(m); } });
  const wall = svg('rect', { width: '100%', height: '100%', fill: `url(#${id})`, opacity: 0.14 }, w);
  kit.onLay(() => { s.style.setProperty('--u1', kit.U.toFixed(4)); const y = (kit.phone ? 50 : 62) * kit.U; wall.setAttribute('y', y); p.setAttribute('patternTransform', `translate(0 ${y}) scale(${kit.U.toFixed(4)})`); });
  el('i', 'cr-press-light', R);
  const T = el('div', 'cr-press-table', R);
  T.appendChild(crest(club, 'cr-press-crest'));
  for (const k of [0, 1, 2]) { const m = svg('svg', { viewBox: '0 0 40 120', class: 'cr-press-mic cr-press-mic' + k, 'aria-hidden': 'true' }, R); svg('path', { d: 'M8 116h24M20 116V84Q20 66 14 46', fill: 'none', stroke: '#0b0c10', 'stroke-width': 5, 'stroke-linecap': 'round' }, m); svg('rect', { x: 2, y: 4, width: 20, height: 42, rx: 10, fill: '#1b1e27', transform: 'rotate(-12 12 25)' }, m); svg('path', { d: 'M2 22L22 18M3 31L23 27', stroke: '#5b6273', 'stroke-width': 2 }, m); }
  return R;
}
/** 뒤에서 본 사진 기자들 한 장: 어깨와 머리, 머리 위로 든 카메라. 뒷면의 작은 화면이 푸르게 켜져 있다. [가로, 머리의 높이] 가 불빛의 자리이고, 탁자의 문장 앞은 비워 둔다 */
const LENS = [[62, 62], [392, 70], [546, 56], [716, 68], [884, 60]];
function photographers(s) {
  const g = svg('svg', { viewBox: '0 0 1000 150', preserveAspectRatio: 'xMidYMax slice', class: 'cr-press-crowd', 'aria-hidden': 'true' });
  let lit = '';
  for (const [c, y] of LENS) {
    const d = `M${c - 78} 150q0-42 46-48q12-2 14-12h36q2 10 14 12q46 6 46 48z M${c - 21} ${y + 10}a21 24 0 1 0 42 0a21 24 0 1 0-42 0z `                      // 어깨 · 머리
      + `M${c - 66} 118L${c - 44} ${y - 28}l13 4L${c - 40} 122z M${c + 66} 118L${c + 44} ${y - 28}l-13 4L${c + 40} 122z `                            // 든 팔
      + `M${c - 38} ${y - 50}h18l5-8h30l5 8h18v34h-76z `;                                                                                              // 카메라
    lit += `M${c - 22} ${y - 44}h36v23h-36z `;
    for (const x of d.split(/(?<=z) /)) if (x) svg('path', { d: x, fill: '#05060a' }, g);
  }
  svg('path', { d: lit, fill: '#7fa4d8', opacity: 0.55 }, g);
  s.appendChild(g);
}

/** 번쩍임: 앞의 것과 0.34초 넘게 떨어져야 켜진다. 움직임 줄이기에서는 켜지지 않는다. top 가장 밝을 때 · ms 켜져 있는 때 */
function flasher(s, kit, top, ms) {
  const F = el('i', 'cr-flash', s);
  let last = -1e9, n = 0;
  return () => {
    const now = performance.now();
    if (stillMode() || calmMode(kit.ctx) || now - last < 340) return;
    last = now;
    F.style.setProperty('--x', `${LENS[(n++ * 3) % LENS.length][0] / 10}%`);
    F.animate([{ opacity: 0 }, { opacity: top, offset: 0.3 }, { opacity: 0 }], { duration: ms });
  };
}

export default function careerSign(ui, { me, sign, cards = [], wishes = [], prev = null, canBack = true, onStamp }) {
  const club = getClub(sign.club);
  const league = leagueOfTier(sign.tier)[0];               // 구단 표의 리그는 처음 자리다. 승격한 팀은 계약서의 단계로 본다
  const open = gate(400), rich = cards.length + wishes.length > 0, big = sign.tier >= 4, press5 = sign.tier >= 5, top = topClub(club.id);
  let stamped = false, hello = false, ended = false, ask = null;
  return ui.screen({
    k2: 'dense', name: 'career_sign', cls: 'cr-sign' + (rich ? ' cr-sign-rich' : '') + (big ? ' cr-sign-big' : '') + (press5 ? ' cr-sign-press' : ''), back: null, focusKey: 'ok',
    onBack: canBack ? (kit) => { if (stamped || ended) return undefined; ended = true; cue(kit, 'move'); return 'back'; } : undefined,
    build(s, kit) {
      tint(s, club);
      const desk = press5 ? pressRoom(s, kit, club) : kit.bg('desk');
      if (!press5) desk.classList.add('cr-desk');
      const flash = big ? flasher(s, kit, press5 ? 0.35 : 0.2, press5 ? 120 : 420) : () => {};
      const bar = kit.bar(t(press5 && sign.kind !== 'book' ? 'career.press.' + sign.kind : 'career.sign.' + sign.kind));
      const back = bar.querySelector('.k2-back');
      if (back) back.classList.add('cr-back');

      // 종이. 컵케이크에서는 구단의 깃발이 밑에 깔린다: 유니폼의 두 색과 무늬 그대로
      const flag = big && !press5 ? el('i', 'cr-flag', s) : null;
      if (flag) { const k = kitOf(club); el('b', 'cr-flag-' + k.pattern, flag); k.colors.slice(0, 2).forEach((c, i) => flag.style.setProperty('--k' + i, c)); }
      const paper = el('div', 'cr-contract', s);
      paper.appendChild(crest(club, 'cr-contract-crest'));
      el('b', 'k2-cut', paper, clubName(club));
      el('span', null, paper, t('career.sign.' + sign.kind));
      const ink = el('div', 'cr-ink', paper), sig = signature(me.name);
      ink.appendChild(sig.svg);
      const stampBox = el('div', 'cr-seal cr-wait', paper);
      stampBox.appendChild(seal(club.name ? clubShort(club) : club.nick));
      if (!press5) kit.onLay(() => {
        // 고르는 칸이 있으면 종이는 오른쪽 판의 왼쪽에 다 들어간다: 그림의 오른쪽 끝은 판의 그늘 속이다
        const W = s.clientWidth || innerWidth, H = s.clientHeight || innerHeight, S = rich ? Math.min(H / 609, kit.U) : H / 609, w = 1500 * S, h = w * 9 / 16, x0 = rich ? W - 448 * kit.U - 0.669 * w : Math.max(-356 * S, W - w), y0 = Math.max(-108 * S, H - h);
        desk.style.backgroundSize = `${w.toFixed(1)}px ${h.toFixed(1)}px`;
        desk.style.backgroundPosition = `${x0.toFixed(1)}px ${y0.toFixed(1)}px`;
        paper.style.transform = quad(...PAPER, CORNERS.map(([a, b]) => [x0 + a * w, y0 + b * h]));
        if (flag) flag.style.transform = paper.style.transform;
      });
      if (press5) photographers(s);

      // 조건
      if (rich && !press5) el('i', 'cr-sign-shade', s);
      const T = el('div', 'cr-terms', s);
      el('b', 'k2-cut cr-terms-club', T, clubName(club));
      el('p', 'k2-sm', T, league.ko);
      const box = el('div', 'cr-terms-list', T);
      const rows = [
        [t('career.sign.wage'), t('career.hub.coin', { n: num(sign.wage * sign.games) })],
        [t('career.look.each'), t('career.hub.coin', { n: num(sign.wage) })],
        [t('career.look.fee'), sign.fee ? t('career.hub.coin', { n: num(sign.fee) }) : t('career.look.nofee')],
        [t('career.sign.no'), t('career.sign.no.v', { n: sign.no })],
        [t('career.sign.term'), `${t('career.sign.term.v')}, ${t('career.look.games', { n: sign.games })}`],
        [t('career.look.cap'), t('career.hub.lv', { n: CB.tiers[sign.tier].lvCap })],
      ].map(([k, v]) => { const b = pf(box, k, v); b.row.classList.add('cr-wait'); return b.row; });
      if (big && top) el('p', 'cr-terms-lore', T, top.lore[1]);
      const sel = rich ? choices(kit, T, { cards, wishes, prev, sign, role: me.role }) : null;

      // 새 유니폼: 도장 다음에 나온다
      if (big) el('i', 'cr-sign-glow', s);
      const H = el('div', 'cr-hello cr-wait', s);
      const again = sign.kind === 'renew' || sign.kind === 'up', hi = t(again ? 'career.sign.again' : 'career.sign.hello', { name: me.name });
      if (big) el('b', 'cr-hello-big k2-cut', H, fill(t(again ? 'career.sign.again.big' : 'career.sign.hello.big'), { name: me.name, club: clubName(club) }));
      shirtOf(kit, H, { club, name: me.name, no: sign.no, w: kit.phone ? (press5 ? 240 : 210) : press5 ? 360 : big ? 330 : 300 });
      if (!big) el('p', null, H, hi);
      if (!big) el('p', 'k2-sm', H, league.ko);

      const tip = el('p', 'cr-sign-tip cr-wait', s, t('career.sign.hold.tip'));
      const later = canBack ? kit.subs([{ label: t('career.sign.back'), key: 'later', press: () => { kit.goBack(); return undefined; } }]) : null;
      if (later) later.items[0].el.classList.add('cr-sign-back');
      const rl = reel(kit);
      const finish = () => { if (ended) return; ended = true; kit.close('ok'); };
      /** 회견장의 질문 하나: 첫 대답이 골라져 있다. 대답은 신문의 작은 제목이 된다 */
      const question = () => {
        if (ask || ended) return;
        ask = { say: 0 };
        s.classList.add('cr-asked');
        const Q = el('div', 'cr-ask', s);
        el('em', null, Q, t('career.press.who'));
        el('b', 'k2-cut', Q, t(again ? 'career.press.ask.again' : 'career.press.ask.join', { league: league.ko }));
        const g = kit.group(el('div', 'cr-ask-list', Q), { axis: 'y', follow: true, sfx: 'ui_switch', onPick: (i) => { ask.say = i; } });
        [0, 1, 2].forEach((i) => kit.item(el('button', 'k2-item cr-ask-one', g.el, t('career.press.say.' + (i || '0.' + me.role))), { group: g, key: 'say' + i }));
        g.mark(0, true);
        kit.focusOn(g.items[0], true);
        act.set({ label: t('career.press.next') });
        act.el.classList.remove('cr-act-wait');
        kit.play(Q, 'left');
        cue(kit, 'reveal');
      };
      const answer = () => { if (ended || !ask) return; ended = true; flash(); kit.close({ v: 'ok', say: ask.say }); };
      /** 도장 뒤의 누름: 회견장은 질문으로, 질문에서는 대답으로. 다른 곳은 바로 기사로 */
      const onward = () => { if (!press5) finish(); else if (ask) answer(); else question(); };

      let part = 0;                                          // 지금까지 쓴 이름 0 … 1
      /** 이름을 p 만큼 쓴다. 획은 차례대로 */
      const write = (p) => {
        const n = sig.strokes.length, k0 = Math.floor(part * n), k1 = Math.floor(p * n);
        sig.strokes.forEach((x, i) => {
          const k = Math.max(0, Math.min(1, p * n - i));
          if (x.classList.contains('cr-sign-latin')) x.style.clipPath = `inset(-20% ${100 - 100 * k}% -20% 0)`;
          else { x.style.strokeDashoffset = String(1 - k); x.style.opacity = k > 0 ? '1' : '0'; }
        });
        if (p > part && k1 !== k0 && k1 % 3 === 1) cue(kit, 'pen');
        part = p;
      };
      write(0);
      const doStamp = () => {
        if (stamped) return;
        stamped = true;
        rl.skip();
        if (later) later.el.classList.add('cr-wait');
        if (back) back.classList.add('cr-wait');
        ink.classList.add('cr-ink-done');
        tip.classList.add('cr-wait');
        stampBox.classList.remove('cr-wait');
        cue(kit, 'stamp');
        if (!stillMode() && !calmMode(kit.ctx)) {
          anim(stampBox, [{ scale: '2.6', opacity: 0 }, { scale: '.94', opacity: 1, offset: 0.6 }, { scale: '1', opacity: 1 }], { duration: 190 });
          anim(desk, [{ translate: '0 0' }, { translate: '0 7px' }, { translate: '0 -3px' }, { translate: '0 0' }], { duration: 190, delay: 110 });
          anim(paper, [{ translate: '0 0' }, { translate: '0 7px' }, { translate: '0 -3px' }, { translate: '0 0' }], { duration: 190, delay: 110 });
        }
        if (onStamp) onStamp(sel ? { card: sel.card, pick: sel.pick } : undefined);
        if (press5) flash();
        kit.after(420, () => {
          hello = true;
          s.classList.add('cr-signed');
          H.classList.remove('cr-wait');
          kit.play(H, 'pic');
          cue(kit, 'cheer');
          strike(kit, clubName(club), hi, 820);
          flash();
          if (big) kit.after(520, () => cue(kit, 'crowd_applause'));
          if (press5) { for (const ms of [450, 950, 1400, 2000, 2700, 3600]) kit.after(ms, flash); kit.after(1200, question); return; }
          if (big) for (const ms of [500, 1000]) kit.after(ms, flash);
          act.set({ label: t('career.sign.toNews') });
          act.el.classList.remove('cr-act-wait');
        });
        act.el.classList.add('cr-act-wait');
        if (!press5) kit.after(stillMode() ? 4400 : big ? 3400 : 3000, finish);
      };
      const act = kit.act(t('career.sign.hold'), { key: 'ok', wide: true, press: () => press(), sfx: '' });
      act.el.classList.add('cr-btn-main', 'cr-sign-ok');
      const press = holdOn(kit, act.el, {
        ms: HOLD_MS, ready: () => { if (stamped) { if (hello) onward(); return false; } return open() && !ended; },
        start: () => { rl.skip(); tip.classList.add('cr-wait'); cue(kit, 'pen'); if (press5) flash(); },
        step: write, done: doStamp,
        tap: () => { if (!stamped) { tip.classList.remove('cr-wait'); cue(kit, 'move'); } },
      });
      s.addEventListener('pointerdown', (ev) => { if (ev.target.closest('button') || !open()) return; if (!hello) rl.skip(); else if (!ask) onward(); });
      kit.enter(paper, 'fade');
      rl.at(0, () => cue(kit, 'paper'));
      rows.forEach((r, i) => rl.at(260 + i * 90, (fast) => { r.classList.remove('cr-wait'); if (!fast) { cue(kit, 'tick'); kit.play(r, 'right'); } }));
    },
  });
}
