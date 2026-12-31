// src/ui/screens/dream.js — 드림팀 편성 (GDD 16.1 팀 편성). 담당 ui.
//# allFunctionsCalledOnLoad
// 처음 열 때 flow.js 가 import() 로 받는다. 규칙 · 저장(herokick.dream.0-2)은 dreamteam.js, 이 파일은 화면과 흐름:
//   runDream(ui)        : 편성 화면 → "이 팀으로 경기"(저장 뒤 상대 고르기부터) → Intent | null. 저장 · 지우기 · 칸 바꾸기는 화면 안에서 끝난다.
//   default(ui, params) : 한 화면. params.mode = 'edit' (기본) | 'pick'(영웅의 벽에 글쇠가 선다). uilab 은 1번 칸의 새 편성으로 띄운다.
// 위: 다섯 칸(GK DF MF FW FW)의 영웅. 고른 칸 아래에 흰 줄. 오른쪽 위: 저장 칸 · 팀 이름(골라 쓰기와 직접 입력) · 유니폼 · 주장(궁극기).
// 아래: 마흔 영웅의 벽. 한 번 누르면 능력치와 필살기를 보고, 한 번 더 누르면(정하기) 고른 칸에 선다. 이미 편성에 있으면 두 칸을 맞바꾼다.
// 골키퍼는 GK 칸에만, 나머지는 필드 칸에만 선다: 벽에서 고른 영웅이 고른 칸에 설 수 없으면 흰 줄이 설 수 있는 칸으로 옮겨 간다.

import '../text_modes.js';
import { t, clean } from '../text.js';
import * as D from '../dreamteam.js';
import { el, anim, calmMode, nightPath, stillMode, px, TAN } from '../stagekit.js';
import { fetchBits } from '../menupics.js';
import { rareFont } from '../rarefont.js';
import { pickMatch } from '../flow.js';
import { breathe } from '../../core/slice.js';

const STATS = ['speed', 'power', 'shot', 'pass', 'defense', 'tech'];
const KINDS = ['ultimate', 'shot', 'save', 'dribble', 'defense'];      // 앞의 둘만 보인다: 궁극기, 그다음은 슛(골키퍼는 세이브)
const SLOT_LABEL = ['GK', 'DF', 'MF', 'FW', 'FW'];
const NAME_PRESETS = 8;
const GOLD = '#ffc93c';

const face = (id) => `portraits/${id}.webp`;
const FACES = 'ui/menu/faces.webp', FACE_PX = 192;      // 벽과 목록의 작은 얼굴: 마흔 초상을 이름 차례로 8칸씩 모은 한 장 (tools/pipeline/img_slim.py faces)
let cutting = null, bits = null, spare = 0;
/** 모은 그림을 푼 것. 오릴 것이 한동안 없으면 내려놓는다 (한 장이 6 MB 다) */
const faces = (ctx) => {
  clearTimeout(spare);
  spare = setTimeout(() => { const b = bits; bits = null; if (b) b.then((m) => { if (m && m.close) m.close(); }, () => {}); }, 20000);
  return (bits ||= fetchBits(ctx, FACES));
};
/** 작은 얼굴 하나. 모은 그림이 없으면 초상 파일로. wait = 그림이 와야 화면이 들어온다 (빈 칸이 먼저 보이지 않게) */
function small(kit, data, parent, id, wait = false) {
  const { assets } = kit.ctx, at = data.listHeroes().map((h) => h.id).sort().indexOf(id);
  if (at < 0 || !assets || !assets.has || assets.has(FACES) !== true) return kit.pic(parent, face(id), '', false);
  const c = el('canvas', null, parent), draw = (img) => {
    if (!img || !(img.naturalWidth || img.width)) return;      // 못 받았거나 이미 내려놓았다
    c.width = c.height = FACE_PX;
    c.getContext('2d').drawImage(img, (at % 8) * FACE_PX, Math.floor(at / 8) * FACE_PX, FACE_PX, FACE_PX, 0, 0, FACE_PX, FACE_PX);
  };
  const got = cutting = Promise.all([faces(kit.ctx), cutting]).then(async ([img]) => { await breathe(); draw(img); });      // 마흔 장을 한 그림에 오리지 않는다
  if (wait) kit.waitFor(got);
  return c;
}
const short = (name) => clean(name).replace(/\s*\(.+\)$/, '');
function heroOf(data, id) { try { return data.getHero(id); } catch { return null; } }

