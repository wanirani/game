// ── 메인 메뉴 ── 밤의 경기장 앞에 선 영웅 한 사람. 줄을 고르면 그 영웅의 칸이 열린다
const MODES = [
  ['quick', 'yi_sunsin', ['menu.rec.wl', { w: 12, l: 5 }], 'team1'], ['career', 'hua_mulan', [`${CAR.season.n}시즌 ${CAR.season.round + 1}라운드`], 'slots'], ['cup', 'julius_caesar', ['menu.rec.cups', { n: 2 }], 'cup'],
  ['dream', 'alexander', ['{n} / 3', { n: 1 }], 'dream'], ['practice', 'miyamoto_musashi', ['{n} / {total}', { n: 7, total: 10 }], 'practice'], ['watch', 'elizabeth_i', null, 'team1'],
];
const DESC = { quick: '두 팀과 경기장을 골라 바로 시작합니다.', career: '내 선수를 만들어 동네 축구부터 올라갑니다.', cup: '여덟 나라의 단판 승부입니다.', dream: '영웅 다섯을 골라 내 팀을 만듭니다.', practice: '과제 열 개로 조작을 배웁니다.', watch: '두 팀을 골라 CPU끼리 붙입니다.', settings: '소리와 화면, 조작을 바꿉니다.', help: '단추마다 하는 일을 봅니다.', toTitle: '첫 화면으로 돌아갑니다.' };
const TOOLS = [['settings', 'settings'], ['help', 'help'], ['toTitle', null]];
function main(root) {
  const s = $('section', 'scr main', root); bg(s, 'night', 'ground');
  const deck = $('div', 'deck', s), grays = MODES.map(([, h]) => { const b = $('div', 'bl gray', deck); img($('div', 'in', b), `art/gray/${h}.webp`); return b; });
  const slab = $('div', 'bl slab', deck), paint = $('div', 'paint', $('div', 'in', slab)); $('div', 'lit', slab); const flash = $('div', 'flash', slab);
  const he = $('div', 'bl hero', deck), inn = $('div', 'in', he), him = $('img', null, inn); $('div', 'foot', inn);
  const ball = img(s, 'art/ball.webp', 'ball');
  img(s, 'art/logo.webp', 'logo');
  const info = $('div', 'info', s), who = $('div', 'who', info), desc = $('p', null, info);
  const list = $('nav', 'list', s), cur = $('div', 'cur', list); $('i', null, cur);
  const rows = MODES.map(([id, , rec]) => { const b = $('button', 'row', list); $('span', 'lb cut', b, t('menu.' + id)); if (rec) $('span', 'rec', b, t(...rec)); return b; });
  const tools = $('div', 'tools', s), small = TOOLS.map(([id]) => $('button', 'tool', tools, t('menu.' + id)));
  let at = -1, X0 = 0;
  const geo = () => { const x = (PHONE ? 292 : 268) * U, shut = 60 * U; return { x, shut, open: W - x - shut * 5 + 14 * U }; };
  function pick(i, quiet) {
    i = (i + 9) % 9; if (i === at && !quiet) return; const was = at; at = i; const g = geo(), oi = i > 5 ? Math.max(0, was > 5 || was < 0 ? 0 : was) : i;
    rows.forEach((r, k) => r.classList.toggle('on', k === i)); small.forEach((r, k) => r.classList.toggle('on', k + 6 === i));
    s.classList.toggle('rest', i > 5);
    let x = g.x; const G = 1.06 * H, gy = .34 * H;
    grays.forEach((b, k) => { const m = b.firstChild.firstChild, w = k === oi ? g.open : g.shut, old = b._x; b._x = x; b.style.width = px(g.shut + 1); b.style.setProperty('--x', px(x)); Object.assign(m.style, { width: px(G), height: px(G), top: px(gy - .34 * G), left: px(K * (H - gy) + g.shut / 2 - .5 * G) });
      if (!quiet && old !== undefined && Math.abs(old - x) > .5) anim(b, [{ transform: `translateX(${px(old)}) skewX(-16.699deg)` }, { transform: `translateX(${px(x)}) skewX(-16.699deg)` }], { duration: 200 }); if (k === oi) X0 = x; x += w; });
    const h = HEROES[MODES[oi][1]], c = SLAB[h.team]; s.style.setProperty('--c', c[0]); s.style.setProperty('--on', c[1]);
    slab.style.setProperty('--x', px(X0)); slab.style.width = px(g.open); he.style.setProperty('--x', px(X0)); he.style.width = px(g.open + 40 * U); paint.style.backgroundImage = `url(art/night_${h.team}.webp)`;
    const cy = .27 * H, l = X0 + K * (H - cy); if (was !== i || quiet) seat(him, h.id, 1.26 * H, (l + Math.min(l + g.open, W)) / 2 - X0 + 12 * U, cy);
    const row = i > 5 ? small[i - 6] : rows[i], ry = row.offsetTop + (i > 5 ? tools.offsetTop - list.offsetTop : 0), rh = row.offsetHeight, yb = list.offsetTop + ry + rh;
    const right = i > 5 ? tools.offsetLeft + row.offsetLeft + row.offsetWidth : g.x + K * (H - yb), tr = `translate(${px(right)}, ${px(ry)})`, old = cur._t; cur.style.height = px(rh); cur.style.transform = tr; cur._t = tr; cur.classList.toggle('tiny', i > 5); cur.style.setProperty('--w', px(row.offsetWidth));
    if (!quiet && old) anim(cur, [{ transform: old }, { transform: tr }], { duration: 120 });
    info.style.left = px(X0 + K * 110 * U + 26 * U); info.style.width = px(g.open - K * 110 * U - 44 * U);
    who.textContent = ''; if (i < 6) { $('span', null, who, h.title); twoLines(h.name).forEach((x) => $('b', 'cut', who, x)); } desc.textContent = DESC[i > 5 ? TOOLS[i - 6][0] : MODES[i][0]];
    ball.style.left = px(X0 + g.open - 158 * U);
    if (!quiet && i < 6) { anim(flash, [{ opacity: 1 }, { opacity: 0 }], { duration: 170, easing: 'ease-out' }); anim(him, [{ translate: px(120 * U), scale: 1.06, opacity: 0 }, { opacity: 1, offset: .3 }, { translate: '0px', scale: 1 }], { duration: 240, delay: 20 }); anim(ball, [{ translate: `${px(-150 * U)} ${px(-60 * U)}`, scale: .3, rotate: '-160deg' }, { translate: '0px 0px', scale: 1, rotate: '0deg' }], { duration: 260, delay: 60 }); anim(info, [{ opacity: 0, translate: px(24 * U) }, { opacity: 1, translate: '0px' }], { duration: 180, delay: 70 }); }
  }
  // 손가락: 누르면 고르고, 누른 채 위아래로 끌면 훑고, 떼면 들어간다. 목록 밖에서 떼면 고르기만 한다
  const under = (e) => { const r = document.elementFromPoint(e.clientX, e.clientY)?.closest('.row,.tool'); return r ? (rows.indexOf(r) >= 0 ? rows.indexOf(r) : 6 + small.indexOf(r)) : -1; };
  let down = false; const onDown = (e) => { const i = under(e); if (i < 0) return; down = true; pick(i); }, onMove = (e) => { if (down) { const i = under(e); if (i >= 0) pick(i); } }, onUp = (e) => { if (!down) return; down = false; if (under(e) === at) press('ok'); };
  s.addEventListener('pointerdown', onDown); s.addEventListener('pointermove', onMove); s.addEventListener('pointerup', onUp); s.addEventListener('pointercancel', () => { down = false; });
  s.key = (k) => { if (k === 'down') pick(at + 1); else if (k === 'up') pick(at - 1); }; s.pick = pick; s.at = () => at; s.lay = () => pick(at, true);
  s.next = () => (at > 5 ? TOOLS[at - 6][1] : MODES[at][3]); s.strike = () => (at < 6 ? { hero: MODES[at][1], name: t('menu.' + MODES[at][0]) } : null);
  pick(+(q.get('i') || 0), true); return s;
}

