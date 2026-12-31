// src/ui/screens/teamselect.js — 팀 고르기 (ARCHITECTURE 1.10 · 3.2절, GDD 16.1). 담당 ui.
//# allFunctionsCalledOnLoad
// 흰 선 하나가 화면을 가르고 두 팀이 마주 본다: 주장은 제 색으로 크게, 동료 넷은 팀 색 한 가지로 (../clash.js). 그 아래에 두 팀의 이름과 여섯 능력치(다섯 사람의 평균),
// 맨 아래의 문장 띠에서 좌우로 바꾸고 결정 판(Enter · A · 누름)으로 정한다. 내 팀을 고를 때 오른쪽 절반은 어둡다.
// params = { side: 0|1, watch, value, taken, dreams: [Dream|null ×3], random, n, total, title } → 팀 값('kor' · 'dream0' · 'random') | '' (뒤로).
// 이미 고른 팀(taken)은 띠에 흐리게 남고, 글쇠로는 건너뛰며, 누르면 거절하고 까닭을 말한다.
// 여덟 나라의 표(records.teams[내 나라].beat, POLISH_SPEC 7.4): 상대를 고를 때 문장 아래의 점 넷이 이겨 본 난이도만큼 켜지고, 내 팀을 고를 때 이긴 나라의 수가 보인다. 일곱을 다 이긴 나라의 문장에는 금색 테가 선다.
// teamInfo · lineupOf · titleKeyFor 는 다른 화면도 쓴다.

import { t, clean as cleanText } from '../text.js';
import { el, px, anim, TAN, crest, nameLines, fetchPic, nightPath, bigPath, duoPath } from '../stagekit.js';
import { Clash, faceOf, facesOf, dreamMark, fitText } from '../clash.js';
import '../text_front.js';

const ROLE_ORDER = ['GK', 'DF', 'MF', 'FW', 'FW'];

export function titleKeyFor(side, watch) {
  if (watch) return side === 1 ? 'team.titleWatchAway' : 'team.titleWatchHome';
  return side === 1 ? 'team.titleAway' : 'team.titleHome';
}

/**
 * 고르기 값 → 화면용 팀 { kind: 'nation'|'dream'|'random', value, name, sub, colors, lineup, captain, motto }.
 * value 는 나라 id · 'dreamN' · 'random' 또는 CustomLineup 객체(경기 config 의 home · away).
 */
export function teamInfo(data, value, dreams) {
  if (value === 'random') return { kind: 'random', value, name: t('team.random'), sub: '?', colors: null, lineup: [], captain: null, motto: '' };
  let dream = value && typeof value === 'object' ? value : null;
  const m = /^dream([0-2])$/.exec(typeof value === 'string' ? value : '');
  if (m && dreams) dream = dreams[Number(m[1])] || null;
  if (dream) {
    return { kind: 'dream', value, name: cleanText(dream.name), sub: t('team.dreamTag'), colors: dream.colors, lineup: dream.lineup.slice(), captain: dream.captain, motto: '' };
  }
  let team = null;
  try { team = data.getTeam(value); } catch { team = data.listTeams()[0]; }
  return { kind: 'nation', value: team.id, name: cleanText(team.name), sub: team.id.toUpperCase(), colors: team.colors, lineup: team.lineup.slice(), captain: team.captain, motto: team.motto || '', nameEn: team.nameEn };
}

/** 팀의 다섯 영웅 [{ hero, role, captain }] — 칸 순서(GK DF MF FW FW) */
export function lineupOf(data, team) {
  return (team.lineup || []).map((id, i) => {
    let hero = null;
    try { hero = data.getHero(id); } catch { hero = { id, name: id, role: ROLE_ORDER[i], title: '' }; }
    return { hero, role: ROLE_ORDER[i] || hero.role, captain: id === team.captain };
  });
}

const STATS = ['speed', 'power', 'shot', 'pass', 'defense', 'tech'];
const SAY_MS = 1700;                 // 거절하는 까닭이 떠 있는 시간
const LEVELS = 4;                    // 난이도의 수: 쉬움 · 보통 · 어려움 · 전설
const NATION_IDS = (data) => data.listTeams().map((x) => x.id);

