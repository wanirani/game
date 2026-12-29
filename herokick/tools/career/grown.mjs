#!/usr/bin/env node
// tools/career/grown.mjs — 시험판 11 의 몸 · 필살기 세 칸 · 훈련장을 재는 갈래 (docs/GROW_SPEC.md 12장). 담당 재. real_sim.mjs · human_setup.mjs · career_sim.mjs · econ_sim.mjs 가 함께 쓴다.
//
//   갈래 (real_sim 과 human_setup 에 그대로 붙인다. 하나도 없으면 두 도구는 앞 판과 같은 줄을 찍는다)
//     --body fresh      11.1 부터 만든 선수: 1.5배 체격표, 새 식 그대로(at 없음)
//     --body carried    이어 온 선수: 옛 체격표로 만들고, 잴 리그에 들어온 날의 능력치를 at 으로 본다 (BB.from = 1)
//     --body none       몸을 붙이지 않는다: 11.1 의 나무에서도 옛 셈으로 뛴다 (M2 · M5 의 옛 쪽)
//     --build <능력치>   포인트를 한 능력치에 몰고, 레벨의 한도에 닿으면 나머지는 추천대로 (M9). 만들 때의 60점은 그대로다
//     --hand gold       경기마다(컵의 날도) 훈련장에서 금을 딴 사람 (M8). silver · bronze 도 된다. 종목은 그 포지션의 종합 능력에 가장 보탬이 되는 셋을 돌아가며
//     --abil two|three  산 기술 없이 필살기만 둘이나 셋 (M7). 레벨이 모자란 리그에서도 든 것으로 친다. human_setup 에서는 --abil 이 이것만 받는다
//     --set BB.gain=0.8 새 숫자의 기울기 (match_cache.mjs 의 setNumbers)
//   fresh · carried · --hand · two · three 는 11.1 의 스위치가 켜진 판이어야 한다: 나무의 LEVEL 이 5 보다 작으면 ship_all.mjs 의 'grow' 를 스스로 켠다 (메모리에서만).
//
//   차례   node tools/career/grown.mjs --plan A|B|C --dir <저장소 밖> [--gain 1] [--n 1]     12.4 의 묶음을 명령으로 (한 줄이 한 토막). --n 은 표본의 배수
//   판정   node tools/career/grown.mjs --judge B|C --dir <같은 폴더> [--gain 1]               12.5 의 기준으로. B 는 통과하는 가장 큰 기울기를 찍고, 없으면 1 로 끝난다
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { ship } from './ship_all.mjs';

const ROOT0 = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
export const SP3 = ['two', 'three'];
const MEDAL = ['bronze', 'silver', 'gold'], BODY = ['none', 'fresh', 'carried'], FIELD = ['shot', 'dribble', 'defense'];
const same = (o) => JSON.parse(JSON.stringify(o));

/** 명령 줄의 갈래. arg(이름, 기본) = 도구의 것 → { body, build, hand, sp 0 | 2 | 3, any 하나라도 있는가, tag 기록의 첫 줄에 적는 칸 | null } */
export function branches(arg) {
  const b = { body: arg('body', ''), build: arg('build', ''), hand: arg('hand', ''), sp: SP3.indexOf(arg('abil', '')) + 2 };
  if (b.sp < 2) b.sp = 0;
  const bad = (b.body && !BODY.includes(b.body) && `--body 는 ${BODY.join(' · ')}`) || (b.hand && !MEDAL.includes(b.hand) && `--hand 는 ${MEDAL.join(' · ')}`);
  if (bad) { console.error(bad + ' 가운데 하나다'); process.exit(2); }
  const tag = Object.fromEntries(['body', 'build', 'hand'].filter((k) => b[k]).map((k) => [k, b[k]]));
  return { ...b, any: Boolean(b.sp || Object.keys(tag).length), tag: Object.keys(tag).length ? tag : null };
}
/** 게임의 파일을 부르기 앞에 한 번: 필요하면 11.1 의 판을 켠다 → setNumbers 에 더할 줄 */
export function prepare(b, root = ROOT0) {
  const file = path.join(root, 'src/career/state.js'), level = Number((/export const LEVEL = (\d+);/.exec(fs.readFileSync(file, 'utf8')) || [0, 0])[1]);
  if ((b.body === 'fresh' || b.body === 'carried' || b.hand || b.sp) && level < 5 && !process.env.SHIP_ALL) ship('grow');
  return b.body === 'none' ? 'BB.on=false' : b.body === 'carried' ? 'BB.from=1' : '';
}