// ── 두 주장의 충돌 (팀 고르기 · VS) ─────────────────────────
class Clash {
  constructor(parent, o) {
    this.o = o; this.el = $('div', 'stage', parent);
    this.halves = [0, 1].map((i) => { const b = $('div', 'bl half h' + i, this.el); $('div', 'paint', $('div', 'in', b)); return b; });
    this.mates = [0, 1].map((i) => (o.mates ? [0, 1, 2, 3].map(() => { const b = $('div', 'bl mate m' + i, this.el); $('img', null, $('div', 'in', b)); return b; }) : []));
    this.caps = [0, 1].map((i) => { const b = $('div', 'bl capt c' + i, this.el); $('img', null, $('div', 'in', b)); return b; });
    this.seam = $('div', 'bl seam', this.el); this.flash = $('div', 'bl flash2', this.el);
  }
  at() { return W * .5 - K * this.el.offsetHeight * .56; }
  side(i, T0, quiet) {
    const root = this.el.parentNode, sh = this.el.offsetHeight, m4 = this.o.mates, cap = m4 ? 226 * U : W * .62, seam = this.at(), [c, on] = SLAB[T0.id];
    root.style.setProperty('--c' + i, c); root.style.setProperty('--on' + i, on); this.seam.style.setProperty('--x', px(seam)); this.flash.style.setProperty('--x', px(seam)); this.flash.style.width = px(W);
    const h = this.halves[i]; h.style.setProperty('--x', px(i ? seam : -K * sh)); h.style.width = px(i ? W - seam + 4 : seam + K * sh); h.querySelector('.paint').style.cssText = `background-image:url(art/night_${T0.id}.webp);width:${px((i ? W - seam : seam + K * sh) + K * sh + 6)};background-position:${i ? 30 : 60}% 40%`;
    const w = (i ? W - seam - K * sh * .58 - cap : seam + K * sh * .58 - cap) / 4, others = T0.line.filter((x) => x !== T0.cap);
    this.mates[i].forEach((b, k) => { const x = i ? seam + cap + k * w : seam - cap - (4 - k) * w, m = b.querySelector('img'), g = sh * 1.26, gy = .42 * sh, ex = !i && !k ? K * sh : 0, xr = i && k === 3 ? K * sh : 0, id = others[k];
      b.style.setProperty('--x', px(x - ex)); b.style.width = px(w + ex + xr + 1); m.src = T0.id === 'dream' ? `art/gray/${id}.webp` : `art/duo/${id}.webp`; Object.assign(m.style, { width: px(g), height: px(g), top: px(gy - .34 * g), left: px(ex + K * (sh - gy) + w / 2 - .5 * g) });
      if (!quiet) anim(b, [{ translate: px((i ? 90 : -90) * U), opacity: 0 }, { translate: '0px', opacity: 1 }], { duration: 190, delay: 24 + 20 * k }); });
    const B = 34 * U, b = this.caps[i], m = b.querySelector('img'), cy = this.o.eye * sh, x = i ? seam : seam - cap - B;
    b.style.setProperty('--x', px(x)); b.style.width = px(cap + B); const mid = m4 ? (i ? cap * .5 : B + cap * .47) : (i ? 1 : -1) * (this.o.off || 0) * U + (i ? (W - seam - K * (sh - cy)) / 2 : cap + B - (seam + K * (sh - cy)) / 2);
    seat(m, T0.cap, this.o.size * sh, K * (sh - cy) + mid, cy, !i);
    if (!quiet) anim(m, [{ translate: px((i ? 170 : -170) * U), opacity: 0 }, { translate: '0px', opacity: 1 }], { duration: 220 });
  }
  hit() { anim(this.flash, [{ opacity: 1 }, { opacity: 0 }], { duration: 160, easing: 'ease-out' }); }
}
const STATS = [['speed', '속도'], ['power', '힘'], ['shot', '슛'], ['pass', '패스'], ['defense', '수비'], ['tech', '기술']];
const LIST = [...TEAMS.map((x) => ({ id: x.id, name: x.name, cap: x.cap, line: x.line })), { id: 'dream', name: t('dream.defaultName', { n: 1 }), cap: 'king_arthur', line: ['leonidas', 'yi_sunsin', 'zhuge_liang', 'king_arthur', 'miyamoto_musashi'] }];
const TM = (id) => LIST.find((x) => x.id === id);
const avg = (T0, k) => (T0.line.reduce((a, h) => a + HEROES[h].s[k], 0) / 5).toFixed(1);
/** 아래 고르는 띠: 아홉 칸. 고른 칸만 하얀 판 */
function strip(s, items, pick) { const n = $('div', 'strip', s); return items.map((x, i) => { const b = $('button', 'tile', n); $('i', null, b); const c = $('span', 'cr', b); x.paint(c); $('span', 'tn', b, x.name); b.onclick = () => pick(i); return b; }); }

