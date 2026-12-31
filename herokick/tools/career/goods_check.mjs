#!/usr/bin/env node
// tools/career/goods_check.mjs — 상점과 놀이 고리의 바탕을 검사한다 (docs/SHOP_SPEC.md 2–7장 · 8장 · 10.2 의 C). 담당 career.
//   node tools/career/goods_check.mjs            모두 본다. 하나라도 어긋나면 FAIL 과 종료값 1
//   node tools/career/goods_check.mjs --words    글자를 모두 적는다 (사람이 소리 내어 읽을 것)
//
// 보는 것: 물건 44 · 기술 12 · 세트 13 의 수와 값, 서로 가리키는 id, 명세의 표와 자료가 같은가, 글자, 내보내는 것(SHIP)과 껍데기(SHELL),
//          새 사건과 힌트의 모양, 선수 정의의 새 칸, 꾸밈이 경기를 바꾸지 않는가, 타이틀이 새 파일을 받지 않는가

import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { registerHooks } from 'node:module';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const use = (f) => import(pathToFileURL(path.join(ROOT, f)).href);
registerHooks({ resolve: (name, ctx, next) => (/^three($|\/addons\/)/.test(name) ? { url: pathToFileURL(path.join(ROOT, 'vendor/three', name === 'three' ? 'three.module.js' : name.slice(6))).href, shortCircuit: true } : next(name, ctx)) });     // gfx/chars/gear.js 는 three 를 들인다 (index.html 의 importmap 이 하는 일)
const read = (f) => fs.readFileSync(path.join(ROOT, f), 'utf8');

const D = await use('src/data/index.js');
await D.loadData();
const G = await use('src/data/career/gear.js'), L = await use('src/data/career/loop.js'), A = await use('src/data/abilities.js');
const E = await use('src/data/enums.js'), PD = await use('src/data/playerdef.js'), W = await use('src/data/career/wordplay.js');
const { STYLES } = await use('src/data/career/styles.js'), { SPECIALS } = await use('src/data/career/specials.js'), { KEYS } = await use('src/career/counter.js');
const { TEXT } = await use('src/ui/text.js'), { TEXT_CAREER, TEXT_LOOK } = await use('src/data/career/text_career.js');
const { TEXT_SCREENS } = await use('src/data/career/text_screens.js'), { TEXT_MISSIONS } = await use('src/data/career/text_missions.js'), { TEXT_CUP } = await use('src/data/career/text_cup.js');
const { capTable } = await use('src/ui/screens/help_body.js'), { charOk } = await use('src/career/names.js');
const SHAPES = [...read('src/gfx/fx/particles.js').match(/SHAPE = Object\.freeze\(\{([^}]*)\}/)[1].matchAll(/(\w+):/g)].map((m) => m[1]);     // three 를 들이는 파일이라 글로 읽는다
const { checkEvent, checkMatch } = await use('tools/schema.mjs'), sim = await use('src/sim/index.js'), { emitAbility } = await use('src/sim/events.js');
const { SLOW_TAG } = await use('src/sim/time.js'), { worldHash } = await use('src/sim/debug.js');

const NEW = { ...G.TEXT_GEAR, ...L.TEXT_LOOP, ...A.TEXT_ABIL };
if (process.argv.includes('--words')) {
  for (const b of G.BRANDS) console.log([b.id, b.name, b.joke, b.slogan].join(' | '));
  for (const x of G.GEAR) console.log([x.id, x.name, x.desc].join(' | '));
  for (const a of A.ABILITIES) console.log([a.id, a.name, a.tag, a.word].join(' | '));
  for (const [k, v] of Object.entries(NEW)) console.log(`${k} | ${v}`);
  process.exit(0);
}

let bad = 0, seen = 0;
/** wrong 은 어긋난 것들의 목록 (비면 통과) */
const ok = (text, wrong, note = '') => {
  const list = wrong.filter((x) => x !== null && x !== false && x !== undefined), good = !list.length;
  seen += 1; if (!good) bad += 1;
  console.log((good ? 'PASS  ' : 'FAIL  ') + text + (good ? note && ` (${note})` : ': ' + list.slice(0, 10).join(', ') + (list.length > 10 ? ` … 모두 ${list.length}` : '')));
};
const is = (what, a, b) => (JSON.stringify(a) === JSON.stringify(b) ? null : `${what} ${JSON.stringify(a)} ≠ ${JSON.stringify(b)}`);
const sum = (list, f) => list.reduce((n, x) => n + f(x), 0);
const twice = (list) => [...new Set(list.filter((x, i) => list.indexOf(x) !== i))];
const { GEAR, BRANDS, SETS, GEAR_SLOTS, WEAR_KEYS, TATTOO_KEYS } = G, { ABILITIES } = A, { SHIP, LESSONS, SPONSORS, TITLES } = L;

// ── 1. 물건 · 기술 · 세트의 수와 값 ───────────────────────────────────────────