/**
 * 규칙을 부른 뒤에 한 번 → 재는 도구가 부르는 자리들. 갈래가 없는 자리는 받은 것을 그대로 돌려준다.
 *   draft(d)   만들기 앞의 초안 (제자리에서)       entered(s)  잴 리그에 들어온 날
 *   day(s)     경기 앞: 훈련장의 메달 (컵의 날도)    spend       포인트를 쓰는 법 (함수, 추천대로면 null)
 *   armSp(s, n, k)  필살기 n 개를 낀 선수의 { specials, spPow }
 */
export async function growth(load, b) {
  const [GR, AB, AT, R, { CB, ATTRS }, { SP_KINDS, SP_OPEN, FIRST_SP }, { ELEMENTS }] = await Promise.all(['src/career/growth.js', 'src/career/ability.js', 'src/career/attrs.js', 'src/career/rng.js', 'src/data/career/career_balance.js', 'src/data/career/loop.js', 'src/data/enums.js'].map(load));
  if (b.build && !ATTRS.includes(b.build)) { console.error(`--build 는 능력치의 이름이다: ${ATTRS.join(' ')}`); process.exit(2); }
  const at = ATTRS.indexOf(b.build), best = {};
  const spend = b.build ? (s0) => {
    let s = s0;
    const n = Math.min(s.me.ap, GR.attrCap(s.me.lv) - s.me.attr[at]);
    if (n > 0) s = GR.spendAp(s, ATTRS.map((_, i) => (i === at ? n : 0))).state;
    return s.me.ap > 0 ? GR.spendAp(s, GR.recommendAp(s)).state : s;
  } : null;
  /** 그 포지션의 종합 능력에 가장 보탬이 되는 종목 셋 */
  const topDrills = (s) => best[s.me.role] || (best[s.me.role] = Object.keys(CB.hand.drills).filter((id) => s.me.role === 'GK' || id !== 'd_save').map((id) => {
    const [a, c] = GR.handUp(s, id), was = AT.ovrOf(s.me.attr, s.me.role), more = (x, v) => AT.ovrOf(s.me.attr.map((y, i) => (i === (typeof x === 'number' ? x : ATTRS.indexOf(x)) ? y + v : y)), s.me.role) - was;
    return [more(a, 10) + CB.hand.sub * more(c, 10), id];
  }).sort((x, y) => y[0] - x[0] || (x[1] < y[1] ? -1 : 1)).slice(0, 3).map((x) => x[1]));
  return {
    spend,
    draft(d) { if (b.body === 'fresh') d.t2 = true; else if (b.body) delete d.t2; return d; },
    entered(s0) {
      if (!b.body) return s0;
      const s = same(s0);
      if (b.body === 'none') { delete s.me.body; delete s.me.rebuild; } else { s.me.body = { at: b.body === 'fresh' ? null : s.me.attr.slice() }; s.me.rebuild = b.body === 'fresh' ? 2 : 1; }
      return s;
    },
    day(s) {
      if (!b.hand) return s;
      const list = topDrills(s), id = list[(s.season.round + (s.season.cup ? s.season.cup.my.length : 0)) % 3];
      return GR.handTrain(s, id, CB.hand.drills[id].medal[MEDAL.indexOf(b.hand)]).state;
    },
    /** 컵의 날은 재지 않고 쉬므로, 훈련장의 상만 한 번 더 준다 (경기와 경기 사이마다 한 번이다) */
    cupDay(s0) { if (!b.hand) return s0; const s = same(this.day(s0)); s.train.hand = 0; return s; },
    armSp(s0, n, k) {
      const s = same(s0), m = s.me, first = FIRST_SP.of[m.role][0].split('_')[1], rest = FIELD.filter((x) => x !== first), el = R.shuffled(R.hashRng('sp1', s.seed), ELEMENTS);
      m.lv = Math.max(SP_OPEN[n - 1], m.lv);
      if (first !== 'save') rest.slice(0, n - 1).forEach((kind, j) => { const i = k % 3, base = SP_KINDS[kind].learn[i]; m.sp.slots[['second', 'third'][j]] = `${base}@${el[j ? 8 + (i % 2) : 5 + i]}`; m.sp.known[base] = m.sp.known[base] || 0; });
      const x = AB.spDef(s), got = x ? Object.keys(x.specials).length : 0;
      if (first !== 'save' && got !== n) throw new Error(`필살기 ${n}개를 끼웠는데 경기에는 ${got}개만 실린다: src/career/ability.js 의 spDef 가 아직 첫째 칸만 싣는다 (GROW_SPEC 3.7)`);
      return x;
    },
  };
}