const team1 = (r) => team(r, true);
function team(root, own) {
  const s = $('section', 'scr team' + (own ? ' side0' : ''), root), st = new Clash(s, { mates: true, size: 1.7, eye: .4 });
  bar(s, t(own ? 'team.titleHome' : 'team.titleAway'), t('pick.step', { n: own ? 1 : 2, total: 5 }));
  const names = $('div', 'names', s), score = $('div', 'score', s), tb = $('div', 'abil');
  const sides = [0, 1].map((i) => { if (i) score.appendChild(tb); const d = $('div', 'side s' + i, score), e = $('span', 'cr', d), n = $('div', 'nm', d); $('b', 'cut', n); $('span', null, n); return d; });
  $('i', null, tb); STATS.forEach(([, l]) => $('span', 'l', tb, l)); const cells = [0, 1].map((i) => { $('i', 'chip k' + i, tb); return STATS.map(() => $('b', 'num', tb)); });
  const tiles = strip(s, LIST.map((x) => ({ name: x.name.replace(/\(.+\)$/, ''), paint: (c) => teamCrest(c, x.id) })), (i) => pick(i)); act(s, t('pick.select'), own ? 'team' : 'pitch');
  let mine = LIST[0]; let at = -1;
  function side(i, T0, quiet) {
    st.side(i, T0, quiet); names.querySelectorAll('.n' + i).forEach((e) => e.remove());
    const sh = st.el.offsetHeight, seam = st.at(), cap = 226 * U, lx = i ? seam + cap + 10 * U : 14 * U, lw = i ? (W - lx - 6 * U) / 4 : (seam - cap + 34 * U) / 4;
    const label = (h, x, ww, big) => { const n = $('div', 'n n' + i + (big ? ' big' : ''), names); n.style.left = px(x); n.style.width = px(ww); $('span', 'ro', n, HEROES[h].role + (big ? ' ' + t('team.captain') : '')); (big ? [HEROES[h].name] : twoLines(HEROES[h].name)).forEach((q0) => $('b', big ? 'cut' : '', n, q0)); };
    T0.line.filter((h) => h !== T0.cap).forEach((h, k) => label(h, lx + k * lw, lw, false)); label(T0.cap, i ? seam + 36 * U : seam - cap + 40 * U, cap, true);
    const d = sides[i], c = d.querySelector('.cr'); c.textContent = ''; teamCrest(c, T0.id); const p = /^(.+?)(\(.+\))?$/.exec(T0.name), nb = d.querySelector('b'); nb.textContent = p[1]; if (p[2]) $('small', null, nb, p[2].slice(1, -1)); d.querySelector('.nm span').textContent = t(i ? 'team.cpu' : 'team.you');
  }
  function pick(i, quiet) {
    i = (i + 9) % 9; if (!own && LIST[i] === mine) i = i > at ? i + 1 : 8; at = i; let o = LIST[i]; if (own) { mine = o; o = LIST[mine === LIST[3] ? 0 : 3]; side(0, mine, quiet); } else side(1, o, quiet);
    STATS.forEach(([k], n) => { const a = avg(mine, k), b = avg(o, k); [a, b].forEach((v, j) => { cells[j][n].textContent = v; cells[j][n].className = 'num' + (+v < +(j ? a : b) ? ' lo' : ''); }); });
    tiles.forEach((b, k) => { b.classList.toggle('on', k === i); b.classList.toggle('mine', !own && LIST[k] === mine); }); const cc0 = SLAB[LIST[i].id]; s.style.setProperty('--c', cc0[0]); s.style.setProperty('--on', cc0[1]); if (!quiet) st.hit();
  }
  s.at = () => at; s.lay = () => { side(0, mine, true); if (own) st.side(1, LIST[3], true); pick(at, true); }; side(0, mine, true); if (own) { side(1, LIST[3], true); const d = sides[1]; d.querySelector('b').textContent = '상대 팀'; d.querySelector('.nm span').textContent = '다음에 고릅니다'; d.querySelector('.cr').textContent = ''; names.querySelectorAll('.n1').forEach((e) => e.remove()); } pick(+(q.get('i') || (own ? 0 : 3)), true);
  s.key = (k) => { if (k === 'right') pick(at + 1); else if (k === 'left') pick(!own && at === 1 ? 8 : at - 1); }; s.next = () => (own ? 'team' : 'pitch'); return s;
}

