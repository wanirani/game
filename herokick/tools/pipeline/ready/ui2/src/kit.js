// 한 벌의 도구. 화면 파일은 모두 이것만 쓴다
const q = new URLSearchParams(location.search), STILL = q.has('still'), K = .3;
const $ = (tag, cls, parent, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text !== undefined && text !== null) e.textContent = text; if (parent) parent.appendChild(e); return e; };
const t = (k, v) => String(T[k] ?? k).replace(/\{(\w+)\}/g, (m, n) => (v && n in v ? v[n] : m));
const TEAM = Object.fromEntries(TEAMS.map((x) => [x.id, x]));
/** 팀 색과 그 위의 글자색 */
const SLAB = { kor: ['#d6182c', '#fff'], jpn: ['#5a35e0', '#fff'], chn: ['#f2a900', '#0b0c10'], fra: ['#1c5ae6', '#fff'], eng: ['#d6277f', '#fff'], ita: ['#8f2fd0', '#fff'], gre: ['#0db4d0', '#0b0c10'], egy: ['#f2620f', '#0b0c10'], dream: ['#ffffff', '#0b0c10'] };
HEROES.julius_caesar.f = [.755, .3];
const SHIRT = 'art/shirt.webp';
let U = 1, H = 609, W = 1000, PHONE = false;
const measure = () => { W = innerWidth; H = innerHeight; PHONE = H <= 480; const p = $('i', null, document.body); p.style.cssText = 'position:absolute;width:calc(100 * var(--u))'; U = p.getBoundingClientRect().width / 100; p.remove(); };
const px = (v) => v.toFixed(2) + 'px';
const SNAP = 'cubic-bezier(.16,1,.3,1)';
const anim = (el, fr, o) => (STILL || !el ? null : el.animate(fr, { fill: 'backwards', easing: SNAP, ...o }));
const img = (parent, src, cls) => { const m = $('img', cls, parent); m.src = src; m.alt = ''; m.draggable = false; return m; };
/** 배경 그림 */
const bg = (s, src, cls) => { const b = $('div', 'bg ' + (cls || ''), s); b.style.backgroundImage = `url(${src.includes('/') ? src : `art/key_${src}.webp`})`; return b; };
const crestOf = (id) => (id === 'dream' ? null : CLUBS[id] ? (/^kr5/.test(id) ? `art/club_${id}.svg` : `art/crest_${id.slice(4)}.svg`) : `assets/ui/emblem_${id}.webp`);
const dreamMark = () => { const e = $('span', 'dm'); for (let i = 0; i < 3; i++) $('i', null, e); return e; };
const teamCrest = (parent, id, cls) => { const c = crestOf(id); if (c) return img(parent, c, cls); const e = dreamMark(); if (cls) e.className += ' ' + cls; parent.appendChild(e); return e; };
/** 위 띠: 돌아가기 · 제목 · 차례 */
function bar(s, title, note) { const h = $('header', 'bar', s), b = $('button', 'back', h); $('i', 'chev', b); b.setAttribute('aria-label', t('common.back')); if (title) $('h1', 'cut', h, title); if (note) $('span', /^[\d /]+$/.test(note) ? 'num note' : 'note', h, note); return h; }
function act(s, label, to) { const b = $('button', 'act', s); $('i', null, b); $('span', 'cut', b, label); b._to = to; return b; }
function subs(s, list) { const n = $('div', 'subs', s); return list.map(([l, to]) => { const b = $('button', 'sub', n, l); b._to = to; return b; }); }
function tabs(parent, names, at, pick) { const n = $('nav', 'tabs', parent); return names.map((x, i) => { const b = $('button', 'tab' + (i === at ? ' on' : ''), n, x); b.onclick = () => pick && pick(i); return b; }); }
const meter = (parent, v, add) => { const m = $('div', 'meter', parent); if (add) $('i', 'add', m).style.width = (v + add) * 100 + '%'; $('i', null, m).style.width = v * 100 + '%'; return m; };
/** 고르는 값 하나: 다섯 이하는 칸, 그 위와 퍼센트는 화살표. { el, step } */
function choice(parent, opts, at, cb) {
  if (opts.length <= 5) {
    const box = $('div', 'cells', parent), cs = opts.map((o, i) => { const c = $('button', 'cell', box, o); c.onclick = () => set(i); return c; });
    const set = (i, q0) => { at = Math.max(0, Math.min(opts.length - 1, i)); cs.forEach((c, k) => c.classList.toggle('on', k === at)); if (!q0) cb && cb(at); };
    set(at, true); return { el: box, step: (d) => set(at + d) };
  }
  const box = $('div', 'stepper', parent), a = $('button', 'st', box); $('i', 'chev', a); const m = $('div', 'mid', box), n = $('b', null, m), pct = /%$/.test(opts[1]) ? $('div', 'ticks', m) : null; if (pct) for (let j = 1; j < opts.length; j++) $('i', null, pct);
  const b = $('button', 'st', box); $('i', 'chev r', b);
  const set = (i, q0) => { at = Math.max(0, Math.min(opts.length - 1, i)); n.textContent = opts[at]; if (pct) [...pct.children].forEach((e, j) => e.classList.toggle('f', j < at)); a.classList.toggle('end', !at); b.classList.toggle('end', at === opts.length - 1); if (!q0) cb && cb(at); };
  a.onclick = () => set(at - 1); b.onclick = () => set(at + 1); set(at, true); return { el: box, step: (d) => set(at + d) };
}
/** 위아래로 고르는 목록. rows = [{ el, step?, ok? }] */
function lister(s, rows, on) {
  let at = 0; const long = () => { const p = rows[0] && rows[0].el.parentNode; return p && p.scrollHeight > p.clientHeight + 2 && getComputedStyle(p).overflowY === 'auto'; }; // 넘치는 목록은 고른 줄까지 굴린다
  const sel = (i, quiet) => { at = (i + rows.length) % rows.length; rows.forEach((r, k) => r.el.classList.toggle('on', k === at)); if (long()) rows[at].el.scrollIntoView({ block: 'nearest' }); on && on(at, quiet); };
  rows.forEach((r, i) => { r.el.addEventListener('pointerdown', () => { if (!long()) sel(i); }); r.el.addEventListener('click', () => { if (long()) sel(i); }); });
  s.sel = sel; s.at = () => at;
  s.key = (k) => { if (k === 'down') sel(at + 1); else if (k === 'up') sel(at - 1); else if (rows[at].step && (k === 'left' || k === 'right')) rows[at].step(k === 'left' ? -1 : 1); else if (s.tab && (k === 'tab-' || k === 'tab+')) s.tab(k === 'tab-' ? -1 : 1); };
  return sel;
}
/** 큰 조각 한 장을 칼날 안에 앉힌다: 얼굴이 (cx, cy) 에 오게 */
function seat(m, id, hh, cx, cy, flip) { const f = HEROES[id].f, w = hh * 16 / 9; m.src = `art/big/${id}.webp`; Object.assign(m.style, { width: px(w), height: px(hh), top: px(cy - f[1] * hh), left: px(cx - (flip ? 1 - f[0] : f[0]) * w), transform: flip ? 'scaleX(-1)' : '' }); }
/** 비스듬한 칸 하나에 영웅 한 사람 (설정 · 조작법 · 결과): 화면 오른쪽에 붙는다 */
function heroSlab(s, x, o = {}) {
  const slab = $('div', 'bl slab', s), pt = $('div', 'paint', $('div', 'in', slab)); $('div', 'lit', slab); const fl = $('div', 'flash', slab), he = $('div', 'bl hero', s), inn = $('div', 'in', he), m = $('img', null, inn); $('div', 'foot', inn);
  const f = { slab, he, m, set(id, team, quiet) { f.id = id; const T0 = team || HEROES[id].team; s.style.setProperty('--c', SLAB[T0][0]); s.style.setProperty('--on', SLAB[T0][1]); pt.style.backgroundImage = `url(art/night_${T0}.webp)`; f.lay(); if (!quiet) { anim(fl, [{ opacity: 1 }, { opacity: 0 }], { duration: 170, easing: 'ease-out' }); anim(m, [{ translate: px(110 * U), opacity: 0 }, { translate: '0px', opacity: 1 }], { duration: 230, delay: 20 }); } },
    lay() { const X = x * U, w = W - X + 10; for (const e of [slab, he]) { e.style.setProperty('--x', px(X)); e.style.width = px(w); } const cy = (o.eye || .3) * H, l = X + K * (H - cy); if (f.id) seat(m, f.id, (o.size || 1.2) * H, (l + W) / 2 - X + (o.nudge || 0) * U, cy, o.flip); } };
  return f;
}
/** 두 줄 이름: 띄어쓴 곳 가운데 긴 줄이 가장 짧아지는 곳에서 한 번만 나눈다 */
const twoLines = (n) => { if (n.length <= 6 || !n.includes(' ')) return [n]; let best = null; for (let i = n.indexOf(' '); i > 0; i = n.indexOf(' ', i + 1)) { const w = Math.max(i, n.length - i - 1); if (!best || w < best.w) best = { w, l: [n.slice(0, i), n.slice(i + 1)] }; } return best.l; };
/** 셔츠 등판: 회색 천에 구단 색을 곱하고, 세로 줄이면 줄을 그은 뒤 이름과 번호를 얹는다 */
function shirt(parent, club, name, no, w) {
  const c = CLUBS[club], b = $('div', 'shirt', parent); b.style.width = px(w); const cv = $('canvas', null, b), n1 = $('div', 'nn', b, name), n2 = $('div', 'no', b, String(no)); n1.style.fontSize = px(w * .095); n2.style.fontSize = px(w * .47);
  const lum = (h) => { const v = [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16)); return v[0] * .3 + v[1] * .59 + v[2] * .11; };
  b.style.color = '#fff'; n1.style.color = n2.style.color = lum(c.c[0]) > 170 ? '#0b0c10' : '#fff';
  const m = new Image(); m.onload = () => { cv.width = m.width; cv.height = m.height; const g = cv.getContext('2d'); g.drawImage(m, 0, 0); g.globalCompositeOperation = 'multiply'; g.fillStyle = c.c[0]; g.fillRect(0, 0, m.width, m.height);
    if (c.p === 1) { g.fillStyle = c.c[1]; g.globalAlpha = .9; for (const x of [.17, .77]) g.fillRect(m.width * x, 0, m.width * .06, m.height); g.globalAlpha = 1; } if (c.p === 2) { g.fillStyle = c.c[1]; for (let y = .16; y < 1; y += .2) g.fillRect(0, m.height * y, m.width, m.height * .08); }
    g.globalCompositeOperation = 'destination-in'; g.drawImage(m, 0, 0); }; m.src = SHIRT; b._set = (a, z) => { n1.textContent = a; n2.textContent = z; }; return b;
}
