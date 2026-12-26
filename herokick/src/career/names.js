// src/career/names.js — 이름: 만들기, 로마자, 검사, 실존 선수 회피 (CAREER_SPEC 3.2 · 8.3 · 15.3). 담당 career.
//# allFunctionsCalledOnLoad
//
//   romanize(ko) → 'HANGYEOL'            backName(name) → 등 이름 제안(로마자 대문자 10자 이하)
//   checkName(text) · checkBackName(text) → { ok, code, soft, name }   글자는 text_career.js 의 name.err.<code>
//   genName(r, opts) → { name, nameEn, tries }                         회피 목록에 걸리면 다시 뽑는다
//   inAvoid(text)                        블룸 필터 (avoid_hash.js, 평문은 저장소에 없다. tools/career/build_avoid.mjs)

import { CB } from '../data/career/career_balance.js';
import { MORE_FAMILY, POOLS } from '../data/career/names.js';
import { BAD_KO, BAD_EN } from '../data/career/name_rules.js';
import { AVOID } from '../data/career/avoid_hash.js';
import { dataReady, listHeroes } from '../data/index.js';
import { hashSeed } from '../core/rng.js';
import { rand, weighted } from './rng.js';

const KO = POOLS.ko;
const FAMILY = new Map(KO.family.map((f) => [f[0], f[1]]));
for (const k of Object.keys(MORE_FAMILY)) if (!FAMILY.has(k)) FAMILY.set(k, MORE_FAMILY[k]);
const COMMON = new Map(KO.family.slice(0, 3).map((f) => [f[0], f[1]]));         // 김 이 박

const LEAD = ['g', 'kk', 'n', 'd', 'tt', 'r', 'm', 'b', 'pp', 's', 'ss', '', 'j', 'jj', 'ch', 'k', 't', 'p', 'h'];
const VOWEL = ['a', 'ae', 'ya', 'yae', 'eo', 'e', 'yeo', 'ye', 'o', 'wa', 'wae', 'oe', 'yo', 'u', 'wo', 'we', 'wi', 'yu', 'eu', 'ui', 'i'];
const TAIL = ['', 'k', 'k', 'k', 'n', 'n', 'n', 't', 'l', 'k', 'm', 'l', 'l', 'l', 'p', 'l', 'm', 'p', 'p', 't', 't', 'ng', 't', 't', 'k', 't', 'p', 't'];

const isHangul = (ch) => { const c = ch.charCodeAt(0); return c >= 0xAC00 && c <= 0xD7A3; };
const SEP = / /;
const LEN = CB.create.name;
const BACK_MAX = LEN.back;

function syllable(ch) {
  const n = ch.charCodeAt(0) - 0xAC00;
  if (n < 0 || n > 11171) return ch;
  return LEAD[Math.floor(n / 588)] + VOWEL[Math.floor((n % 588) / 28)] + TAIL[n % 28];
}

/** 한글 이름 → { family, given }. 성을 모르면 family 는 ''. 띄어 썼으면 띄어 쓴 대로 나눈다(김 하늘별빛) */
export function splitName(ko) {
  const cut = ko.trim().split(SEP);
  if (cut.length === 2 && FAMILY.has(cut[0])) return { family: cut[0], given: cut[1] };
  const s = ko.replace(/ /g, '');
  if (s.length >= 3 && s.length <= 5 && FAMILY.has(s.slice(0, 2))) return { family: s.slice(0, 2), given: s.slice(2) };
  if (s.length >= 2 && s.length <= 4 && FAMILY.has(s[0])) return { family: s[0], given: s.slice(1) };
  return { family: '', given: s };
}

/** 한글 → 로마자 대문자 (음절마다, 소리 바뀜 없이). 성은 흔히 쓰는 표기로 */
export function romanize(ko, asName = true) {
  const { family, given } = asName ? splitName(ko) : { family: '', given: ko.replace(/ /g, '') };
  return ((family ? FAMILY.get(family) : '') + Array.from(given).map(syllable).join('')).toUpperCase();
}

/** 성의 로마자(KIM · LEE · PARK …). 성을 모르면 '' */
export function familyBack(name) {
  const { family } = splitName(String(name || ''));
  return family ? FAMILY.get(family).slice(0, BACK_MAX) : '';
}

