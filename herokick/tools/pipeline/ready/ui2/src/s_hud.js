// ── 경기 화면 ── 위 한 줄과 아래 한 줄만 쓴다. 운동장 한가운데에는 아무것도 두지 않는다
const HA = 'fra', HB = 'kor';
function scorebug(s, o = {}) {
  s.style.setProperty('--c0', SLAB[HA][0]); s.style.setProperty('--c1', SLAB[HB][0]); const b = $('div', 'sb', s);
  [[HA, o.a ?? 1], [HB, o.b ?? 2]].forEach(([id, n], i) => { const h = $('div', 'sh h' + i, b); teamCrest(h, id); $('span', 'cut', h, TEAM[id].name); $('b', 'num sc', b, String(n)); }); const m = $('div', 'clk', b); $('b', 'num', m, o.ck || '0:47'); $('span', null, m, t('hud.half2') === 'hud.half2' ? '후반' : t('hud.half2')); return b;
}
const segs = (p, n, cls) => { const e = $('span', 'sg3 ' + (cls || ''), p); for (let i = 0; i < 3; i++) $('i', n >= i + 1 ? 'f' : n > i ? 'h' : '', e); return e; };
function hud(root, busy) {
  const s = $('section', 'scr hud', root), touch = !q.has('keys'); $('div', 'field0', s); scorebug(s, q.has('goal') ? { a: 2, ck: '0:12' } : busy ? { ck: '0:58' } : {});
  const KI = [[1.5, 3, 2, .5, 1], [2, 1, 3, 1.5, 0]]; [HA, HB].forEach((id, i) => { const f = $('div', 'faces f' + i, s), l = i ? TEAM[id].line : [...TEAM[id].line].reverse(); l.forEach((h, k) => { const me = !i && h === 'napoleon', d = $('div', 'fc' + (me ? ' me' : ''), f); $('div', 'im', d).style.backgroundImage = `url(assets/portraits/${h}.webp)`; segs(d, KI[i][k]); }); });
  const pb = $('button', 'pz', s); $('i', null, pb); $('i', null, pb); pb._to = 'pause';
  // 내 선수: 이름, 기력 셋, 체력 한 줄. 오른쪽에 레이더
  const c = $('div', 'pc', s); $('div', 'im', c).style.backgroundImage = 'url(assets/portraits/napoleon.webp)'; const n = $('div', 'pn', c); $('b', 'cut', n, HEROES.napoleon.name); segs(n, busy ? 3 : 1.5, 'big'); const st = $('span', 'sta', n); $('i', null, st).style.width = '68%';
  const m = $('div', 'map', s); $('i', 'hw', m); $('i', 'ccl', m); $('i', 'bx l', m); $('i', 'bx r', m); [[8, 50], [30, 30], [34, 66], [51, 47, 1], [49, 58]].forEach((p) => dot(p, 0)); [[92, 48], [70, 44], [38, 66], [54, 44], [12, 80]].forEach((p) => dot(p, 1)); const bl = $('i', 'ball2', m); bl.style.left = '50%'; bl.style.top = '49%'; function dot([x, y, me], i) { const d = $('i', 'dt d' + i + (me ? ' me' : ''), m); d.style.left = x + '%'; d.style.top = y + '%'; }
  const tag = $('div', 'tagm', s); $('b', null, tag, HEROES.napoleon.name);
  if (touch) { const k = $('div', 'stick', s); $('i', null, k); const B = [['a', 158, 64, 92, '패스'], ['b', 58, 122, 92, '슛'], ['c', 248, 132, 80, '회피'], ['s', 142, 192, 84, '필살기'], ['ult', 51, 222, 80, '궁극기'], ['switch', 234, 222, 78, '전환'], ['sprint', 254, 46, 78, '달리기']]; for (const [id, x, y, d, l] of B) { const b = $('button', 'pad p-' + id + (id === 'ult' && busy ? ' full' : '') + (id === 'b' && busy ? ' hold' : ''), s), sc = Math.max(H / 720, .72), z = Math.max(56, d * sc); Object.assign(b.style, { width: px(z), height: px(z), right: px(x * sc - z / 2), bottom: px(y * sc - z / 2) }); $('span', null, b, l); } }
  else { const kl = $('div', 'keys', s); [['S', '패스'], ['D', '슛'], ['A', '회피'], ['F', '필살기']].forEach(([k, l]) => { const e = $('span', null, kl); $('b', 'keyc', e, k); $('span', null, e, l); }); }
  if (busy) { const g = $('div', 'sgauge', s); $('i', 'gz', g); $('i', 'gf', g); $('i', 'gn', g); $('div', 'praise', s).append(...[['b', 'cut', '완벽한 태클!'], ['span', '', '기력 +1']].map(([a, b, x]) => { const e = $(a, b, null, x); return e; })); $('div', 'nline', s, '1분 남았습니다'); const ch = $('div', 'chain', s); $('b', 'num', ch, '6'); $('span', null, ch, '연속 패스'); }
  if (q.has('goal')) { s.classList.add('scored'); const b = $('div', 'goal', s); $('i', null, b); $('div', 'im', b).style.backgroundImage = 'url(assets/portraits/napoleon.webp)'; $('b', 'cut', b, '골!'); const w = $('div', 'gw', b); $('b', 'cut', w, HEROES.napoleon.name); $('span', null, w, '후반 1:48, 슛 속도 128 km/h'); }
  s.next = () => 'pause'; s.style.setProperty('--c', SLAB[HA][0]); s.style.setProperty('--on', '#fff'); return s;
}