// ── 12.4 의 차례와 12.5 의 판정 ───────────────────────────────────────────────

const arg = (name, def) => { const i = process.argv.indexOf('--' + name); return i < 0 ? def : process.argv[i + 1]; };
const MEN = ['FW', 'MF', 'DF'], ALL = ['GK', ...MEN], TIERS = [0, 1, 2, 3, 4, 5], GAINS = [1, 0.8];

async function rowsOf(part, dir, gain, mul) {
  const { CB, ATTRS } = await import('../../src/data/career/career_balance.js'), rows = [], day = (d) => { fs.mkdirSync(path.join(dir, d), { recursive: true }); return path.join(dir, d); };
  /** 한 리그의 판수를 커리어로 나누어 열여섯씩 */
  const real = (d, name, t, role, games, x, had = 0) => { const all = Math.ceil((games * mul) / CB.tiers[t].n); for (let from = Math.ceil((had * mul) / CB.tiers[t].n); from < all; from += 16) rows.push(`node tools/career/real_sim.mjs --tier ${t} --role ${role} --careers ${Math.min(16, all - from)} --from ${from} ${x} --out ${day(d)}/${name}.${role}.${t}.${from}.jsonl > /dev/null`); };
  const hum = (d, name, t, role, games, model, x) => rows.push(`node tools/simtest/humanplay.mjs --only MATCH --setup tools/career/human_setup.mjs --tier ${t} --role ${role} --model ${model} --n ${(games * mul / 60).toFixed(2)} --seed 1 ${x} --json ${day(d)}/${name}.${model}.${role}.${t}.json > /dev/null`);
  const G = `--set BB.gain=${gain}`;
  if (part === 'A') rows.push('node tools/career/ability_same.mjs --part day0', `node tools/career/attr_proof.mjs --scene > ${day('M11')}/scene.txt`);
  if (part === 'B') {
    for (const t of TIERS) for (const r of MEN) {
      real('M2', 'old', t, r, 448, '--body none');
      for (const g of GAINS) { real('M2', `g${g}`, t, r, 448, `--body fresh --set BB.gain=${g}`); real('M3', `g${g}`, t, r, 448, `--body carried --set BB.gain=${g}`); }
      for (const m of ['plain', 'weak']) { hum('M5', 'old', t, r, 224, m, '--body none'); for (const g of GAINS) hum('M5', `g${g}`, t, r, 224, m, `--body fresh --set BB.gain=${g}`); }
    }
  }
  if (part === 'C') {
    for (const id of ATTRS.filter((x) => x !== 'keeper')) for (const t of [1, 3]) for (const r of MEN) real('M9', id, t, r, 149, `--body fresh ${G} --build ${id}`);
    for (const t of TIERS) for (const r of ALL) real('M6', 'gift', t, r, 176, `--body fresh ${G} --abil gift`);
    for (const t of [2, 3, 4, 5]) for (const r of MEN) real('M7', 'two', t, r, 224, `--body fresh ${G} --abil two`);
    for (const t of [4, 5]) for (const r of MEN) real('M7', 'three', t, r, 224, `--body fresh ${G} --abil three`);
    for (const t of [0, 1, 2, 3]) { real('M2', `g${gain}`, t, 'FW', 672, `--body fresh ${G}`, 448); real('M8', 'gold', t, 'FW', 672, `--body fresh ${G} --hand gold`); }      // 견줄 바탕도 672판이 되게 M2 의 뒤를 잇는다
  }
  return rows;
}

