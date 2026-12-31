// src/core/store_code.js — 저장 문서의 겉봉 · 확인 값 · 글자 코드 (docs/CAREER_SPEC.md 13.2 · 13.4 · 13.6). 담당 core.
//# allFunctionsCalledOnLoad
//
// 문서 = { fmt, v, rev, updatedAt, sum, … 내용 }. sum 은 내용(rev · updatedAt · sum 을 뺀 나머지)의 FNV-1a 32 해시다.
// 열쇠를 가나다순으로 세운 글자로 재므로, 저장소가 열쇠 순서를 바꿔 돌려줘도 값이 같다.
//
// 글자 코드 = HK1.<문서 id>.<base64url(JSON)>.<확인 값 8자>. 줄바꿈 · 빈칸이 끼어도 읽는다. 내보낸 JSON 파일의 글도 받는다.

import { hashSeed } from './rng.js';

/** 정해진 문서 id (13.1). 칸마다의 백업 'career.N.bak' 과 불러오기 전의 선수 'career.N.old' 는 목록에 넣지 않는다 */
export const DOC_IDS = Object.freeze(['profile', 'career.1', 'career.2', 'career.3', 'league', 'cup', 'worldcup', 'edit']);
const DOC_ID = /^(profile|league|cup|worldcup|edit|perf|career\.[123](\.bak|\.old)?)$/;
const CODE_HEAD = 'HK1';
const CODE = /^HK1\.([a-z0-9.]+)\.([A-Za-z0-9_-]+)\.([0-9a-f]{8})$/;
const ENVELOPE = ['rev', 'updatedAt', 'sum'];

export const isDocId = (id) => typeof id === 'string' && DOC_ID.test(id);
/** 'career.2.bak' → 'career' */
export const kindOf = (id) => id.split('.')[0];
export const fmtOf = (id) => 'herokick-' + kindOf(id);
export const isObj = (v) => v !== null && typeof v === 'object' && !Array.isArray(v);

/** JSON 으로 한 번 오간 사본 (함수 · undefined 는 사라진다) */
export const plain = (v) => JSON.parse(JSON.stringify(v));

/** 열쇠를 차례로 세운 JSON 글 */
export function canonical(v) {
  if (Array.isArray(v)) return '[' + v.map((x) => (x === undefined ? 'null' : canonical(x))).join(',') + ']';
  if (isObj(v)) return '{' + Object.keys(v).filter((k) => v[k] !== undefined).sort().map((k) => JSON.stringify(k) + ':' + canonical(v[k])).join(',') + '}';
  return JSON.stringify(v);
}

const hex8 = (n) => (n >>> 0).toString(16).padStart(8, '0');

export function sumOf(doc) {
  const body = {};
  for (const k of Object.keys(doc)) if (!ENVELOPE.includes(k)) body[k] = doc[k];
  return hex8(hashSeed(canonical(body)));
}

/** 내용에 겉봉을 씌운 새 문서 */
export function seal(docId, doc, version, rev, updatedAt) {
  const out = { ...doc, fmt: fmtOf(docId), v: Number.isInteger(doc.v) ? doc.v : version, rev, updatedAt };
  out.sum = sumOf(out);
  return out;
}

/** 문서가 성한가 → null | 'shape' | 'sum' */
export function faultOf(docId, doc) {
  if (!isObj(doc) || doc.fmt !== fmtOf(docId) || !Number.isInteger(doc.v) || doc.v < 1 || !Number.isInteger(doc.rev) || doc.rev < 0) return 'shape';
  return doc.sum === sumOf(doc) ? null : 'sum';
}

// ── 글자 코드 ─────────────────────────────────────────────────────────────────

function toB64(text) {
  const bytes = new TextEncoder().encode(text);
  let bin = '';
  for (let i = 0; i < bytes.length; i += 4096) bin += String.fromCharCode(...bytes.subarray(i, i + 4096));
  return btoa(bin).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

function fromB64(b64) {
  const bin = atob(b64.replace(/-/g, '+').replace(/_/g, '/'));
  const bytes = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
  return new TextDecoder('utf-8', { fatal: true }).decode(bytes);
}

const codeSum = (id, body) => hex8(hashSeed(id + '.' + body));
/** 물려받는 칸을 건드리는 열쇠는 읽을 때 버린다 (남이 만든 코드) */
const parseSafe = (text) => JSON.parse(text, (k, v) => (k === '__proto__' || k === 'constructor' || k === 'prototype' ? undefined : v));

export function encodeText(docId, doc) {
  const body = toB64(JSON.stringify(doc));
  return `${CODE_HEAD}.${docId}.${body}.${codeSum(docId, body)}`;
}

/**
 * 글자 코드 또는 JSON 파일의 글 → { ok, docId, doc, err }.
 * err: 'empty' 빈 글 · 'format' 우리 코드가 아님 · 'cut' 앞은 맞는데 뒤가 잘림 · 'sum' 글자가 바뀜 · 'shape' 모양이 다름
 */
export function decodeText(text) {
  const no = (err) => ({ ok: false, docId: null, doc: null, err });
  const raw = typeof text === 'string' ? text.trim() : '';
  if (!raw) return no('empty');
  let docId = null;
  let doc = null;
  if (raw[0] === '{') {
    try { doc = parseSafe(raw); } catch { return no('cut'); }
    if (!isObj(doc) || typeof doc.fmt !== 'string' || !doc.fmt.startsWith('herokick-')) return no('format');
    const kind = doc.fmt.slice(9);
    docId = kind === 'career' ? 'career.1' : kind;
  } else {
    const code = raw.replace(/[\s\u200B-\u200D\uFEFF]+/g, '');
    if (!code.startsWith(CODE_HEAD + '.')) return no('format');
    const m = CODE.exec(code);
    if (!m) return no('cut');
    docId = m[1];
    if (codeSum(docId, m[2]) !== m[3]) return no('sum');
    try { doc = parseSafe(fromB64(m[2])); } catch { return no('sum'); }
  }
  if (!isDocId(docId)) return no('format');
  const fault = faultOf(docId, doc);
  return fault ? no(fault) : { ok: true, docId, doc, err: null };
}
