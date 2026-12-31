// 풍운축구 — 애니메이션 배정표(clip_plan.json) 검사. docs/ANIM.md
//   node tools/pipeline/validate_clip_plan.mjs [다른 배정표.json]      문제가 없으면 종료 코드 0, 있으면 1
// 보는 것:
//   ① states · launches · guards · dribbleSpecials · defenseSpecials 가 가리키는 이름이 모두 buy[].clips · reuse · mirrors 안에 있다
//   ② 클립 이름이 겹치지 않는다   ③ actionId 가 겹치지 않는다 (이미 산 owned 와도)
//   그리고 모양: 새로 사는 것 46개 이하 · slot 1…N 차례 · priority 1–3 이 slot 순서대로 · 발동 11 · 세이브 6 · 돌파 5 · 수비 5 가 다 있음 ·
//   reuse.from 이 assets/clips/index.json 에 있음 · mirrors.of 가 있음 · fallback 을 따라가면 이미 있는 클립에 닿음 · src 가 Meshy 목록의 이름과 같음
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const file = process.argv[2] ?? path.join(HERE, 'clip_plan.json');
const readJSON = (p) => { try { return JSON.parse(fs.readFileSync(p, 'utf8')); } catch { return null; } };
const errors = [], err = (s) => errors.push(s);

const LAUNCH = ['overhead', 'volley', 'spin', 'stomp', 'charge', 'heel', 'flying', 'header', 'skyfall', 'rapid', 'summon'];
const GUARD = ['palm', 'rampart', 'slash', 'vortex', 'roar', 'timestop'];
const DRIBBLE = ['dash', 'whirl', 'blink', 'ride', 'clone'], DEFENSE = ['shock', 'rush', 'pull', 'wall', 'freeze'];
const GROUPS = ['soccer', 'fight', 'keeper', 'special', 'emote', 'react'], REF_KEYS = ['clip', 'pre', 'post', 'alt', 'then'];
const NAME = /^[a-z][a-z0-9_]*$/, MAX_BUY = 46;

let plan;
try { plan = JSON.parse(fs.readFileSync(file, 'utf8')); } catch (e) { console.error(`읽지 못함 ${file}: ${e.message}`); process.exit(1); }
if (plan.v !== 1) err('v 가 1 이 아니다');
const buy = Array.isArray(plan.buy) ? plan.buy : (err('buy 가 배열이 아니다'), []);
const reuse = Array.isArray(plan.reuse) ? plan.reuse : (err('reuse 가 배열이 아니다'), []);
const mirrors = Array.isArray(plan.mirrors) ? plan.mirrors : (err('mirrors 가 배열이 아니다'), []);

// ── 이름 모으기 (② 겹치지 않아야 한다) ──
const where = new Map();   // 이름 → 'buy' | 'reuse' | 'mirror'
const add = (n, kind, at) => {
  if (typeof n !== 'string' || !NAME.test(n)) return err(`${at}: 이름 '${n}' 은 쓸 수 없다 (소문자 · 숫자 · _)`);
  if (where.has(n)) return err(`이름 '${n}' 이 두 번 나온다 (${where.get(n)} · ${kind})`);
  where.set(n, kind);
};
const clipOf = new Map(), ids = new Map(), per = { 1: 0, 2: 0, 3: 0 };
const catalog = readJSON(path.join(HERE, 'meshy_actions.json')), nameOfId = new Map((catalog?.actions ?? []).map((r) => [r[0], r[1]]));
for (const o of plan.owned ?? []) ids.set(o.actionId, 'owned');
buy.forEach((b, i) => {
  const at = `buy[${i}] (${b.actionId} ${b.src})`;
  if (b.slot !== i + 1) err(`${at}: slot 이 ${i + 1} 이어야 한다 (지금 ${b.slot})`);
  if (!Number.isInteger(b.actionId) || typeof b.src !== 'string') err(`${at}: actionId(정수) · src(이름)가 있어야 한다`);
  if (ids.has(b.actionId)) err(`${at}: actionId ${b.actionId} 가 겹친다 (${ids.get(b.actionId)})`);   // ③
  ids.set(b.actionId, `slot ${b.slot}`);
  if (nameOfId.size && nameOfId.get(b.actionId) !== b.src) err(`${at}: Meshy 목록의 ${b.actionId} 번은 '${nameOfId.get(b.actionId)}' 이다`);
  if (![1, 2, 3].includes(b.priority)) err(`${at}: priority 는 1 · 2 · 3`); else per[b.priority]++;
  if (i && b.priority < buy[i - 1].priority) err(`${at}: slot 순서가 priority 순서와 어긋난다`);
  if (!Array.isArray(b.clips) || !b.clips.length) return err(`${at}: clips 가 비었다`);
  for (const c of b.clips) {
    add(c.name, 'buy', at); clipOf.set(c.name, c);
    if (c.n !== undefined && c.n !== c.name) err(`${at}: '${c.name}' 의 n 이 name 과 다르다`);
    if (typeof c.use !== 'string' || typeof c.loop !== 'boolean' || typeof c.cutHint !== 'string' || !Array.isArray(c.events)) err(`${at}: '${c.name}' 에 use · loop · cutHint · events 가 있어야 한다`);
    if (!GROUPS.includes(c.group)) err(`${at}: '${c.name}' 의 group '${c.group}' (${GROUPS.join(' ')})`);
    if (Array.isArray(c.cut) && !(c.cut.length === 2 && c.cut[0] >= 0 && c.cut[0] < c.cut[1] && (b.dur == null || c.cut[1] <= b.dur + 0.05))) err(`${at}: '${c.name}' 의 cut ${JSON.stringify(c.cut)} 이 클립 길이(${b.dur}초)를 벗어난다`);
  }
});
if (buy.length > MAX_BUY) err(`새로 사는 액션이 ${buy.length}개 — ${MAX_BUY}개까지`);