/** 첫째 막는 이유의 글자 (없으면 '') */
export function firstError(dream) {
  const v = D.validateDream(dream);
  if (v.ok) return '';
  const e = v.errors[0];
  return t(D.dreamErrorKey(e), { slot: SLOT_LABEL[e.slot] || '' });
}

/** 저장 칸 하나를 편 상태. base = 저장한 모습(없으면 새 팀): 이것과 다르면 저장하지 않은 편성이 있다 */
function openSlot(ctx, slot) {
  const dream = D.loadDream(ctx.save, slot) || D.newDream(slot);
  return { slot, dream, base: JSON.stringify(dream), msg: '' };
}
const dirty = (st) => JSON.stringify(st.dream) !== st.base;

/** 주장이 주는 것 → { name: 궁극기 이름 | '', id } */
function perkOf(data, dream) {
  const perk = D.captainPerk(dream);
  if (!perk.ultimate) return '';
  try { return clean(data.getSpecial(perk.ultimate).name); } catch { return ''; }
}

// ── 떠 있는 창: 저장 칸 · 이름 · 유니폼 · 주장 ───────────────────────────────────

/** 고르지 않고 닫는 길: Esc · B, 오른쪽 위의 닫기, 창 밖을 누름 → null */
function sheet(ui, under, name, title, build) {
  return ui.screen({
    k2: 'dialog', name: 'dream_' + name, cls: 'k2-dream k2-dream-sheet k2-dream-sheet-' + name, overlay: true, under: under.c, modal: true, back: null, onBack: () => null, tint: GOLD,
    build(s, kit) {
      el('div', 'k2-veil', s).addEventListener('click', () => { if (kit.alive()) kit.goBack(); });
      const box = el('div', 'k2-dlg', s);
      el('b', 'k2-cut', box, title);
      const x = el('button', 'k2-dream-x', box);
      x.type = 'button';
      x.setAttribute('aria-label', t('common.back'));
      x.addEventListener('click', () => { if (kit.alive()) kit.goBack(); });
      build(box, kit);
      if (!stillMode()) anim(box, [{ opacity: 0, scale: 0.94 }, { opacity: 1, scale: 1 }], { duration: 120 });
    },
  });
}

function slotSheet(ui, under, st) {
  const { ctx } = ui, dreams = D.listDreams(ctx.save);
  return sheet(ui, under, 'slot', t('dream.slotLabel'), (box, kit) => {
    const list = kit.list('k2-dream-rows', { parent: box, go: true });
    dreams.forEach((d, i) => {
      const it = kit.row(list, { label: t('dream.slot', { n: i + 1 }), key: 'save' + i, value: i });
      el('span', 'k2-dream-rowname', it.el, d ? d.name : t('dream.slotEmpty'));
      if (d) rareFont(ctx, d.name);
      const five = el('span', 'k2-dream-five', it.el);
      if (d) for (const id of d.lineup) small(kit, ctx.data, el('i', null, five), id);
    });
    list.choose(st.slot, true);
  });
}