/** 등 이름 제안: 한글은 이름만(두 글자 이하는 전부), 로마자는 마지막 낱말. 10자를 넘으면 음절 사이에서 끊는다 */
export function backName(name) {
  const text = String(name || '').trim();
  if (!Array.from(text).some(isHangul)) {
    const words = text.split(SEP).filter(Boolean);
    return (words[words.length - 1] || '').replace(/[^A-Za-z]/g, '').toUpperCase().slice(0, BACK_MAX);
  }
  const { family, given } = splitName(text);
  if (family) {
    const whole = given.length < 2 ? romanize(text) : romanize(given, false);
    return whole.length <= BACK_MAX ? whole : FAMILY.get(family);
  }
  const parts = Array.from(given).map(syllable);
  if (given.length > 4 && COMMON.has(given[0])) parts[0] = COMMON.get(given[0]);   // 다섯 글자가 넘는 이름의 첫 글자가 흔한 성이면 성의 표기로 (김아침햇살 → KIMACHIM)
  let out = '';
  for (const p of parts) { if ((out + p).length > BACK_MAX) break; out += p; }
  return out.toUpperCase();
}

// ── 회피 목록 (15.3) ──────────────────────────────────────────────────────────

/** 견줄 글자꼴: 공백 · 줄표 · 가운뎃점 · 발음 부호를 없애고 소문자로 */
export function normalizeName(text) {
  return String(text || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').normalize('NFC').replace(/[\s·.'’\-]/g, '').toLowerCase();
}

const B64 = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/';
let bits = null;
function avoidBits() {
  if (bits) return bits;
  const map = new Uint8Array(128);
  for (let i = 0; i < 64; i++) map[B64.charCodeAt(i)] = i;
  const src = AVOID.data;
  bits = new Uint8Array(Math.ceil(AVOID.m / 6));
  for (let i = 0; i < src.length; i++) bits[i] = map[src.charCodeAt(i)];
  return bits;
}

/** 블룸 필터의 칸 k 개. 만드는 도구와 게임이 같은 함수를 쓴다 */
export function avoidSlots(form, m, k) {
  const a = hashSeed(form);
  const b = (hashSeed('#' + form) | 1) >>> 0;
  const out = [];
  for (let i = 0; i < k; i++) out.push((a + Math.imul(b, i)) % m >>> 0);
  return out.map((v) => ((v % m) + m) % m);
}

/** 잘 알려진 실존 선수의 이름인가. 성과 이름이 모두 같을 때만 그렇다(민재 · 강인처럼 이름만 같은 것은 아니다). 한 낱말로 통하는 외국 선수 몇은 그 낱말로 본다. 아주 드물게 멀쩡한 이름도 걸린다(0.1%) */
export function inAvoid(text) {
  const form = normalizeName(text);
  if (form.length < 2 || !AVOID.m) return false;
  const b = avoidBits();
  return avoidSlots(form, AVOID.m, AVOID.k).every((v) => (b[Math.floor(v / 6)] >> (v % 6)) & 1);
}

/** 한 사람의 이름에서 필터에 넣을 꼴들: 성과 이름을 다 쓴 것만 (한글, 게임의 로마자, 흔한 로마자, 이름이 앞인 것) */
export function avoidForms(ko, romans = []) {
  const out = new Set();
  const add = (s) => { const f = normalizeName(s); if (f.length >= 2) out.add(f); };
  const sp = splitName(ko);
  add(ko);
  add(romanize(ko));
  if (sp.family) add(romanize(sp.given, false) + FAMILY.get(sp.family));
  for (const r of romans) {
    const words = r.split(' ').filter(Boolean);
    if (words.length < 2) continue;
    add(words.join(''));
    add(words.slice(1).join('') + words[0]);
  }
  return [...out];
}

// ── 검사 (3.2) ────────────────────────────────────────────────────────────────

let ksSet = null;
/** UI 글꼴이 가진 한글 2,350자 (드문 음절은 ui/rarefont.js 가 따로 받는다). 해독기가 없으면 null (그때는 모든 한글을 받는다) */
function fontHangul() {
  if (ksSet) return ksSet;
  try {
    const dec = new TextDecoder('euc-kr');
    const s = new Set();
    for (let a = 0xB0; a <= 0xC8; a++) for (let z = 0xA1; z <= 0xFE; z++) s.add(dec.decode(new Uint8Array([a, z])));
    ksSet = s;
  } catch { return null; }
  return ksSet;
}

const bad = (code, name, soft = false) => ({ ok: false, code, soft, name });

function hasBadWord(form) {
  return BAD_KO.some((w) => form.includes(w)) || BAD_EN.some((w) => form.includes(w));
}