const index = readJSON(path.join(HERE, '../../assets/clips/index.json')), have = new Map((index?.clips ?? []).map((c) => [c.n, c]));
for (const r of reuse) {
  add(r.name, 'reuse', 'reuse');
  if (have.size && !have.has(r.from)) err(`reuse '${r.name}': from '${r.from}' 이 assets/clips/index.json 에 없다`);
  if (r.n !== undefined && r.n !== r.name) err(`reuse '${r.name}': n 이 name 과 다르다`);
}
for (const m of mirrors) add(m.name, 'mirror', 'mirrors');
for (const m of mirrors) if (!where.has(m.of) || where.get(m.of) === 'mirror') err(`mirrors '${m.name}': 대상 '${m.of}' 이 없다 (거울상의 거울상은 안 된다)`);

// ── ① 가리키는 이름이 모두 있다 ──
const need = (n, at) => { if (!where.has(n)) err(`${at}: '${n}' 은 buy[].clips · reuse · mirrors 어디에도 없다`); };
for (const [s, n] of Object.entries(plan.states ?? {})) need(n, `states.${s}`);
if (!plan.states || !Object.keys(plan.states).length) err('states 가 비었다');
const eventsOf = (n) => { const c = clipOf.get(n); if (c) return c.events; const r = reuse.find((x) => x.name === n), h = r && have.get(r.from); return h ? (h.ev ?? []).map((e) => e[1]) : null; };
for (const [table, keys] of [['launches', LAUNCH], ['guards', GUARD], ['dribbleSpecials', DRIBBLE], ['defenseSpecials', DEFENSE]]) {
  const t = plan[table] ?? {};
  for (const k of keys) if (!t[k] || typeof t[k].clip !== 'string') err(`${table}.${k}: clip 이 없다`);
  for (const k of Object.keys(t)) if (!keys.includes(k)) err(`${table}.${k}: 모르는 이름 (${keys.join(' ')})`);
  for (const [k, o] of Object.entries(t)) {
    for (const f of REF_KEYS) if (o[f] !== undefined) need(o[f], `${table}.${k}.${f}`);
    const ev = table === 'launches' ? o.contactEvent : o.event, evs = typeof o.clip === 'string' ? eventsOf(o.clip) : null;
    if (table === 'launches' && (typeof ev !== 'string' || !o.popUp || typeof o.popUp.how !== 'string' || !(o.popUp.lead > 0) || !(o.popUp.height > 0))) err(`launches.${k}: popUp{how, lead, height} 와 contactEvent 가 있어야 한다`);
    if (typeof ev === 'string' && evs && !evs.includes(ev)) err(`${table}.${k}: 클립 '${o.clip}' 에 '${ev}' 이벤트가 없다 (${evs.join(' ') || '없음'})`);
  }
}

// ── fallback: 아직 사지 못한 클립 대신 틀 것 — 따라가면 이미 있는 클립(reuse)에 닿아야 한다 ──
for (const [n, c] of clipOf) {
  const seen = new Set([n]); let cur = c.fallback;
  for (;;) {
    if (typeof cur !== 'string' || !where.has(cur)) { err(`'${n}': fallback '${cur}' 이 없다`); break; }
    if (where.get(cur) !== 'buy') break;
    if (seen.has(cur)) { err(`'${n}': fallback 이 돈다 (${[...seen, cur].join(' → ')})`); break; }
    seen.add(cur); cur = clipOf.get(cur).fallback;
  }
}

const nClips = [...where.values()].filter((k) => k === 'buy').length;
console.log(`clip_plan: 새로 사는 액션 ${buy.length}개 (우선순위 1: ${per[1]} · 2: ${per[2]} · 3: ${per[3]}) → 클립 ${nClips} · 재사용 ${reuse.length} · 거울상 ${mirrors.length} · 상태 ${Object.keys(plan.states ?? {}).length}` +
  `${have.size ? '' : ' · (index.json 을 못 읽어 reuse.from 은 보지 않음)'}${nameOfId.size ? '' : ' · (meshy_actions.json 이 없어 src 이름은 보지 않음)'}`);
if (errors.length) { for (const e of errors) console.error('오류  ' + e); console.error(`오류 ${errors.length}개`); process.exit(1); }
console.log('문제 없음');