function nameSheet(ui, under, st) {
  const names = [t('dream.defaultName', { n: st.slot + 1 })];
  for (let i = 0; i < NAME_PRESETS; i++) names.push(t('dream.namePreset.' + i));
  return sheet(ui, under, 'name', t('dream.name'), (box, kit) => {
    const line = el('div', 'k2-dream-type', box), input = el('input', 'k2-cut', line);
    input.type = 'text';
    input.maxLength = D.NAME_MAX;
    input.value = st.dream.name;
    input.spellcheck = false;
    input.autocomplete = 'off';
    input.enterKeyHint = 'done';
    input.setAttribute('aria-label', t('dream.nameEdit'));
    const n = el('span', 'k2-num', line);
    const count = () => { n.textContent = `${[...input.value].length} / ${D.NAME_MAX}`; rareFont(ui.ctx, input.value); };
    count();
    input.addEventListener('input', count);
    // 글자를 치는 동안의 글쇠는 화면이 받지 않는다. 엔터 = 이 이름으로, Esc = 치기를 그만둔다
    const commit = () => {
      const name = D.sanitizeName(input.value);
      if (name) { kit.sfx('ui_ok'); kit.close({ name }); } else kit.refuse(line);
    };
    input.addEventListener('keydown', (ev) => {
      ev.stopPropagation();
      if (ev.isComposing || ev.keyCode === 229) return;      // 한글을 맞추는 중의 엔터는 글자를 마칠 뿐이다
      if (ev.key === 'Enter') { ev.preventDefault(); commit(); } else if (ev.key === 'Escape') { ev.preventDefault(); input.blur(); }
    });
    const typed = kit.item(line, { key: 'type', press: () => { input.focus(); input.select(); return undefined; } });
    input.addEventListener('focus', () => kit.focusOn(typed, true));
    const use = kit.item(el('button', 'k2-cell k2-dream-use', line, t('dream.nameUse')), { key: 'use', press: () => { commit(); return undefined; } });
    use.el.addEventListener('pointerdown', (ev) => ev.preventDefault());      // 누르는 동안 글자판이 내려가 단추가 달아나지 않게
    const grid = el('div', 'k2-dream-names', box), g = kit.group(grid, { axis: 'free', hover: true });
    names.forEach((x, i) => kit.item(el('button', 'k2-cell', grid, x), { group: g, key: 'name' + i, value: { name: x } }));
    const at = names.indexOf(st.dream.name);
    if (at >= 0) g.items[at].el.classList.add('k2-on');
    kit.focusOn(g.items[Math.max(0, at)], true);
  });
}

function kitSheet(ui, under, st) {
  const at = D.DREAM_KITS.findIndex((k) => k.primary === st.dream.colors.primary && k.secondary === st.dream.colors.secondary);
  return sheet(ui, under, 'kit', t('dream.kit'), (box, kit) => {
    const grid = el('div', 'k2-dream-kits', box), g = kit.group(grid, { axis: 'free', follow: true, hover: true });
    D.DREAM_KITS.forEach((k, i) => {
      const b = el('button', 'k2-dream-kit', grid);
      kit.shirt(b, { kit: { colors: [k.primary, k.secondary], pattern: 3 }, name: '', no: 10, w: 92 });
      el('span', null, b, t('dream.kit.' + i));
      kit.item(b, { group: g, key: 'kit' + i, value: i });
    });
    kit.focusOn(g.items[Math.max(0, at)], true);
  });
}

function captainSheet(ui, under, st) {
  const { data } = ui.ctx;
  return sheet(ui, under, 'captain', t('dream.captain'), (box, kit) => {
    el('p', null, box, t('dream.captainHelp'));
    const list = kit.list('k2-dream-rows', { parent: box, go: true });
    st.dream.lineup.forEach((id, i) => {
      const h = heroOf(data, id);
      if (!h) return;
      const it = kit.row(list, { label: clean(h.name), key: 'cap' + i, value: id });
      const f = el('i', 'k2-dream-rowface', null);
      small(kit, data, f, id);
      it.el.insertBefore(f, it.el.firstChild);
      const ult = perkOf(data, { ...st.dream, captain: id });
      el('span', 'k2-dream-rowult' + (ult ? ' k2-dream-has' : ''), it.el, ult || t('dream.perkShort'));
    });
    list.choose(Math.max(0, list.items.findIndex((x) => x.value === st.dream.captain)), true);
  });
}

// ── 편성 화면 ────────────────────────────────────────────────────────────────