// ── VS ── 두 주장이 화면을 반씩 가르고 부딪친다
function vs(root) {
  const s = $('section', 'scr vs', root), st = new Clash(s, { mates: false, size: 1.5, eye: .33, off: 10 }), A = TM(q.get('a') || 'kor'), B = TM(q.get('b') || 'fra');
  const f = $('div', 'plateb', s), side = (T0, i) => { const d = $('div', 'vst t' + i, f), c = $('span', 'cr', d); teamCrest(c, T0.id); const n = $('div', null, d); $('b', 'cut', n, T0.name.replace(/\(.+\)$/, '')); $('span', null, n, `${HEROES[T0.cap].name}, ${HEROES[T0.cap].title}`); };
  side(A, 0); const m = $('div', 'vsm', f); $('b', 'cut', m, PITCHES[0].name); $('span', null, m, `${t('vs.half', { m: 2 })}, ${t('vs.diff', { name: '보통' })}`); side(B, 1);
  $('div', 'vsword cut', s, 'VS'); $('button', 'skip', s, t('vs.go'))._to = 'loading'; s.style.setProperty('--c', '#fff');
  s.lay = () => { st.side(0, A, true); st.side(1, B, true); }; s.lay(); s.hit = () => st.hit(); s.next = () => 'loading'; return s;
}