/** 폴더의 기록 → Map(판의 열쇠 → { t, win 1|0, goals, on, sh }). 같은 열쇠끼리 견준다: 커리어의 씨앗이 같다 */
function read(dir, d, name) {
  const out = new Map(), home = path.join(dir, d);
  if (!fs.existsSync(home)) return out;
  for (const f of fs.readdirSync(home).filter((x) => x.startsWith(name + '.'))) {
    const text = fs.readFileSync(path.join(home, f), 'utf8');
    if (f.endsWith('.json')) { const [role, t] = f.split('.').slice(-3, -1); JSON.parse(text).sections.MATCH.extra.forEach((x, i) => out.set(`${role}.${t}.${i}`, { t: Number(t), role, win: x.score[0] > x.score[1] ? 1 : 0, goals: x.score[0] + x.score[1], half: x.half })); } else for (const l of text.split('\n').filter(Boolean)) {
      const x = JSON.parse(l);
      if (x.t === 'm') out.set(`${x.role}.${x.tier}.${x.k}.${x.n}.${x.r}`, { t: x.tier, role: x.role, win: x.s[0] > x.s[1] ? 1 : 0, goals: x.s[0] + x.s[1], half: x.half, on: x.on, sh: x.sh[0] + x.sh[1], tr: x.tr });
    }
  }
  return out;
}
const pct = (l, f) => (l.length ? (100 * l.reduce((a, x) => a + f(x), 0)) / l.length : 0), r1 = (x) => Math.round(x * 10) / 10, sign = (x) => (x >= 0 ? '+' : '') + r1(x);
/** 같은 판끼리의 차 → { n, d 승률의 차 %p, w 95% 폭, a, b } */
function pair(A, B, keep = () => true) {
  const keys = [...A.keys()].filter((k) => B.has(k) && keep(A.get(k))), a = keys.map((k) => A.get(k)), b = keys.map((k) => B.get(k)), d = pct(b, (x) => x.win) - pct(a, (x) => x.win), dif = b.map((x, i) => x.win - a[i].win), m = d / 100;
  return { n: keys.length, d, w: keys.length ? 196 * Math.sqrt(dif.reduce((q, x) => q + (x - m) ** 2, 0) / keys.length / keys.length) : 0, a, b };
}
function judgeAll(part, dir, gain) {
  let bad = 0;
  const line = (ok, text) => { bad += ok ? 0 : 1; console.log(`${ok ? 'ok  ' : 'FAIL'} ${text}`); }, box = (p, lo, hi) => p.n > 0 && p.d >= lo && p.d <= hi, say = (p) => `${sign(p.d)}%p ±${r1(p.w)} (${p.n}쌍, ${r1(pct(p.a, (x) => x.win))} → ${r1(pct(p.b, (x) => x.win))}%)`;
  const league = (A, B, lo, hi, what) => { for (const t of TIERS) { const p = pair(A, B, (x) => x.t === t); if (!p.n) continue; const near = p.d < lo + 1 || p.d > hi - 1; console.log(`     ${what} T${t} ${say(p)}${near ? `  기준 ${lo} ~ ${sign(hi)} 의 끝이거나 밖: 이 리그만 --n 3 으로 늘려 다시 본다` : ''}`); } };
  if (part === 'B') {
    const old = read(dir, 'M2', 'old'), pass = [];
    for (const g of GAINS) {
      const was = bad, fresh = read(dir, 'M2', `g${g}`), kept = read(dir, 'M3', `g${g}`), p = pair(old, fresh), q = pair(old, kept);
      console.log(`기울기 ${g}`);
      league(old, fresh, -3, 3, '새 선수'); line(box(p, -1, 2), `새 선수, 여섯 리그를 모아 ${say(p)} (-1 ~ +2)`);
      const G = (l) => l.reduce((a, x) => a + (x.goals * 60) / x.half, 0) / (l.length || 1), on = (l) => (100 * l.reduce((a, x) => a + x.on, 0)) / (l.reduce((a, x) => a + x.sh, 0) || 1);
      line(p.n > 0 && Math.abs(G(p.b) - G(p.a)) <= 0.2, `한 판 골 ${G(p.a).toFixed(2)} → ${G(p.b).toFixed(2)} (±0.2)`); line(p.n > 0 && Math.abs(on(p.b) - on(p.a)) <= 3, `유효 슛 ${r1(on(p.a))} → ${r1(on(p.b))}% (±3)`);
      league(old, kept, -1, 4, '이어 온 선수'); line(box(q, -1, 2), `이어 온 선수의 한 시즌, 모아 ${say(q)} (-1 ~ +2)`);
      for (const [m, lo, hi, who] of [['plain', -100, 4, '능숙'], ['weak', -2, 100, '서툼']]) { const h = pair(read(dir, 'M5', `old.${m}`), read(dir, 'M5', `g${g}.${m}`)); line(box(h, lo, hi), `사람 대신, ${who}, 모아 ${say(h)} (${m === 'plain' ? '+4 까지' : '-2 아래로 내려가지 않음'})`); }
      if (bad === was) pass.push(g);
    }
    console.log(pass.length ? `통과하는 가장 큰 기울기: ${pass[0]}` : '1 과 0.8 이 모두 통과하지 못했다. C 를 뛰지 않는다: 0.6 은 다음 밤의 일이다 (12.4)');
    return pass.length ? 0 : 1;
  }
  const base = read(dir, 'M2', `g${gain}`), gift = read(dir, 'M6', 'gift'), files = fs.existsSync(path.join(dir, 'M9')) ? [...new Set(fs.readdirSync(path.join(dir, 'M9')).map((f) => f.split('.')[0]))].sort() : [];
  line(files.length === 12, `몰아 키운 능력치 ${files.length}가지 (12)`);
  for (const id of files) { const p = pair(base, read(dir, 'M9', id)); line(box(p, -100, 5), `${id} 에 몰아 키움, T1 과 T3 을 모아 ${say(p)} (+5 까지. 넘으면 --n 3 으로 다시)`); }
  for (const a of SP3) {
    const B = read(dir, 'M7', a), p = pair(gift, B), tr = p.b.filter((x) => x.tr), sp = tr.reduce((q, x) => q + x.tr.sp, 0) / (tr.length || 1), gap = Math.min(...tr.map((x) => (x.tr.gap === undefined ? Infinity : x.tr.gap)));
    line(box(p, -100, 3), `필살기 ${a}, 모아 ${say(p)} (gift 보다 +3 까지)`); line(tr.length > 0 && sp <= 2 && gap >= 60, `필살기 ${a}: 한 경기에 ${r1(sp * 10) / 10}번 (2 까지), 사이 ${gap}틱 (60 이상)`);
    for (const t of TIERS) { const l = [...B.values()].filter((x) => x.t === t); if (l.length) line(pct(l, (x) => x.win) <= 80, `T${t} ${a} 승률 ${r1(pct(l, (x) => x.win))}% (80 까지)`); }
  }
  const p = pair(base, read(dir, 'M8', 'gold')); line(box(p, -100, 2), `경기마다 금, 네 리그를 모아 ${say(p)} (+2 까지)`);
  return bad ? 1 : 0;
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const dir = path.resolve(arg('dir', '.')), gain = Number(arg('gain', 1));
  if (dir.startsWith(ROOT0)) { console.error('--dir 은 저장소 밖의 폴더다'); process.exit(2); }
  if (arg('judge', null)) process.exit(judgeAll(arg('judge'), dir, gain));
  if (!arg('plan', null)) { console.error('--plan A|B|C 나 --judge B|C 를 적는다'); process.exit(2); }
  console.log((await rowsOf(arg('plan'), dir, gain, Number(arg('n', 1)))).join('\n'));
}