/** st = { slot, dream, base, msg, focus, index } 를 그 자리에서 고친다 → { act: 'back' | 'play' } */
function editScreen(ui, st) {
  const ctx = ui.ctx, data = ctx.data;
  const heroes = [];
  for (const team of data.listTeams()) for (const id of team.lineup) heroes.push(heroOf(data, id));
  for (const h of data.listHeroes()) if (!heroes.includes(h)) heroes.push(h);
  let k = null;      // Kit
  const refs = {};
  const capSlot = () => { const i = st.dream.lineup.indexOf(st.dream.captain); return i > 0 ? i : 3; };
  let want = st.index ?? capSlot();      // 사람이 고른 칸
  let field = want > 0 ? want : 3;       // 마지막으로 고른 필드 칸
  let at = null;                         // 벽에서 보고 있는 영웅
  const slotFor = (h) => (h.role === 'GK' ? 0 : want > 0 ? want : field);

  // ── 그리기 ──
  const say = (msg, bad = false) => { st.msg = msg; st.bad = bad; state(); };
  const state = () => {
    const err = firstError(st.dream), saved = !!D.loadDream(ctx.save, st.slot);
    refs.state.textContent = err || st.msg || t(saved && !dirty(st) ? 'dream.ready' : 'dream.unsaved');
    refs.state.className = 'k2-dream-state' + (err || st.bad ? ' k2-dream-bad' : st.msg || (saved && !dirty(st)) ? ' k2-dream-good' : '');
    const del = refs.del;
    del.disabled = !saved;
    del.el.classList.toggle('k2-off', !saved);
  };
  const head = () => {
    refs.title.textContent = st.dream.name;
    rareFont(ctx, st.dream.name);
    refs.slot.textContent = t('dream.slot', { n: st.slot + 1 });
    const i = D.DREAM_KITS.findIndex((x) => x.primary === st.dream.colors.primary && x.secondary === st.dream.colors.secondary);
    refs.dye.children[0].style.background = st.dream.colors.primary;
    refs.dye.children[1].style.background = st.dream.colors.secondary;
    refs.kit.textContent = i < 0 ? '' : t('dream.kit.' + i);
    refs.ult.textContent = perkOf(data, st.dream) || t('dream.perkShort');
  };
  /** 다섯 칸. hit = 방금 바뀐 칸들: 그 칸만 번쩍이며 영웅이 들어온다 */
  const cuts = (hit = []) => {
    st.dream.lineup.forEach((id, i) => {
      const c = refs.cuts[i], h = heroOf(data, id);
      c.img.hidden = !h;
      c.paint.style.backgroundImage = '';
      if (h) {
        k.setPic(c.img, face(id), !k.alive());
        const p = nightPath(h.team), url = ctx.assets && ctx.assets.has(p) !== false ? ctx.assets.url(p) : '';
        if (url) c.paint.style.backgroundImage = `url("${url}")`;
      }
      c.role.textContent = SLOT_LABEL[i] + (id && id === st.dream.captain ? ' ' + t('dream.captain') : '');
      c.name.textContent = h ? clean(h.name) : t('dream.empty');
      if (!hit.includes(i) || !k.alive()) return;
      if (!calmMode(ctx)) anim(c.flash, [{ opacity: 1 }, { opacity: 0 }], { duration: 170, easing: 'ease-out' });
      anim(c.img, [{ translate: px(120 * k.U), opacity: 0 }, { translate: '0px', opacity: 1 }], { duration: 210 });
      anim(c.text, [{ translate: px(40 * k.U), opacity: 0 }, { translate: '0px', opacity: 1 }], { duration: 170, delay: 40 });
    });
  };
  const wall = () => {
    const s = at ? slotFor(at) : want;
    refs.slots.items.forEach((x, i) => x.el.classList.toggle('k2-dream-to', i === s));
    refs.cuts.forEach((c, i) => c.text.classList.toggle('k2-dream-to', i === s));
    for (const x of refs.wall.items) {
      const h = x.hero, in_ = st.dream.lineup.indexOf(h.id), on = x === k.at;
      x.el.classList.toggle('k2-dream-in', in_ >= 0);
      x.el.classList.toggle('k2-dream-no', (h.role === 'GK') !== (want === 0));
      x.tag.textContent = on ? (in_ === s ? SLOT_LABEL[in_] : t(in_ >= 0 ? 'dream.swap' : 'dream.put')) : in_ >= 0 ? SLOT_LABEL[in_] : h.role;
    }
  };
  /** 왼쪽 아래: 보고 있는 영웅의 이름 · 나라와 역할 · 능력치 여섯, 그 위 한 줄에 으뜸 필살기 둘 */
  const look = (h) => {
    if (!h) return;
    const box = refs.info, sp = refs.moves;
    box.textContent = ''; sp.textContent = '';
    const who = el('div', 'k2-dream-who', box);
    el('b', 'k2-cut', who, clean(h.name));
    let from = '';
    try { from = short(data.getTeam(h.team).name); } catch { from = ''; }
    el('span', null, who, `${from} ${h.role}${h.title ? ', ' + clean(h.title) : ''}`);
    for (const s of STATS) { const d = el('div', 'k2-dream-stat', box); el('span', null, d, t('hero.stat.' + s)); el('b', 'k2-num', d, String(Math.max(0, Math.min(10, Number(h.stats && h.stats[s]) || 0)))); }
    let specials = {};
    try { specials = data.heroSpecials(h.id) || {}; } catch { specials = {}; }
    for (const kind of KINDS.filter((v) => specials[v]).slice(0, 2)) {
      const x = specials[kind];
      const d = el('div', kind === 'ultimate' ? 'k2-dream-ult' : null, sp);
      el('span', null, d, t('practice.kind.' + kind));
      if (x.element) { const i = el('i', null, d); try { i.title = clean(data.elementInfo(x.element).name); } catch { /* 그림만 */ } k.pic(i, `ui/icon_${x.element}.webp`, '', false); }
      el('b', null, d, clean(x.name));
    }
  };
  const all = (hit) => { head(); cuts(hit); wall(); state(); };

  // ── 하는 일 ──
  const change = (dream, hit) => { st.dream = dream; st.msg = ''; st.bad = false; all(hit); };
  /** 벽의 영웅을 칸에 세운다. 그 영웅이 다른 칸에 있으면 두 칸을 맞바꾼다 */
  const put = (h) => {
    const s = slotFor(h), was = st.dream.lineup.indexOf(h.id);
    if (was === s) { k.sfx('ui_move'); return undefined; }
    const c = D.canPlace(st.dream, s, h.id);
    if (!c.ok) { say(t('dream.err.' + c.code, { slot: SLOT_LABEL[s] }), true); return false; }
    let next = D.setSlot(st.dream, s, h.id);
    if (!next.captain) next = D.setCaptain(next, h.id);
    want = s;
    if (s > 0) field = s;
    change(next, was >= 0 ? [s, was] : [s]);
    k.sfx('ui_ok');
    return undefined;
  };
  const save = () => {
    const res = D.saveDream(ctx.save, st.slot, st.dream);
    if (!res.ok) { say(''); return false; }
    st.dream = res.dream;
    st.base = JSON.stringify(st.dream);
    all();
    say(t(res.persisted ? 'dream.saved' : 'dream.savedTemp', { n: st.slot + 1 }));
    return true;
  };
  const leaveOk = () => k.ask({ title: t('dream.leaveAsk'), body: t('dream.leaveBody'), yes: t('dream.leaveYes'), no: t('dream.leaveNo') });
  const swapTo = (next) => { Object.assign(st, next); want = capSlot(); field = want; const h = heroOf(data, st.dream.lineup[want]); show(h); all([0, 1, 2, 3, 4]); };
  /** 벽의 표시를 이 영웅으로 (글쇠의 자리는 그대로) */
  const show = (h) => { const i = refs.wall.items.findIndex((x) => x.hero === h); if (i < 0) return; at = h; if (refs.wall.at === i) look(h); else refs.wall.mark(i, true); };
  const tools = {
    slot: async () => {
      const i = await slotSheet(ui, k, st);
      if (i === null || i === undefined || i === st.slot || !k.alive()) return;
      if (dirty(st) && !(await leaveOk())) return;
      if (k.alive()) swapTo(openSlot(ctx, i));
    },
    name: async () => { const v = await nameSheet(ui, k, st); if (v && k.alive()) { change(D.setLook(st.dream, { name: v.name })); anim(refs.title, [{ scale: 1.25 }, { scale: 1 }], { duration: 160 }); } },
    kit: async () => { const i = await kitSheet(ui, k, st); if (Number.isInteger(i) && k.alive()) change(D.setLook(st.dream, { colors: D.DREAM_KITS[i] })); },
    captain: async () => { const id = await captainSheet(ui, k, st); if (id && k.alive()) change(D.setCaptain(st.dream, id), id === st.dream.captain ? [] : [st.dream.lineup.indexOf(id)]); },
  };
  const remove = async () => {
    const yes = await k.ask({ title: t('dream.deleteAsk', { n: st.slot + 1 }), body: t('dream.deleteBody'), yes: t('dream.delete'), no: t('common.back') });
    if (!yes || !k.alive()) return;
    const n = st.slot;
    D.deleteDream(ctx.save, n);
    swapTo(openSlot(ctx, n));
    say(t('dream.deleted', { n: n + 1 }));
    if (k.at === refs.del) k.focusKey('slot');      // 꺼진 단추에 글쇠를 두지 않는다
  };
  const leave = async () => { if (await leaveOk()) k.close({ act: 'back' }, 'back'); };

  return ui.screen({
    k2: 'picture', name: 'dream', cls: 'k2-dream', tint: GOLD, back: { act: 'back' },
    onBack: () => { if (!dirty(st)) return { act: 'back' }; leave(); return undefined; },
    focusKey: st.focus || 'slot' + want,
    build(s, kit) {
      k = kit;
      // 다섯 칸
      const stage = el('div', 'k2-dream-stage', s);
      refs.slots = kit.group(stage, {
        axis: 'x', follow: true, wrap: true, sfx: 'ui_move',
        onPick: (i, it, quiet) => { if (!refs.ready) return; want = i; if (i > 0) field = i; const h = heroOf(data, st.dream.lineup[i]); at = null; if (h) show(h); wall(); if (!quiet) anim(refs.cuts[i].img, [{ scale: 1.05 }, { scale: 1 }], { duration: 170 }); },
      });
      refs.cuts = SLOT_LABEL.map((_, i) => {
        const b = el('button', 'k2-bl k2-dream-cut', stage), n = el('div', 'k2-in', b), paint = el('div', 'k2-paint', n), img = el('img', null, n), flash = el('div', 'k2-flash', b);
        img.alt = ''; img.draggable = false;
        kit.enter(b, 'pic', i);
        kit.item(b, { group: refs.slots, key: 'slot' + i, press: (byKey) => { if (byKey) kit.focusOn(refs.wall.items[refs.wall.at]); return undefined; } });
        return { el: b, paint, img, flash };
      });
      for (const c of refs.cuts) { c.text = el('div', 'k2-dream-name', stage); c.role = el('span', null, c.text); c.name = el('b', 'k2-cut', c.text); }
      // 위 띠: 팀 이름 · 저장 칸 · 이름 · 유니폼 · 주장
      const bar = kit.bar(st.dream.name);
      refs.title = bar.title2;
      const end = bar.end(), tg = kit.group(end, { axis: 'x' });
      const tool = (key, label) => { const b = el('button', 'k2-dream-tool k2-item', end); el('span', null, b, label); const v = el('b', null, b); el('i', 'k2-chev k2-chev-r', b); kit.item(b, { group: tg, key, sfx: 'ui_ok', press: () => { tools[key](); return undefined; } }); return v; };
      refs.slot = tool('slot', t('dream.slotLabel'));
      tool('name', t('dream.name')).textContent = t('dream.change');
      const dye = tool('kit', t('dream.kit'));
      refs.dye = el('i', 'k2-dream-dye', dye);
      el('i', null, refs.dye); el('i', null, refs.dye);
      refs.kit = el('span', null, dye);
      refs.ult = tool('captain', t('dream.captainUlt'));
      // 마흔 영웅의 벽
      const w = el('div', 'k2-dream-wall', s);
      kit.enter(w, 'fade');
      refs.wall = kit.group(w, { axis: 'free', follow: true, hover: true, onPick: (i, it) => { at = it.hero; look(at); if (refs.ready) wall(); } });
      for (const h of heroes) {
        const b = el('button', 'k2-dream-face', w);
        small(kit, data, b, h.id, true);
        const tag = el('span', null, b, h.role);
        b.setAttribute('aria-label', clean(h.name));
        const it = kit.item(b, {
          group: refs.wall, key: h.id,
          onFocus: () => { it.chosen = performance.now(); at = h; if (refs.ready) wall(); },
          press: (byKey) => (byKey || it.chosen < it.down ? put(h) : undefined),      // 손가락은 먼저 보고, 한 번 더 누르면 세운다
        });
        it.hero = h; it.tag = tag;
      }
      // 아래: 필살기 한 줄과 편성의 상태, 영웅의 능력치, 단추들
      refs.moves = el('div', 'k2-dream-moves', s);
      refs.state = el('div', 'k2-dream-state', s);
      refs.info = el('div', 'k2-dream-info', s);
      const foot = kit.subs([
        { label: t('dream.play'), key: 'play', press: () => (save() ? { act: 'play' } : false), sfx: 'ui_start' },
        { label: t('dream.delete'), key: 'delete', press: () => { remove(); return undefined; } },
      ]);
      refs.del = foot.items[1];
      kit.act(t('dream.save'), { sfx: 'ui_ok', press: () => { if (!save()) return false; if (!stillMode()) anim(refs.title, [{ scale: 1.25 }, { scale: 1 }], { duration: 160 }); return undefined; } });
      kit.main.key = 'save';
      const lay = () => {
        const sh = stage.offsetHeight, W = (kit.W + TAN * sh) / 5, U = kit.U;
        refs.cuts.forEach((c, i) => {
          const x = i * W - TAN * sh, g = Math.max(sh * 1.24, W + TAN * sh + 6), gy = 0.4 * sh;
          c.el.style.setProperty('--x', px(x));
          c.el.style.width = px(W + 1);
          Object.assign(c.img.style, { width: px(g), height: px(g), top: px(gy - 0.33 * g), left: px(TAN * (sh - gy) + W / 2 - 0.5 * g) });
          const l = Math.max(x + TAN * 40 * U + 22 * U, 22 * U);
          c.text.style.left = px(l);
          c.text.style.maxWidth = px((i + 1) * W - TAN * sh + TAN * 26 * U - l - 4 * U);
        });
      };
      kit.onLay(lay);
      refs.ready = true;
      const first = heroOf(data, st.dream.lineup[want]);
      refs.slots.mark(want, true);
      show(first || heroes[0]);
      all();
      if (st.mode === 'pick') { const i = refs.wall.items.findIndex((x) => x.hero.id === st.dream.lineup[want]); kit.focusOn(refs.wall.items[Math.max(0, i)], true); }
    },
    shown: () => wall(),
  });
}

// ── 화면 · 흐름 ──────────────────────────────────────────────────────────────

/** 한 화면. params = { mode: 'edit'|'pick', slot, dream, index, msg, focus } (없으면 1번 칸의 새 편성) */
export default function dream(ui, params = {}) {
  const slot = params.slot ?? 0, d = params.dream || D.newDream(slot);
  return editScreen(ui, { slot, dream: d, base: JSON.stringify(d), msg: params.msg || '', focus: params.focus, index: params.index, mode: params.mode });
}

/** 메뉴의 "드림팀" → Intent | null */
export async function runDream(ui) {
  const ctx = ui.ctx;
  const st = openSlot(ctx, Math.max(0, D.listDreams(ctx.save).findIndex(Boolean)));
  for (;;) {
    const a = await editScreen(ui, st);
    if (!a || a.act !== 'play') return null;
    const intent = await pickMatch(ui, false, 1, { home: 'dream' + st.slot });
    if (intent) return intent;
    st.focus = 'play';
  }
}