const sold = GEAR.filter((x) => x.price > 0), price = (list) => sum(list, (x) => x.price);
ok('꾸밈 44개, 파는 것 42개, 값의 합 22,020', [is('수', GEAR.length, 44), is('파는 것', sold.length, 42), is('합', price(GEAR), 22020), is('파는 상점에 없는 것', GEAR.filter((x) => !x.price).map((x) => x.id), ['hd_gat', 'bt_gold'])]);
const SLOT = { hd: [10, 2980], kt: [6, 5300], ar: [7, 3260], tt: [7, 2920], sk: [4, 400], bt: [10, 7160] };
ok('자리마다의 수와 값', GEAR_SLOTS.map((s) => is(s, [G.gearIn(s).length, price(G.gearIn(s))], SLOT[s])), GEAR_SLOTS.map((s) => `${s} ${SLOT[s].join('개 ')}`).join(', '));
const open = (me) => sold.filter((x) => !x.need || me[x.need[0]] >= x.need[1]);
ok('처음부터 살 수 있는 것 28개, 레벨 11 · 10경기 · 인기도 14 에서 38개', [is('처음', open({ lv: 0, pop: 0, m: 0 }).length, 28), is('레벨 11', open({ lv: 11, pop: 14, m: 10 }).length, 38)]);
ok('기술 12개, 값의 합 8,300', [is('수', ABILITIES.length, 12), is('합', price(ABILITIES), 8300), ...Object.entries({ drib: [4, 1620], shot: [4, 4340], play: [4, 2340] }).map(([c, v]) => is(c, [A.abilitiesOf(c).length, price(A.abilitiesOf(c))], v))], '드리블 1,620 슛 4,340 플레이 2,340');
ok('세트 13개, 상의 합 1,740', [is('수', SETS.length, 13), is('합', sum(SETS, (x) => x.coin), 1740), ...SETS.map((x) => is(x.id, x.coin, Math.min(150, Math.floor((x.price * 3) / 100) * 10)))]);

// ── 2. id 와 가리키는 것 ─────────────────────────────────────────────────────