/** '이탈리아(로마)' → ['이탈리아', '로마'] */
export function nameParts(name) {
  const m = /^(.+?)\((.+)\)$/.exec(name);
  return m ? [m[1], m[2]] : [name, ''];
}

/** 그 나라로 이긴 나라들 → { 상대 나라: 난이도 0 ~ 3 }. 모르는 나라와 틀린 값은 버린다 */
export function beatOf(save, data, id) {
  const rec = save ? save.get('records', null) : null, row = rec && rec.teams && rec.teams[id], beat = (row && row.beat) || {}, out = {};
  for (const x of NATION_IDS(data)) if (x !== id && Number.isInteger(beat[x]) && beat[x] >= 0) out[x] = Math.min(LEVELS - 1, beat[x]);
  return out;
}

/** 다섯 사람의 평균 능력치 { speed: '6.4', … }. 무작위면 null */
function averages(data, info) {
  if (!info.lineup.length) return null;
  const out = {};
  for (const k of STATS) out[k] = (info.lineup.reduce((a, id) => { try { return a + data.getHero(id).stats[k]; } catch { return a; } }, 0) / info.lineup.length).toFixed(1);
  return out;
}

export default function teamselect(ui, params = {}) {
  const data = ui.ctx.data;
  const side = params.side === 1 ? 1 : 0;
  const dreams = params.dreams || [];
  const list = [...NATION_IDS(data), ...dreams.map((d, i) => (d ? 'dream' + i : null)).filter(Boolean), ...(params.random ? ['random'] : [])].map((v) => teamInfo(data, v, dreams));
  const taken = side === 1 && params.taken ? list.findIndex((x) => x.value === params.taken) : -1;
  let at = Math.max(0, list.findIndex((x) => x.value === params.value));
  if (at === taken) at = (at + 1) % list.length;

  /** 고르기 값 하나 → Clash 의 한쪽 */
  const whoOf = (info, face, foe) => {
    if (info.kind === 'random') return { face, captain: null, mates: NATION_IDS(data).filter((id) => id !== foe).map((id) => data.getTeam(id).captain), crowd: true };
    return { face, captain: info.captain, mates: info.lineup.filter((id) => id !== info.captain) };
  };
  const idOf = (info) => (info.kind === 'nation' ? info.value : null);
  /** 관전이 아니면 나라마다의 표. 아무 나라도 이겨 본 적이 없으면 표를 보이지 않는다 */
  const table = params.watch ? {} : Object.fromEntries(NATION_IDS(data).map((id) => [id, beatOf(ui.ctx.save, data, id)]));
  const wins = (id) => (table[id] ? Object.keys(table[id]).length : 0), full = (id) => !!table[id] && wins(id) >= NATION_IDS(data).length - 1, any = NATION_IDS(data).some(wins);
  /** 경기 설정에 들어갈 값: 나라 id 또는 드림팀. 두 팀의 색이 겹치면 상대가 갈아입을 옷까지 여기서 본다 (VS · 경기와 같은 색) */
  const sideOf = (info) => (info.kind === 'nation' ? info.value : info.kind === 'dream' ? dreams[Number(String(info.value).slice(5))] || info : null);
  const mine = side === 1 ? teamInfo(data, params.taken || 'kor', dreams) : null;
  const mineFace = mine && faceOf({ id: idOf(mine), colors: mine.colors });
  /** 내 팀을 고르는 동안 오른쪽에 어둡게 서 있는 팀: 지난번 상대 (같으면 다른 팀) */
  const ghostOf = (info) => {
    const last = (ui.ctx.save && ui.ctx.save.get('last', null)) || {};
    const ids = [last.away, 'fra', 'kor'].filter((v) => NATION_IDS(data).includes(v) && v !== info.value);
    return teamInfo(data, ids[0], dreams);
  };
  const warm = (k) => {
    const x = list[(k + list.length) % list.length];
    const paths = x.kind === 'random' ? NATION_IDS(data).map((id) => duoPath(data.getTeam(id).captain))
      : [x.kind === 'nation' ? nightPath(x.value) : nightPath('dream'), bigPath(x.captain), ...x.lineup.filter((id) => id !== x.captain).map(duoPath)];
    return Promise.all(paths.map((p) => fetchPic(ui.ctx, p)));
  };
  /** 이 화면에 있는 동안 나머지 팀도 하나씩: 멀리 있는 팀을 바로 눌러도 얼굴이 곧 나온다 */
  const warmRest = async (alive) => { for (let k = 0; k < list.length && alive(); k++) await warm(k); };

  let draw = null;
  return ui.screen({
    k2: 'picture', name: 'teamselect', cls: 'k2-team' + (side ? '' : ' k2-team-own'), back: '',
    shown: (how, kit) => { if (how !== 'cut') draw.clash.enter(); kit.after(260, () => warm(at + 1).then(() => warm(at - 1)).then(() => warm(at + 2)).then(() => warmRest(() => kit.alive())).then(() => ui.warmMatch({}))); },
    // 좌우: 이미 고른 팀은 건너뛴다
    onNav: (dir, kit) => {
      if ((dir !== 'left' && dir !== 'right') || taken < 0 || kit.at?.g !== draw.strip) return false;
      const d = dir === 'left' ? -1 : 1, n = list.length;
      let k = (at + d + n) % n;
      if (k === taken) k = (k + d + n) % n;
      draw.strip.choose(k);
      return true;
    },
    build: (s, kit) => {
      const clash = new Clash(kit, s, { mates: true, cap: 226, size: 1.7, eye: 0.4 });
      const bar = kit.bar(params.title || t(titleKeyFor(side, params.watch)), { note: params.n ? t('pick.step', { n: params.n, total: params.total || params.n }) : '' });
      const say = el('span', 'k2-team-say', bar.end(), t('team.taken'));
      say.hidden = true;
      const names = el('div', 'k2-team-names', s), score = el('div', 'k2-team-score', s);
      const ids = [0, 1].map((i) => {
        const d = el('div', 'k2-team-id k2-team-id' + i, score), mark = el('span', 'k2-team-mark', d), n = el('div', 'k2-team-nm', d);
        return { mark, name: el('b', 'k2-cut', n), more: el('small', null, n), tag: el('span', null, n) };
      });
      const tb = el('div', 'k2-team-stats', null);
      score.insertBefore(tb, score.lastChild);
      el('i', null, tb);
      for (const k of STATS) el('span', null, tb, t('hero.stat.' + k));
      const cells = [0, 1].map((i) => { el('i', 'k2-team-chip k2-team-chip' + i, tb); return STATS.map(() => el('b', 'k2-num', tb)); });

      const fillId = (i, info, face, tag) => {
        const x = ids[i], [name, more] = nameParts(info.name);
        x.mark.textContent = '';
        if (info.kind === 'nation') crest(ui.ctx, x.mark, info.value);
        else if (info.kind === 'dream') dreamMark(crest(ui.ctx, x.mark, null), face);
        else el('b', 'k2-cut', x.mark, '?');
        x.name.textContent = name; x.more.textContent = more; x.tag.textContent = tag;
        if (side || i) return;
        x.mark.classList.toggle('k2-team-full', full(idOf(info)));
        if (any && idOf(info)) el('b', 'k2-num k2-team-wins', x.tag, t('team.beat', { n: wins(idOf(info)) }));
      };
      /** 팀 이름은 문장과 능력치 사이에 든다 (직접 지은 드림팀의 이름은 열 글자까지) */
      const layId = (i) => { const a = ids[i].name.parentNode.getBoundingClientRect(), b = tb.getBoundingClientRect(); fitText(ids[i].name, (i ? a.right - b.right : b.left - a.left) - 14 * kit.U, 16); };
      /** 띠의 칸보다 긴 드림팀 이름은 '드림팀 2' 로 (고르면 위에 온 이름이 나온다) */
      const layTiles = () => list.forEach((x, k) => {
        if (x.kind !== 'dream') return;
        const n = strip.items[k].el, s1 = n.querySelector('.k2-tile-name');
        s1.textContent = x.name;
        if (s1.offsetWidth > n.clientWidth - 6) s1.textContent = t('dream.defaultName', { n: Number(x.value.slice(5)) + 1 });
      });
      const label = (i, id, role, big) => {
        let hero = null;
        try { hero = cleanText(data.getHero(id).name); } catch { hero = id; }
        const n = el('div', `k2-team-n k2-team-n${i}${big ? ' k2-team-big' : ''}`, names);
        el('span', null, n, t('role.' + role) + (big ? ' ' + t('team.captain') : ''));
        nameLines(n, 'b', big ? 'k2-cut' : null, hero);
        return n;
      };
      const labels = [null, null];
      const fillNames = (i, info) => {
        names.querySelectorAll('.k2-team-n' + i).forEach((x) => x.remove());
        labels[i] = null;
        if (!info || !info.lineup.length) return;
        const all = lineupOf(data, info).map((x) => ({ ...x, id: x.hero.id }));
        const cap = all.find((x) => x.captain);
        labels[i] = { mates: all.filter((x) => !x.captain).map((x) => label(i, x.id, x.role, false)), cap: cap ? label(i, cap.id, cap.role, true) : null };
      };
      /** 이름을 놓는다: 칸은 이름의 너비만큼, 남는 자리는 고르게. 모자라면 글자를 13px 까지 줄이고, 그래도 모자라면 둘씩 두 줄로 엇갈린다 */
      const layNames = (i) => {
        const L = labels[i];
        if (!L) return;
        const U = kit.U, seam = clash.at(), safe = Math.max(0, -s.offsetLeft), cap = clash.capW;
        const all = [...L.mates, ...(L.cap ? [L.cap] : [])];
        for (const n of all) { n.classList.remove('k2-team-tight', 'k2-team-high'); n.style.left = '0px'; }
        // 너비는 글자 크기가 바뀐 뒤에만 다시 잰다: 자리를 놓으면서 읽으면 이름마다 배치를 다시 계산한다
        const ws = new Map(), wide = (n) => { let w = ws.get(n); if (w === undefined) ws.set(n, w = n.offsetWidth); return w; };
        const edge = s.clientWidth;
        let capH = L.cap ? L.cap.offsetHeight : 0;
        const capAt = () => { const w = L.cap ? wide(L.cap) : 0; return i ? seam + 22 * U + TAN * (L.cap ? capH + 10 * U : 0) : seam - 20 * U - w; };      // 선이 위로 갈수록 오른쪽으로 눕는다
        const room = () => (i ? [capAt() + (L.cap ? wide(L.cap) : 0) + 14 * U, edge - 10 * U - safe] : [12 * U + safe, capAt() - 12 * U]);
        const sum = (list) => list.reduce((a, n) => a + wide(n), 0), air = 7 * U;
        const fits = () => { const [a, b] = room(); return sum(L.mates) + air * (L.mates.length - 1) <= b - a; };
        if (!fits()) { ws.clear(); for (const n of all) n.classList.add('k2-team-tight'); capH = L.cap ? L.cap.offsetHeight : 0; }
        const rows = fits() ? [L.mates] : [L.mates.filter((_, k) => !(k % 2)), L.mates.filter((_, k) => k % 2)];
        if (rows[1]) for (const n of rows[1]) n.classList.add('k2-team-high');
        rows.forEach((row, r) => {
          // 되도록 자기 그림 밑에: 동료들의 칸이 시작하는 곳부터. 모자라면 주장 이름 옆까지 쓴다
          let [a, b] = room();
          const need = sum(row) + air * (row.length - 1), a0 = i ? Math.max(a, seam + cap + 10 * U) : a, b0 = i ? b : Math.min(b, seam - cap + 48 * U);
          if (b - a0 >= need) a = a0; else a = i ? b - need : a;
          b = i ? b : Math.max(b0, a + need);
          const extra = Math.max(0, b - a - sum(row)) / row.length;
          let x = a + (rows.length > 1 && r ? 16 * U : 0);
          for (const n of row) { n.style.left = px(Math.min(x + extra / 2, b - wide(n))); x += wide(n) + extra; }
        });
        if (L.cap) L.cap.style.left = px(capAt());
      };
      const numbers = (i, own, other) => cells[i].forEach((c, k) => {
        const v = own ? own[STATS[k]] : '?';
        c.textContent = v;
        c.classList.toggle('k2-team-low', !!own && !!other && Number(v) < Number(other[STATS[k]]));
      });

      const pick = (k, quiet) => {
        if (k === taken) { refuse(k); return; }
        at = k;
        const info = list[k];
        if (side === 0) {
          const face = faceOf({ id: idOf(info), colors: info.colors }), ghost = ghostOf(info);
          clash.side(0, whoOf(info, face), quiet);
          clash.side(1, whoOf(ghost, faceOf({ id: ghost.value })), true);
          fillId(0, info, face, t(params.watch ? 'team.home' : 'team.you'));
          fillNames(0, info);
          numbers(0, averages(data, info), null);
          kit.tint(idOf(info) || face.pair[0]);
        } else {
          const face = info.kind === 'random' ? faceOf({}, { foe: mineFace }) : facesOf(data, [sideOf(mine), sideOf(info)])[1], a = averages(data, mine), b = averages(data, info);
          clash.side(1, whoOf(info, face, mine.value), quiet);
          fillId(1, info, face, info.kind === 'random' ? t('team.random.sub') : t(params.watch ? 'team.away' : 'team.cpu'));
          fillNames(1, info);
          numbers(0, a, b);
          numbers(1, b, a);
          kit.tint((!face.wash && idOf(info)) || face.pair[0]);
        }
        layId(side); layNames(side);                  // 다 적은 뒤에 한꺼번에 잰다: 적고 재기를 번갈아 하면 그때마다 화면 전체의 배치를 다시 계산한다
        if (!quiet) { clash.hit(); warm(k + 1); warm(k - 1); }
      };

      let saidAt = -1e9, off = null;
      const refuse = (k) => {
        const tile = strip.items[k].el;
        strip.choose(at, true);                       // 고른 팀은 그대로
        if (performance.now() - saidAt < 300) return;
        saidAt = performance.now();
        say.hidden = false;
        anim(say, [{ translate: px(60 * kit.U), opacity: 0 }, { translate: '0px', opacity: 1 }], { duration: 120 });
        kit.refuse(tile);
        if (off) off();
        off = kit.after(SAY_MS, () => { say.hidden = true; });
      };

      if (side === 1) {
        clash.side(0, whoOf(mine, mineFace), true);
        fillId(0, mine, mineFace, t(params.watch ? 'team.home' : 'team.you'));
        fillNames(0, mine);                           // 자리는 pick 뒤의 lay 가 놓는다
      } else {
        ids[1].name.textContent = t(params.watch ? 'team.next.awayWatch' : 'team.next.away');
        ids[1].tag.textContent = t(params.title ? 'team.next.cup' : 'team.next.later');
      }
      const strip = kit.strip(list.map((x, i) => ({
        label: nameParts(x.name)[0], key: x.value, mine: i === taken,
        paint: (c) => {
          if (x.kind === 'nation') crest(ui.ctx, c, x.value);
          else if (x.kind === 'dream') dreamMark(crest(ui.ctx, c, null), faceOf({ colors: x.colors }));
          else el('b', 'k2-cut k2-team-q', c, '?');
        },
      })), at, pick);
      const mark = side === 1 && table[params.taken] && wins(params.taken) ? table[params.taken] : null;
      list.forEach((x, i) => {
        const tile = strip.items[i].el, id = idOf(x);
        if (side === 0) { tile.classList.toggle('k2-team-full', full(id)); return; }
        if (!mark || !id) return;
        const dots = el('span', 'k2-team-dots');
        for (let k = 0; k < LEVELS; k++) el('i', id in mark && k <= mark[id] ? 'k2-f' : null, dots);
        tile.insertBefore(dots, tile.querySelector('.k2-tile-name'));
      });
      kit.act(t('pick.select'), { press: () => list[at].value });
      draw = { clash, strip };
      const lay = () => { clash.lay(); layNames(0); layNames(1); layId(0); layId(1); layTiles(); };
      kit.onLay(lay);
      if (document.fonts && document.fonts.status !== 'loaded') document.fonts.ready.then(() => { if (kit.live) lay(); });
    },
  });
}