/** 글자판이 한 글자를 받아도 되는가 (없는 글자는 입력 때 막는다) */
export function charOk(ch) {
  if (isHangul(ch)) { const s = fontHangul(); return !s || s.has(ch); }
  return /^[A-Za-z ]$/.test(ch);
}

/**
 * 화면 이름 검사. code: empty · chars · mixed · short · long · word · hero · real.
 * soft = true 는 한 번 알리고 다시 확인하면 받아 주는 것(실존 선수와 같은 이름).
 */
export function checkName(text) {
  const name = String(text || '').normalize('NFC').replace(/\s+/g, ' ').trim();
  if (!name) return bad('empty', name);
  const chars = Array.from(name);
  if (!chars.every(charOk)) return bad('chars', name);
  const letters = chars.filter((ch) => !SEP.test(ch));
  const seps = chars.length - letters.length;
  if (!letters.length) return bad('empty', name);
  if (seps > 1 || SEP.test(chars[0]) || SEP.test(chars[chars.length - 1])) return bad('chars', name);
  const ko = letters.filter(isHangul).length;
  if (ko && ko !== letters.length) return bad('mixed', name);
  if (letters.length > (ko ? LEN.ko : LEN.en)) return bad('long', name);
  if (!ko && letters.length < LEN.enMin) return bad('short', name);
  const form = normalizeName(name);
  if (hasBadWord(form)) return bad('word', name);
  if (dataReady() && listHeroes().some((h) => normalizeName(h.name) === form)) return bad('hero', name);
  if (inAvoid(name)) return bad('real', name, true);
  return { ok: true, code: null, soft: false, name };
}

/** 등 이름 검사 (로마자 대문자 1–10자, 띄어쓰기 1번) */
export function checkBackName(text) {
  const name = String(text || '').toUpperCase().replace(/\s+/g, ' ').trim();
  if (!name) return bad('empty', name);
  if (!/^[A-Z]+( [A-Z]+)?$/.test(name)) return bad('back', name);
  if (name.replace(' ', '').length > BACK_MAX) return bad('backLong', name);
  if (hasBadWord(normalizeName(name))) return bad('word', name);
  if (inAvoid(name)) return bad('real', name, true);
  return { ok: true, code: null, soft: false, name };
}

// ── 만들기 (8.3) ───────────────────────────────────────────────────────────────

const GIVEN = { young: KO.given.young.split(' '), senior: KO.given.senior.split(' ') };
const WEIGHTS = KO.family.map((f) => f[2]);

function compose(fam, given) {
  const name = fam[0] + given;
  const back = romanize(given.length > 1 ? given : name, given.length < 2);
  return { name, nameEn: back.length <= BACK_MAX ? back : fam[1] };
}

const clean = (n) => !inAvoid(n.name) && !inAvoid(romanize(n.name)) && !inAvoid(n.nameEn) && !hasBadWord(n.name) && checkHero(n.name);
function checkHero(name) { return !dataReady() || !listHeroes().some((h) => h.name === name); }

/** 이 풀에서 이름을 지을 수 있는가 (CA1 은 한국 풀 하나) */
export function hasPool(id) { return Object.prototype.hasOwnProperty.call(POOLS, id); }

/**
 * 이름 하나. r = 난수 상태, senior = 어른 이름 묶음에서 뽑을 비율, taken = 이미 쓴 이름(Set).
 * 회피 목록에 걸리면 다시 뽑는다(8번까지, 그래도 걸리면 풀을 차례로 훑어 깨끗한 것). tries = 다시 뽑은 수
 */
export function genName(r, { senior = 0, taken = null } = {}) {
  let n = null;
  for (let tries = 0; tries <= CB.gen.redraw; tries++) {
    const list = rand(r) < senior ? GIVEN.senior : GIVEN.young;
    n = compose(KO.family[weighted(r, WEIGHTS)], list[Math.floor(rand(r) * list.length)]);
    if (clean(n) && !(taken && taken.has(n.name))) return { ...n, tries };
  }
  const from = Math.floor(rand(r) * GIVEN.young.length);
  for (let i = 0; i < GIVEN.young.length; i++) {
    n = compose(KO.family[i % KO.family.length], GIVEN.young[(from + i) % GIVEN.young.length]);
    if (clean(n) && !(taken && taken.has(n.name))) break;
  }
  return { ...n, tries: CB.gen.redraw + 1 };
}
