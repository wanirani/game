#!/usr/bin/env node
// tools/pipeline/validate_voice_lines.mjs — 영웅 목소리 대본(voice_lines.json)과 roster.json 의 대사를 검사한다.
// 사용:  node tools/pipeline/validate_voice_lines.mjs [--file <json>] [--roster <json>] [--write-est] [--table] [--help]
// 실패(FAIL)가 하나라도 있으면 종료 코드 1.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const HELP = `validate_voice_lines.mjs — 영웅 목소리 대본 검사

  node tools/pipeline/validate_voice_lines.mjs                기본 파일 검사 (tools/pipeline/voice_lines.json ↔ src/data/roster.json)
  --file <json>     다른 대본      --roster <json>   다른 로스터
  --table           영웅별 표 (자막 · 원어 · 길이)
  --write-est       rule 의 빠르기로 estSec 을 다시 셈해 적는다 (첫 녹음을 재서 rate 를 고친 뒤에 쓴다)

검사하는 것
  · 빠짐없음: 영웅마다 shout · goal · hit 한 줄씩, 슛 · 궁극기 대사 모두. 남는 줄 · 두 번 적힌 줄 없음
  · 자막이 roster.json 의 voice · quote 와 글자까지 같은지, 말(lang)이 팀의 나라 말인지, 파일 열쇠가 맞는지
  · 원어의 글자 종류, 음절 수(units)를 글자에서 다시 세어 맞춰 봄, 어림 길이(estSec)를 다시 셈해 맞춰 봄, limitSec 이하인지
  · 한 줄 = 한 호흡: 줄 가운데에 . ! ? … 가 없는지 (녹음에서 그 자리마다 0.5~1초를 쉰다)
  · 한국어 길이: 기합 · 맞는 소리 4~8음절, 골 12, 슛 · 궁극기 14, 세이브 11, 돌파 · 수비 9 (roster 의 224줄 모두)
  · 겹침: 자막 224줄과 원어 줄이 모두 서로 다른지
  · 소리 규격(asset_specs.json)의 maxSec 이 대본의 한도보다 짧으면 WARN (audio_finish.py 가 그 길이에서 끊는다)`;

const args = process.argv.slice(2);
if (args.includes('--help') || args.includes('-h')) { console.log(HELP); process.exit(0); }
const known = new Set(['--file', '--roster', '--write-est', '--table']);
for (let i = 0; i < args.length; i++) {
  if (!known.has(args[i])) { console.error(`모르는 인자: ${args[i]} (--help)`); process.exit(2); }
  if (args[i] === '--file' || args[i] === '--roster') i++;
}
const val = (k, d) => { const i = args.indexOf(k); return i >= 0 && args[i + 1] ? path.resolve(args[i + 1]) : path.join(ROOT, d); };
const FILE = val('--file', 'tools/pipeline/voice_lines.json');
const doc = JSON.parse(fs.readFileSync(FILE, 'utf8'));
const roster = JSON.parse(fs.readFileSync(val('--roster', 'src/data/roster.json'), 'utf8'));

const out = { FAIL: [], WARN: [], INFO: [] };
const rep = (lvl, where, msg) => out[lvl].push(`${lvl.padEnd(4)} ${where}: ${msg}`);
const fail = (w, m) => rep('FAIL', w, m);

const LANG = { kor: 'ko', jpn: 'ja', chn: 'zh', fra: 'fr', eng: 'en', ita: 'it', gre: 'el', egy: 'ar' };
const LIMIT = { shout: 1.5, hit: 1.5, goal: 2.5, shot: 2.5, ultimate: 2.5 };                       // 초
const SYL = { shout: [4, 8], hit: [4, 8], goal: [4, 12], shot: [4, 14], ultimate: [4, 14], save: [4, 11], dribble: [4, 9], defense: [4, 9] };   // 한국어 음절
const SCRIPT = {
  ko: /^[가-힣 ,.!?]+$/, ja: /^[\u3040-\u30ff\u4e00-\u9fff々、。！？]+$/, zh: /^[\u4e00-\u9fff，。！？…]+$/,
  fr: /^[A-Za-zÀ-ÿœŒ '’,.!?\u00a0\u202f-]+$/, en: /^[A-Za-z ',.!?-]+$/, it: /^[A-Za-zÀ-ÿ '’,.!?]+$/,
  el: /^[\u0370-\u03ff ,.!;]+$/, ar: /^[\u0600-\u06ff ،.!؟]+$/,
};
const COMMA = /[,،、，]/g;
const BREAK = { el: /[.!;…·](?=.*\p{L})/u };                                                        // 그리스어 물음표는 ;
const BREAK_ANY = /[.!?。！？؟…](?=.*\p{L})/u;
const TOL = { ko: 0, ja: 0, zh: 0, ar: 0, el: 1, it: 1, fr: 1, en: 1 };                             // 자동 세기의 허용 차이
const GORE = /피투성이|피를|선혈|죽여|죽인|죽음|죽어|죽는|시체|해골|학살|처형/;

const hangul = (s) => [...String(s)].filter((c) => c >= '가' && c <= '힣').length;
const strip = (s) => String(s).normalize('NFC').toLowerCase().replace(/[^\p{L}\p{N}]/gu, '');
const groups = (w, re) => (w.match(re) || []).length;
const words = (s) => s.toLowerCase().split(/[^\p{L}\p{M}]+/u).filter(Boolean);

/** 글자에서 음절(박)을 센다. 영어 · 프랑스어 · 이탈리아어 · 그리스어는 어림이라 TOL 만큼 봐준다 */
const COUNT = {
  ko: (l) => hangul(l.line),
  zh: (l) => groups(l.line, /[\u4e00-\u9fff]/g),
  ja: (l) => groups(l.reading || '', /[ぁ-んァ-ンー]/g) - groups(l.reading || '', /[ゃゅょャュョぁぃぅぇぉァィゥェォ]/g),
  ar: (l) => groups(l.line, /[\u064b-\u0650]/g),                                                    // 모음 부호를 모두 적어 둔다
  el: (l) => words(l.line).reduce((n, w) => {
    const v = w.normalize('NFC').replace(/ου|ού|αι|αί|ει|εί|οι|οί|υι|υί|αυ|αύ|ευ|εύ/g, 'α').replace(/[ιυ](?=[αεηοωάέήόώ])/g, '');
    return n + Math.max(1, groups(v, /[αεηιουωάέήίόύώϊϋΐΰ]/g));
  }, 0),
  it: (l) => words(l.line).reduce((n, w) => n + Math.max(/[aeiouàèéìòù]/.test(w) ? 1 : 0, groups(w.replace(/[iu](?=[aeoàèéò])/g, ''), /[aeoàèéòìù]|[iu](?![aeo])/g)), 0),
  fr: (l) => words(l.line.replace(/['’]/g, '')).reduce((n, w) => {
    const g = groups(w, /[aeiouyàâäéèêëîïôöùûüœ]+/g);
    return n + (g > 1 && /[^aeiouyéè](e|es|ent)$/.test(w) ? g - 1 : g);
  }, 0),
  en: (l) => words(l.line.replace(/['’]/g, '')).reduce((n, w) => {
    const g = groups(w, /[aeiouy]+/g);
    return n + Math.max(1, g > 1 && /[^aeiouyl]e$/.test(w) ? g - 1 : g);
  }, 0),
};

const rule = doc.rule || {};
const estOf = (l) => Math.round((rule.edge + l.units / rule.rate[l.lang] + rule.comma * groups(l.line, COMMA)) * 100) / 100;

if (args.includes('--write-est')) {
  let s = fs.readFileSync(FILE, 'utf8'), n = 0;
  for (const l of doc.lines) {
    const want = estOf(l);
    if (want === l.estSec) continue;
    const old = JSON.stringify(l); l.estSec = want;
    if (s.split(old).length !== 2) { console.error(`${l.file}: 줄을 찾지 못함 (한 줄에 하나씩 적은 꼴이어야 한다)`); process.exit(1); }
    s = s.replace(old, () => JSON.stringify(l)); n++;
  }
  fs.writeFileSync(FILE, s);
  console.log(`estSec ${n}줄을 다시 적음`);
}

// ── 대본의 줄 ──
const heroes = new Map(roster.heroes.map((h) => [h.id, h]));
const specials = new Map(roster.specials.map((s) => [s.id, s]));
const cast = new Map((doc.heroes || []).map((h) => [h.heroId, h]));
const want = new Map();
for (const h of roster.heroes) {
  for (const k of ['shout', 'goal', 'hit']) want.set(`${h.id}.${k}`, h.voice[k]);
  const c = cast.get(h.id);
  if (!c) fail(h.id, 'heroes 에 배역이 없음');
  else if (c.lang !== LANG[h.team]) fail(h.id, `배역의 lang ${c.lang} ≠ ${LANG[h.team]}`);
}
for (const s of roster.specials) if (s.kind === 'shot' || s.kind === 'ultimate') want.set(`${s.hero}.${s.id}`, s.quote);
for (const id of cast.keys()) if (!heroes.has(id)) fail(id, 'roster 에 없는 영웅');
for (const [k, v] of Object.entries(LIMIT)) if ((doc.limits || {})[k] !== v) fail('limits', `${k} 가 ${v} 초가 아님: ${(doc.limits || {})[k]}`);
for (const l of Object.values(LANG)) if (!(rule.rate && rule.rate[l] > 0)) fail('rule', `rate.${l} 가 없음`);

const seenKey = new Set(), seenLine = new Map(), longest = {};
for (const l of doc.lines) {
  const key = `${l.heroId}.${l.specialId || l.kind}`;
  const h = heroes.get(l.heroId);
  if (!h || !want.has(key)) { fail(key, '있을 자리가 없는 줄'); continue; }
  if (seenKey.has(key)) fail(key, '두 번 적힘');
  seenKey.add(key);
  const sp = l.specialId ? specials.get(l.specialId) : null;
  if (sp && sp.kind !== l.kind) fail(key, `kind ${l.kind} ≠ roster ${sp.kind}`);
  const file = sp ? `audio/voice/sp_${l.specialId}.mp3` : `audio/voice/${l.heroId}_${l.kind}.mp3`;
  if (l.file !== file) fail(key, `file 이 ${file} 이 아님`);
  if (l.subtitle !== want.get(key)) fail(key, `자막이 roster 와 다름: "${l.subtitle}" ≠ "${want.get(key)}"`);
  if (l.lang !== LANG[h.team]) { fail(key, `lang ${l.lang} ≠ ${LANG[h.team]}`); continue; }
  if (l.lang === 'ko' && l.line !== l.subtitle) fail(key, '한국어 영웅은 원어 줄이 자막과 같아야 함');
  if (!SCRIPT[l.lang].test(l.line)) fail(key, `${l.lang} 글자가 아닌 것이 섞임: ${l.line}`);
  if ((l.lang === 'ja' || l.lang === 'zh') && !l.reading) fail(key, 'reading(가나 · 병음)이 없음');
  if (l.lang === 'zh' && l.reading && l.reading.split(/[\s,]+/).filter(Boolean).length !== COUNT.zh(l)) fail(key, `병음 수가 글자 수와 다름: ${l.reading}`);
  if ((BREAK[l.lang] || BREAK_ANY).test(l.line)) fail(key, `줄 가운데에서 문장이 끊김: ${l.line}`);
  if (!hangul(l.hint) || /[A-Za-z]/.test(l.hint)) fail(key, `소리(hint)가 한글이 아님: ${l.hint}`);
  const c = cast.get(l.heroId);
  if (!/^[\x20-\x7e\u2019]+$/.test(l.direction) || !c || !l.direction.startsWith(c.cast + '; ')) fail(key, 'direction 은 영어이고 배역(cast)으로 시작해야 함');
  const n = COUNT[l.lang](l);
  if (!(l.units > 0) || Math.abs(n - l.units) > TOL[l.lang]) fail(key, `units ${l.units} — 글자에서 세면 ${n}: ${l.line}`);
  const est = estOf(l);
  if (Math.abs(est - l.estSec) > 0.005) fail(key, `estSec ${l.estSec} — 다시 셈하면 ${est} (--write-est)`);
  if (l.limitSec !== LIMIT[l.kind]) fail(key, `limitSec ${l.limitSec} ≠ ${LIMIT[l.kind]}`);
  if (est > l.limitSec) fail(key, `너무 김: ${est}초 > ${l.limitSec}초 "${l.line}"`);
  if (!longest[l.kind] || est > longest[l.kind].est) longest[l.kind] = { est, key };
  const nl = l.lang + ':' + strip(l.line.normalize('NFC'));
  if (seenLine.has(nl)) fail(key, `원어 줄이 ${seenLine.get(nl)} 와 같음`);
  seenLine.set(nl, key);
}
for (const k of want.keys()) if (!seenKey.has(k)) fail(k, '대본에 없음');

// ── roster 의 대사 224줄 ──
const all = [
  ...roster.heroes.flatMap((h) => ['shout', 'goal', 'hit'].map((k) => [`${h.id}.${k}`, k, h.voice[k]])),
  ...roster.specials.map((s) => [`${s.hero}.${s.id}`, s.kind, s.quote]),
];
const seen = new Map();
for (const [key, kind, text] of all) {
  const n = hangul(text), [lo, hi] = SYL[kind];
  if (n < lo || n > hi) fail(key, `${kind} 대사가 ${n}음절 (${lo}~${hi}): ${text}`);
  if (GORE.test(text)) fail(key, `어린이에게 맞지 않는 낱말: ${text}`);
  const s = strip(text);
  if (seen.has(s)) fail(key, `자막이 ${seen.get(s)} 와 같음: ${text}`);
  seen.set(s, key);
}

// ── 소리 규격과 맞는지 ──
try {
  const K = JSON.parse(fs.readFileSync(path.join(ROOT, 'tools/pipeline/asset_specs.json'), 'utf8')).audio.kinds;
  if (K.sp.maxSec < LIMIT.shot) rep('WARN', 'asset_specs.json', `sp.maxSec ${K.sp.maxSec} < ${LIMIT.shot} — audio_finish.py 가 슛 · 궁극기 대사를 ${K.sp.maxSec}초에서 끊는다`);
  if (!K.voice_goal && K.voice.maxSec < LIMIT.goal) rep('WARN', 'asset_specs.json', `voice.maxSec ${K.voice.maxSec} < ${LIMIT.goal} — 골 대사(<영웅>_goal)를 ${K.voice.maxSec}초에서 끊는다`);
  const cutBy = (kinds, max) => doc.lines.filter((l) => kinds.includes(l.kind) && l.estSec > max).length;
  rep('INFO', '지금 규격이면 끊길 줄', `골 ${cutBy(['goal'], K.voice.maxSec)}줄 (> ${K.voice.maxSec}초), 슛 · 궁극기 ${cutBy(['shot', 'ultimate'], K.sp.maxSec)}줄 (> ${K.sp.maxSec}초)`);
} catch (e) { rep('WARN', 'asset_specs.json', '읽지 못함: ' + e.message); }

if (args.includes('--table')) {
  let last = '';
  for (const l of doc.lines) {
    if (l.heroId !== last) { last = l.heroId; console.log(`\n${heroes.get(last).name} (${l.lang}) — ${cast.get(last).cast}`); }
    console.log(`  ${l.kind.padEnd(8)} ${l.estSec.toFixed(2)}/${l.limitSec}  ${l.subtitle}  |  ${l.line}  |  ${l.hint}`);
  }
  console.log('');
}
const sum = {};
for (const l of doc.lines) { const s = (sum[l.kind] ??= { n: 0, t: 0 }); s.n++; s.t += l.estSec; }
for (const [k, s] of Object.entries(sum)) rep('INFO', k, `${s.n}줄 · 평균 ${(s.t / s.n).toFixed(2)}초 · 가장 긴 줄 ${longest[k].est}초 (${longest[k].key}) / 한도 ${LIMIT[k]}초`);
for (const lvl of ['FAIL', 'WARN', 'INFO']) for (const m of out[lvl]) console.log(m);
console.log(`대본 ${doc.lines.length}줄 (영웅 ${heroes.size}명 × 3 + 슛 · 궁극기 ${want.size - heroes.size * 3}) · roster 대사 ${all.length}줄 · FAIL ${out.FAIL.length} · WARN ${out.WARN.length}`);
process.exit(out.FAIL.length ? 1 : 0);