const EVERY = [...LESSONS, ...L.SP_LESSONS];                    // 기술의 수업과 필살기의 수업 (GROW_SPEC 3.3)
const ids = [...GEAR, ...ABILITIES, ...SETS, ...EVERY, ...TITLES, ...STYLES, ...SPECIALS, ...(SPECIALS.includes(L.HUNT) ? [] : [L.HUNT]), ...BRANDS].map((x) => x.id);
ok('id 가 모두 하나뿐이다 (물건 · 기술 · 세트 · 수업 · 칭호 · 상표 · 스타일 · 스페셜)', twice(ids), `${ids.length}개`);
ok('버린 id 가 없다', ['kt_tiger', 'bt_tiger', 'tt_stripe'].filter((id) => ids.includes(id) || Object.keys(NEW).some((k) => k.includes(id))));
ok('이름이 모두 다르다', twice([...GEAR.map(G.gearName), ...ABILITIES.map((x) => x.name), ...BRANDS.map((x) => x.name), ...STYLES.map((x) => x.name)]));
ok('상표 일곱: 이름은 wordplay.js 하나뿐이고 모두 물건이 있다', [is('id', BRANDS.map((b) => b.id).sort(), 'abcdefg'.split('').map((c) => 'boot_' + c)), ...BRANDS.map((b) => is(b.id, b.name, W.wpThing(b.id).name)), ...BRANDS.filter((b) => !GEAR.some((x) => x.brand === b.id)).map((b) => '물건 없음 ' + b.id), ...BRANDS.filter((b) => ![b.bg, b.ink].every((c) => /^#[0-9A-F]{6}$/.test(c)) || !(b.logo.f || b.logo.s)).map((b) => '색이나 로고 ' + b.id)], BRANDS.map((b) => b.name).join(' '));
ok('물건: 자리 · 상표 · 조건 · 그림이 있는 것', GEAR.flatMap((x) => [
  GEAR_SLOTS.includes(x.slot) && x.id.startsWith(x.slot + '_') ? null : x.id + ' 자리',
  x.slot === 'tt' ? is(x.id + ' 상표', x.brand, '') : G.brandOf(x.brand) ? null : x.id + ' 상표',
  !x.need || (['lv', 'pop', 'm'].includes(x.need[0]) && x.need[1] > 0) ? null : x.id + ' 조건',
  !x.gift || x.gift.every(([k, n]) => ['champ', 'kd', 'sv', 'g', 'a', 'st', 'first', 'spon', 'S21'].includes(k) && n > 0) ? null : x.id + ' 선물',
  x.price > 0 ? is(x.id + ' 값은 20 단위', x.price % 20, 0) : x.gift ? null : x.id + ' 는 살 수도 받을 수도 없음',
  x.slot === 'tt' && !(G.TATTOOS[x.art] && x.at.length && x.at.every((k) => TATTOO_KEYS.includes(k))) ? x.id + ' 그림' : null,
  x.slot === 'bt' && !(G.BOOT_FX.of[x.id] && SHAPES.includes(G.BOOT_FX.of[x.id].shape)) ? x.id + ' 조각' : null,
  x.slot === 'kt' && !(x.shift > 0 && x.shift < G.KIT_LOOK.limit) ? x.id + ' 색이 움직이는 크기' : null,
  (x.parts.length > 0) === (x.tri > 0) ? null : x.id + ' 조각의 삼각형',
]));
ok('조각의 수: 물건마다 264 삼각형 이하', GEAR.filter((x) => x.tri > 264).map((x) => `${x.id} ${x.tri}`));
ok('처음 선물 · 상대가 쓰지 않는 것 · 상대의 상표가 표에 있다', [...G.FIRST_GIFT.pick, G.FIRST_GIFT.also, ...G.FOE_NEVER].filter((id) => !G.gearOf(id)).concat(TATTOO_KEYS.includes(G.FIRST_GIFT.at) ? [] : ['자리']).concat(G.FIRST_GIFT.pick.concat(G.FIRST_GIFT.also).filter((id) => !(G.gearOf(id).gift || []).some(([k]) => k === 'first'))).concat(G.FOE_GEAR.flatMap((f) => f.brands.filter((b) => !G.brandOf(b)).concat(f.ace.flat().filter((s) => !GEAR_SLOTS.includes(s))))));
ok('세트: 한 상표의 물건이고 살 수 있거나 받을 수 있다. 작은 세트는 셋, 전체는 넷', SETS.flatMap((s) => [is(s.id, s.items.length, s.kind === 's' ? 3 : 4), ...s.items.filter((id) => !G.gearOf(id) || G.gearOf(id).brand !== s.brand).map((id) => `${s.id} ${id}`)]));
ok('기술: 갈래 · 칸이 열리는 레벨 · 조건 · 색', ABILITIES.flatMap((a) => [A.AB_CATS.includes(a.cat) ? null : a.id + ' 갈래', ['lv', 'm'].includes(a.need[0]) ? null : a.id + ' 조건', a.need[0] !== 'lv' || a.need[1] >= A.AB_SLOT[a.cat] ? null : a.id + ' 은 칸보다 먼저 열림', /^#[0-9A-F]{6}$/.test(a.color) ? null : a.id + ' 색', (a.cat === 'drib') === !!a.tag ? null : a.id + ' 이름표', ...Object.entries(a).filter(([k, v]) => Array.isArray(v) && !['need', 'inv'].includes(k) && v.length !== 3).map(([k]) => `${a.id}.${k} 가 셋이 아님`)]));
ok('수업 ↔ 기술: 서로 가리키고, 세는 칸이 있고, 살 수만 있는 기술은 둘', [
  ...LESSONS.map((x) => (A.abilityOf(x.abil) && A.abilityOf(x.abil).lesson === x.id ? null : x.id)), ...ABILITIES.filter((a) => a.lesson && !LESSONS.some((x) => x.id === a.lesson && x.abil === a.id)).map((a) => a.id),
  is('수업 없는 기술', ABILITIES.filter((a) => !a.lesson).map((a) => a.id), ['ab_step', 'ab_long']),
  ...EVERY.flatMap((x) => [x.key, ...Object.values(x.keyOf || {})].filter((k) => ![...KEYS, ...L.NEW_KEYS].includes(k)).map((k) => `${x.id} ${k}`)),
  ...EVERY.flatMap((x) => Object.entries(x.n).filter(([r, n]) => !['FW', 'MF', 'DF'].includes(r) || !(n > 1)).map(([r]) => `${x.id} ${r}`)),
  ...Object.values(L.LESSON_RULE.best).flat().filter((id) => !LESSONS.some((x) => x.id === id)), ...[L.LESSON_RULE.hint.curl, L.LESSON_RULE.hint.far].filter(([t, a]) => !LESSONS.some((x) => x.id === t) || !A.abilityOf(a)).map(String),
  ...L.NEW_KEYS.filter((k) => KEYS.includes(k) && !('' + SHIP.lessons + SHIP.hunt).includes('true')).map((k) => `${k} 는 이미 있음`)]);
ok('후원: 상표와 그 상표의 팔 물건, 세는 칸, 글', SPONSORS.flatMap((s) => { const x = G.gearOf(s.gift); return [G.brandOf(s.id) && x && x.brand === s.id && x.slot === 'ar' && (x.gift || []).some(([k]) => k === 'spon') ? null : s.id, ...['FW', 'MF', 'DF', 'GK'].map((r) => { const p = s.pay[r]; return p === null || (p && KEYS.includes(p.key) && p.mul > 0 && p.mul < L.SPON_RULE.cap && NEW['career.spon.pay.' + p.txt] && NEW['career.spon.pre.' + p.txt]) ? null : `${s.id} ${r}`; })]; }).concat(L.SPON_RULE.half.filter((k) => !KEYS.includes(k))));
ok('포지션마다 고를 후원이 둘 이상', ['FW', 'MF', 'DF', 'GK'].filter((r) => SPONSORS.filter((s) => s.pay[r]).length < 2));
ok('필살기 수업 셋과 표: 포지션의 첫째 종류가 아닌 둘씩, 종류마다 배우는 셋과 파는 둘, 값, 이름', [
  ...['FW', 'MF', 'DF'].map((r) => is(r, L.SP_LESSONS.filter((x) => x.n[r]).map((x) => x.sp).sort(), ['shot', 'dribble', 'defense'].filter((k) => k !== L.FIRST_SP.of[r][0].split('_')[1]).sort())),
  ...Object.entries(L.SP_KINDS).flatMap(([k, x]) => [is(k, [x.learn.length, x.shop.length, new Set([...x.learn, ...x.shop]).size], k === 'save' ? [3, 0, 3] : [3, 2, 5]), ...[...x.learn, ...x.shop].filter((id) => { const p = PD.parseCommonId(id + '@fire'); return !p || p.kind !== k || !PD.commonSpecial(id + '@fire').name; }), ...Object.values(x.best).filter((id) => !x.learn.includes(id))]),
  is('팔지 않는 셋', ['c_shot_drop', 'c_shot_giant', 'c_shot_vanish'].filter((id) => Object.values(L.SP_KINDS).some((x) => [...x.learn, ...x.shop].includes(id))), []), is('값', L.SP_PRICE, 1800), is('칸', L.SP_OPEN, [A.AB_SLOT.sp, 15, 28]), is('힘', L.SP_POW23, [58, 62, 66]), is('셋일 때의 기력', L.SP_KI3, 0.9), is('숙련', L.SP_MASTER, [0, 5, 15, 30, 50])]);
const spBad = Object.entries(L.FIRST_SP.of).flatMap(([r, list]) => list.map((id) => { let x = null; try { x = PD.resolveSpecial(id + '@fire'); } catch { x = null; } return x && x.kind === id.split('_')[1] ? null : `${r} ${id}`; }));
ok('첫 필살기: 포지션마다 셋이고 playerdef.js 에 있다', [...spBad, ...Object.values(L.FIRST_SP.of).map((x) => is('수', x.length, 3)), is('힘', L.FIRST_SP.pow, [1, 3, 5].map((m) => 60 + 2 * m)), is('단계', L.FIRST_SP.at, A.AB_GROW.at)]);
ok('스타일의 선물 · 모자 사냥 · 상대의 기술', [STYLES.some((x) => x.id === L.STYLE_GIFT.style) && A.abilityOf(L.STYLE_GIFT.abil) ? null : 'STYLE_GIFT', G.gearOf(L.HUNT.prize.gear) && G.gearOf(L.HUNT.prize.gear).gift.some(([k]) => k === 'S21') ? null : 'HUNT 의 상', ...L.FOE_ABIL.filter((f) => f.max < Math.min(...ABILITIES.map((a) => a.price)) || !f.ace.flat().every((c) => A.AB_CATS.includes(c)) || !(f.level >= 1 && f.level <= 3)).map(() => 'FOE_ABIL')]);
ok('드리블 기술의 바닥이 보통 스핀과 같다 (산 기술이 보통 스핀보다 나쁜 자리가 없다)', [is('inv', A.AB_MOVE.plain.inv, [spin().iStart, spin().iEnd]), is('쿨다운', A.AB_MOVE.plain.cd, spin().cooldown), is('노출', A.AB_MOVE.plain.open, find(D.BALANCE, 'spinRecoveryTicks')), is('스태미나', A.AB_MOVE.plain.stamina, find(D.BALANCE, 'costSpin'))]);
function find(o, key) { if (!o || typeof o !== 'object') return undefined; if (key in o) return o[key]; for (const v of Object.values(o)) { const r = find(v, key); if (r !== undefined) return r; } return undefined; }
function spin() { const s = []; (function go(o) { if (!o || typeof o !== 'object') return; if (o.spin && o.spin.iStart !== undefined) s.push(o.spin); Object.values(o).forEach(go); }(D.BALANCE)); return s[0]; }
ok('슛의 빠르기와 골키퍼의 늦음이 상한 안이다', ABILITIES.filter((a) => a.cat === 'shot' && ((a.speed && Math.max(...a.speed) > A.AB_LIMIT.speed) || (a.read && Math.max(...a.read) > A.AB_LIMIT.read))).map((a) => a.id));

// ── 3. 명세의 표와 자료 ──────────────────────────────────────────────────────

const spec = read('docs/SHOP_SPEC.md').split('\n').filter((l) => l.startsWith('| `')).map((l) => l.trim().replace(/^\||\|$/g, '').split('|').map((s) => s.trim()));
const rows = (re) => spec.filter((c) => re.test(c[0]));
const cost = rows(/^`(hd|kt|ar|tt|sk|bt)_\w+`$/).map((c) => [c[0].slice(1, -1), c.find((v, i) => i > 1 && /^\d[\d,]*$/.test(v)), c]).filter(([, v]) => v);
ok('물건의 이름과 값이 명세의 표와 같다', [is('줄', new Set(cost.map(([id]) => id)).size >= 42, true), ...cost.map(([id, v, c]) => { const x = G.gearOf(id); return !x ? '없음 ' + id : is(id, x.price, Number(v.replace(/,/g, ''))) || (c.includes(x.name) ? null : `${id} 이름`); })], `${cost.length}줄`);
const tint = rows(/^`boot_\w`$/).filter((c) => c.filter((v) => /^`#[0-9A-F]{6}`$/.test(v)).length === 2);
ok('상표의 색과 구호가 명세의 표와 같다', [is('줄', tint.length, 7), ...tint.map((c) => { const b = G.brandOf(c[0].slice(1, -1)), col = c.filter((v) => /^`#/.test(v)).map((v) => v.slice(1, -1)); return is(b.id, [b.bg, b.ink], col) || ([b.name, b.joke, b.slogan].every((v) => c.includes(v)) ? null : b.id + ' 글'); })]);
const OLD = { ...TEXT, ...TEXT_CAREER, ...TEXT_LOOK, ...TEXT_SCREENS, ...TEXT_MISSIONS, ...TEXT_CUP };
const want = spec.filter((c) => /^`career\.(shop|gear|abil|sp|teach|spon|pay|title|near|special)\./.test(c[0])).flatMap((c) => [...c[0].matchAll(/`([^`]+)`/g)].map((m) => m[1]).filter((k) => k.startsWith('career.')));
ok('명세 7.8 의 열쇠가 모두 있다 (단추 이름이 든 글은 .h 와 .k 로 나뉜다)', want.filter((k) => !(k in NEW) && !(k in OLD) && !(`${k}.h` in NEW && `${k}.k` in NEW)), `${want.length}개`);

// ── 4. 글자 ──────────────────────────────────────────────────────────────────

const words = [...Object.entries(NEW), ...GEAR.flatMap((x) => [[x.id, x.name], [x.id, x.desc]]), ...BRANDS.flatMap((b) => [[b.id, b.name], [b.id, b.joke], [b.id, b.slogan]]), ...ABILITIES.flatMap((a) => [[a.id, a.name], [a.id, a.word]])];
ok('글에 줄표 · 가운뎃점 · 화살표 · 별표 · 말줄임표 · 이모지가 없다', words.filter(([, v]) => /[-–—―·•ㆍ…※★☆*~←-⇿]|\.\.|\p{Extended_Pictographic}/u.test(v)).map(([k, v]) => `${k} ${v}`), `${words.length}개`);
ok('글자는 게임 글꼴의 것이고 빈칸이 겹치지 않는다', words.filter(([, v]) => !v || v !== v.trim() || / {2}/.test(v) || ![...v.replace(/\{\w+\}/g, '')].every((ch) => charOk(ch) || /[0-9.,!?"':+/ ]/.test(ch))).map(([k, v]) => `${k} ${v}`));
ok('준비한다는 글이 없다', words.filter(([, v]) => /준비 ?중|곧 (나옵|열립)|다음 (판|버전)|업데이트/.test(v)).map(([k]) => k));
ok("'사기'처럼 다른 뜻으로 읽히는 단추가 없다", words.filter(([, v]) => /(^| )사기( |$)/.test(v)).map(([k]) => k));
const lone = [...GEAR.map((x) => [x.id, x.desc]), ...BRANDS.flatMap((b) => [[b.id, b.joke], [b.id, b.slogan]])];
ok('물건의 설명과 상표의 글은 끝맺은 존댓말이고 28자 이하', lone.filter(([, v]) => !/(니다|요)\.$/.test(v) || [...v].length > 28).map(([k, v]) => `${k} ${[...v].length}자`), `가장 긴 ${Math.max(...lone.map(([, v]) => [...v].length))}자`);
ok('이름의 길이: 물건 9, 기술 7, 이름표 3, 붓글씨 6자 이하', [...GEAR.filter((x) => [...x.name].length > 9), ...ABILITIES.filter((a) => [...a.name].length > 7 || [...a.tag].length > 3 || [...a.word].length > 6)].map((x) => x.id));
ok('글 열쇠가 있던 글과 겹치지 않는다', [...Object.keys(NEW).filter((k) => k in OLD), ...twice([G.TEXT_GEAR, L.TEXT_LOOP, A.TEXT_ABIL].flatMap(Object.keys))]);
const caps = Object.keys(capTable('classic', 'kb'));
ok('단추 이름이 든 글: .h 와 .k 가 짝이고, .h 에는 자리표가 없고, .k 의 자리표는 배치표에 있다', Object.keys(NEW).filter((k) => /\.[hk]$/.test(k)).flatMap((k) => [k.replace(/[hk]$/, k.endsWith('h') ? 'k' : 'h') in NEW ? null : k, ...[...NEW[k].matchAll(/\{(\w+)\}/g)].filter((m) => k.endsWith('.h') || !caps.includes(m[1])).map((m) => k + m[0])]));
ok('딸린 글: 기술의 쓰는 법, 수업의 다섯, 칭호, 세는 것의 이름, 이름표', [
  ...ABILITIES.flatMap((a) => [`career.abil.how.${a.id}.h`, ...(a.tag ? ['hint.ab.' + a.id] : [])]), ...EVERY.flatMap((x) => ['who', 't', 'story', 'g', 'win'].map((k) => `career.teach.${x.id}.${k}`)),
  ...TITLES.map((x) => 'career.title.' + x.id), ...EVERY.flatMap((x) => [x.key, ...Object.values(x.keyOf || {})]).map((k) => 'career.near.what.' + k), ...GEAR_SLOTS.map((s) => 'career.gear.slot.' + s), ...TATTOO_KEYS.map((s) => 'career.gear.at.' + s),
  ...['who', 't', 'story', 'win', 'g.me', 's.me', 'g.team', 's.team'].map((k) => 'career.special.S21.' + k)].filter((k) => !(k in NEW) && !(k in TEXT_CUP)));
ok('수업의 할 일에는 세는 수의 자리표가 하나 있다', EVERY.map((x) => `career.teach.${x.id}.g`).concat('career.teach.T08.g.DF', 'career.teach.T22.g.DF').filter((k) => (NEW[k].match(/\{n\}/g) || []).length !== 1));

// ── 5. 내보내는 것과 껍데기 ──────────────────────────────────────────────────

const walk = (dir) => fs.readdirSync(path.join(ROOT, dir), { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? walk(`${dir}/${e.name}`) : e.name.endsWith('.js') ? [`${dir}/${e.name}`] : []));
const src = new Map(walk('src').map((f) => [f, read(f)]));
const links = (f) => [...src.get(f).matchAll(/(?:^|\n)\s*(?:import|export)\s[^;'"]*?from\s*['"]([^'"]+)['"]|(?:^|\n)\s*import\s*['"]([^'"]+)['"]|\bimport\(\s*['"]([^'"]+)['"]\s*\)/g)].map((m) => ({ to: path.posix.join(path.posix.dirname(f), m[1] || m[2] || m[3]), lazy: !!m[3] }));
const SHELLS = ['src/career/ability.js', 'src/career/gear.js', 'src/career/loop.js', 'src/sim/ability.js', 'src/gfx/chars/gear.js', 'src/ui/screens/career_abil.js', 'src/ui/screens/career_gear.js'];
const TABLES = ['src/data/abilities.js', 'src/data/career/gear.js', 'src/data/career/loop.js'], shell = {};
for (const f of SHELLS) shell[f] = (await use(f)).SHELL === true;
const NEEDS = { 'src/career/gear.js': ['gear', 'hats', 'kits', 'sets'], 'src/gfx/chars/gear.js': ['gear', 'hats', 'kits'], 'src/ui/screens/career_gear.js': ['gear', 'hats', 'kits', 'sets', 'sponsor'], 'src/career/ability.js': ['abil', 'special'], 'src/sim/ability.js': ['abil'], 'src/ui/screens/career_abil.js': ['abil', 'special', 'lessons'], 'src/career/loop.js': ['lessons', 'sponsor', 'titles', 'nearest'] };
const on = (k) => (Array.isArray(SHIP[k]) ? SHIP[k].length > 0 : SHIP[k] === true), live = Object.keys(SHIP).filter(on);
ok('SHIP: 아는 이름만 있고, 켠 기술과 자리는 표에 있다', [is('이름', Object.keys(SHIP).sort(), ['leagues', 'abil', 'gear', 'hats', 'kits', 'lessons', 'special', 'sponsor', 'sets', 'hunt', 'titles', 'nearest', 'yard', 'names', 'body', 'sp3', 'third', 'gk'].sort()), ...SHIP.abil.filter((id) => !A.abilityOf(id)), ...SHIP.gear.filter((s) => !['bt', 'ar', 'tt', 'sk'].includes(s))], '켜진 것: ' + live.join(' '));
ok('껍데기뿐인 파일의 것은 켜지 않았다', SHELLS.filter((f) => shell[f]).flatMap((f) => NEEDS[f].filter(on).map((k) => `${k} (${f})`)));
ok('모자 사냥은 표에 들어간 뒤에만 켠다', SHIP.hunt === SPECIALS.some((x) => x.id === 'S21') ? [] : ['hunt']);
ok('껍데기는 아무 파일도 들이지 않는다 (화면에 흔적이 없다)', [...src.keys()].flatMap((f) => links(f).filter((x) => shell[x.to] && !SHELLS.includes(f)).map((x) => `${f} → ${x.to}`)));
const closure = (from) => { const got = new Set(), go = (f) => { if (got.has(f) || !src.has(f)) return; got.add(f); for (const x of links(f)) if (!x.lazy) go(x.to); }; go(from); return got; };
const title = closure('src/main.js'), match = closure('src/sim/match.js');
ok('타이틀이 곧바로 받는 파일에 새 파일이 없다', [...SHELLS, ...TABLES].filter((f) => title.has(f)), `타이틀의 정적 묶음 ${title.size}개`);
ok('모든 경기가 받는 파일에 상점의 표가 없다 (기술의 수만 있다)', TABLES.slice(1).filter((f) => match.has(f)).concat(match.has(TABLES[0]) ? [] : ['abilities.js 가 없음']), `경기의 정적 묶음 ${match.size}개`);
ok("새 파일의 둘째 줄은 '//# allFunctionsCalledOnLoad' 이고 정적 import 뿐이다", [...SHELLS, ...TABLES].filter((f) => src.get(f).split('\n')[1] !== '//# allFunctionsCalledOnLoad' || links(f).some((x) => x.lazy)));
ok('sim/ability.js 에 시계도 경기의 난수도 없다', src.get('src/sim/ability.js').split('\n').filter((l) => !l.trim().startsWith('//') && /Math\.random|Date|performance|rng\.(sim|cos)/.test(l)));
const frozen = (o) => Object.isFrozen(o) && Object.values(o).every((v) => !v || typeof v !== 'object' || frozen(v));
ok('표는 모두 얼어 있다', Object.entries({ ...G, ...L, ...A }).filter(([, v]) => v && typeof v === 'object' && !frozen(v)).map(([k]) => k));

// 껍데기의 함수: 무엇을 주어도 던지지 않고, 받은 저장을 바꾸지 않고, 약속한 처음 값을 준다 (10.3)
const saves = JSON.parse(read('tools/career/saves/t6.json')), state = saves.FW_season2, before = JSON.stringify(state);
const off = (s) => ({ ok: false, code: 'off', state: s }), five = [null, null, null, null, null];
const FIRST = {
  'src/career/ability.js': { abilList: () => [], slotOpen: () => false, buyAbil: off, wearAbil: off, abilDef: () => ({ abil: null, hand: null }), foeAbil: () => five, spChoices: () => [], pickSp: off, spDef: () => null, repairAbil: () => false },
  'src/career/gear.js': { goodsList: () => [], buyGear: off, wearGear: off, offGear: off, wantAny: off, sawAny: off, pickFirst: off, setsOf: () => [], gearDef: () => null, foeGear: () => five, owned: () => false, countOwn: () => [0, 44], wantAll: () => '', repairGear: () => false },
  'src/career/loop.js': { sponList: () => [], signSpon: off, sponPay: () => ({ coin: 0, parts: [] }), lessonList: () => [], setLesson: off, lessonNow: () => null, nearest: () => null, titleOf: () => null, repairTeach: () => false, repairSpon: () => false, repairCall: () => false },
  'src/sim/ability.js': { pickMove: () => null, startMove: () => undefined, tickMove: () => undefined, movePath: () => false, shotMods: () => null },
  'src/gfx/chars/gear.js': { loadGear: () => null, paintGear: () => false, fuseGear: () => null, capAt: () => null },
};
const late = [], names = [];
for (const [f, list] of Object.entries(FIRST)) {
  const mod = await use(f);
  for (const [k, first] of Object.entries(list)) {
    names.push(typeof mod[k] === 'function' ? null : `${f} ${k}`);
    if (!shell[f] || typeof mod[k] !== 'function') continue;
    for (const s of [state, undefined, null]) { let got; try { got = await mod[k](s); } catch (e) { got = 'throw ' + e.message; } if (JSON.stringify(got) !== JSON.stringify(first(s))) late.push(`${k} ${JSON.stringify(got)}`); }
  }
}
const ab = await use('src/sim/ability.js'), fly = await use('src/gfx/chars/gear.js');
names.push(typeof ab.abOf === 'function' ? null : 'abOf', ...['on', 'update', 'dispose'].map((k) => (typeof new fly.CapFly()[k] === 'function' ? null : 'CapFly.' + k)));
for (const f of SHELLS.slice(5)) { const m = await use(f); names.push(typeof m.default === 'function' ? null : f); if (shell[f]) late.push(is(f, await m.default(null, {}), 'back')); }
ok('10.3 의 함수가 모두 있다', names, `${names.length}개`);
ok(`껍데기 ${SHELLS.filter((f) => shell[f]).length}개는 처음 값을 주고 저장을 바꾸지 않는다`, [...late, is('저장', JSON.stringify(state), before)]);
ok('기술의 칸이 없는 선수에게 abOf 는 null, 손에 익힌 것은 사람이 움직이는 동안만', [is('없음', ab.abOf({ d: {}, ctrl: 0 }), null), is('내 것', ab.abOf({ d: { ab: { ab_cut: 2 } }, ctrl: -1 }), { ab_cut: 2 }), is('사람', ab.abOf({ d: { abHand: { ab_step: 1 } }, ctrl: 0 }), { ab_step: 1 }), is('컴퓨터', ab.abOf({ d: { abHand: { ab_step: 1 } }, ctrl: -1 }), null)]);

// ── 6. 선수 정의 · 사건 · 힌트 ───────────────────────────────────────────────

ok('playerdef.js 의 물건 이름이 물건의 표와 같다', [is('칸', Object.keys(PD.GEAR_IDS).sort(), [...WEAR_KEYS].sort()), ...WEAR_KEYS.map((k) => is(k, [...(PD.GEAR_IDS[k] || [])].sort(), GEAR.filter((x) => (TATTOO_KEYS.includes(k) ? x.slot === 'tt' && PD.GEAR_IDS[k].includes(x.id) : x.slot === k)).map((x) => x.id).sort())), ...G.gearIn('tt').filter((x) => !x.at.every((k) => PD.GEAR_IDS[k].includes(x.id))).map((x) => x.id)]);
ok("enums: 사건 'ability' 와 힌트 'ab' 는 뒤에 하나씩 (사건은 그다음에 시험판 9 의 'lineClear' 만)", [is('EVENTS', E.EVENTS.slice(-2), ['ability', 'lineClear']), is('하나', E.EVENTS.filter((x) => x === 'ability').length, 1), is('HINT_C', E.HINT_C, ['spin', 'dodge', 'tech', 'none', 'ab']), is('느린 장면의 이름', SLOW_TAG.ability, 'ability')]);

const START = { seed: 7, halfSeconds: 30, headless: true, humans: [{ team: 0, device: 'script' }] };
const m = sim.createMatch({ home: 'kor', away: 'fra', ...START });
for (let i = 0; i < 400; i++) sim.step(m, []);
const shot = (id, stage, more) => { m.events.length = 0; emitAbility(m, m.players[2], id, stage, more); return m.events[0]; };
const made = [['ab_phantom', 'start'], ['ab_phantom', 'hit', { victim: 7, grade: 'perfect' }], ['ab_phantom', 'end', { victim: 7, grade: 'good', ok: true }], ['ab_burst', 'end', { ok: true }], ['ab_cut', 'hit', { x: 1, z: 2 }]].map((a) => shot(...a));
ok('emitAbility 가 만든 사건이 모양 검사(schema.mjs)를 지난다', made.flatMap((e) => checkEvent(e, m)).concat(is('칸', Object.keys(made[0]).filter((k) => !['type', 'tick', 'simTick'].includes(k)), ['by', 'id', 'stage', 'victim', 'grade', 'ok', 'hum', 'x', 'z'])));
const e = made[2], wrongs = [{ id: 'ab_nope' }, { stage: 'middle' }, { grade: 'great' }, { grade: null }, { ok: 1 }, { hum: undefined }, { victim: 10 }, { x: NaN }, { stage: 'start' }, { stage: 'hit' }];
ok('틀린 사건은 모두 걸린다', wrongs.filter((o) => !checkEvent({ ...e, ...o }, m).length).map((o) => JSON.stringify(o)), `${wrongs.length}가지`);
m.events.length = 0;
const human = m.teams[0], hintBad = (c, id) => { const h = human.hint, was = [h.c, h.ab]; h.c = c; if (id !== undefined) h.ab = id; const r = checkMatch(m).filter((x) => /hint/.test(x)); h.c = was[0]; delete h.ab; return r; };
ok("힌트: 'ab' 과 hint.ab 은 늘 함께이고 이름표가 있는 기술만", [...hintBad('ab', 'ab_phantom'), ...hintBad('spin'), ...hintBad('spin', null), ...[['ab'], ['ab', 'ab_nope'], ['ab', 'ab_cut'], ['spin', 'ab_phantom']].filter((a) => !hintBad(...a).length).map((a) => '걸리지 않음 ' + a)]);

// ── 7. 꾸밈은 경기를 바꾸지 않는다 ───────────────────────────────────────────

const gen = (i, more) => ({ id: `g.${i}`, kind: 'generic', heroId: null, name: '한결', nameEn: 'HANGYEOL', no: i + 1, role: ['GK', 'DF', 'MF', 'FW', 'FW'][i], stats: { speed: 5, power: 5, shot: 5, pass: 5, defense: 5, tech: 5 }, ext: Object.fromEntries(PD.EXT_KEYS.map((k) => [k, 40])), height: 1.78, build: 1, atkStyle: E.ATK_STYLES[0], look: { skin: 2, hair: 3, hairCol: 0, face: 1, beard: 0, boots: 4, acc: 0 }, specials: { shot: null, dribble: null, defense: null, save: null, ultimate: null }, spPow: {}, cry: {}, voice: 1, ult: false, grade: null, ...more });
const run = (more) => { const g = sim.createMatch({ home: { id: 'AAA', name: '가 구단', short: 'AAA', colors: { primary: '#1144aa', secondary: '#ffffff', accent: '#ffcc00' }, lineup: [0, 1, 2, 3, 4].map((i) => gen(i, more(i))), captain: null }, away: 'fra', ...START }); const trail = []; while (g.phase !== 'ended' && g.tick < 9000) { sim.step(g, []); if (g.tick % 300 === 0) trail.push(worldHash(g)); } return trail.concat(g.tick, worldHash(g)).join(' '); };
const wear = { hd: 'hd_gat', kt: 'kt_burst', ar: 'ar_scale', tR: 'tt_dragon', tN: 'tt_bolt', sk: 'sk_fire', bt: 'bt_lux' };
const hashes = [run(() => ({})), run(() => ({ gear: wear })), run((i) => (i === 3 ? { stats: { speed: 7, power: 5, shot: 5, pass: 5, defense: 5, tech: 5 } } : {}))];
ok('차림(def.gear)이 있어도 같은 씨앗의 경기 해시가 같다', [is('해시', hashes[1], hashes[0]), hashes[2] === hashes[0] ? '능력치를 바꾸어도 같으니 견준 것이 없다' : null], hashes[0].split(' ').slice(-2).join('틱 '));
if (shell['src/sim/ability.js']) ok('기술의 칸(def.abil)도 아직 아무도 읽지 않는다', [is('해시', run((i) => (i ? { abil: [['ab_phantom', 2]], abilHand: [['ab_cannon', 1]] } : {})), hashes[0])]);

console.log(`${bad ? 'FAIL' : 'PASS'} ${seen - bad} / ${seen}`);
process.exit(bad ? 1 : 0);
