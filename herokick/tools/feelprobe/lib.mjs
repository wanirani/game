// tools/feelprobe/lib.mjs — feelprobe 공용: 기준값 읽기, 판정, 보고서(report.json · report.txt) 쓰기.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

export const HERE = path.dirname(fileURLToPath(import.meta.url));
export const ROOT = path.resolve(HERE, '../..');
export const THRESHOLDS = JSON.parse(fs.readFileSync(path.join(HERE, 'thresholds.json'), 'utf8'));

/** 값이 범위 안인가. range = [min, max], null 은 제한 없음. */
export function inRange(v, r) {
  if (!r) return true;
  const [lo, hi] = r;
  if (lo != null && v < lo - 1e-9) return false;
  if (hi != null && v > hi + 1e-9) return false;
  return true;
}

export function fmtRange(r) {
  if (!r) return '—';
  const [lo, hi] = r;
  const f = (x) => (Math.abs(x) < 1 && x !== 0 ? (+x.toFixed(3)).toString() : (+x.toFixed(2)).toString());
  if (lo != null && hi != null) return lo === hi ? `= ${f(lo)}` : `${f(lo)}–${f(hi)}`;
  if (lo != null) return `≥${f(lo)}`;
  if (hi != null) return `≤${f(hi)}`;
  return '—';
}

/** 하나의 지표 결과. na 가 있으면 status = 'n/a — needs <na>'. */
export function judge(id, def, value, extra = {}) {
  const r = { id, label: def.label, unit: def.unit, ref: def.ref, value: null, pass: def.pass || null, warn: def.warn || null, passText: fmtRange(def.pass), status: 'PASS', ...extra };
  if (extra.na) { r.status = 'n/a — needs ' + extra.na; return r; }
  if (value == null || (typeof value === 'number' && !Number.isFinite(value))) { r.status = 'n/a — needs ' + (extra.needs || 'data (표본 0)'); return r; }
  r.value = typeof value === 'number' ? +value.toFixed(4) : value;
  if (inRange(value, def.pass)) r.status = 'PASS';
  else if (def.warn && inRange(value, def.warn)) r.status = 'WARN';
  else r.status = 'FAIL';
  return r;
}

/** 직접 상태를 정하는 지표 (browser R3 같은 복합 판정). */
export function custom(id, label, value, passText, status, extra = {}) {
  return { id, label, value, passText, status, ...extra };
}

export const q = (arr, p) => {
  if (!arr || !arr.length) return NaN;
  const a = arr.slice().sort((x, y) => x - y);
  return a[Math.min(a.length - 1, Math.floor(p * a.length))];
};
export const mean = (arr) => (arr && arr.length ? arr.reduce((s, v) => s + v, 0) / arr.length : NaN);

/** 시간 가중 p50: 흐름 시간의 절반이 이 길이 이상의 구간에 있다. */
export function timeWeightedP50(runs) {
  if (!runs.length) return NaN;
  const a = runs.slice().sort((x, y) => x - y);
  const total = a.reduce((s, v) => s + v, 0);
  let acc = 0;
  for (const v of a) { acc += v; if (acc >= total / 2) return v; }
  return a[a.length - 1];
}

export function fmtVal(v, unit) {
  if (v == null) return '—';
  if (typeof v !== 'number') return String(v);
  if (unit === 'ratio') return (v * 100).toFixed(1) + '%';
  return (+v.toFixed(2)).toString();
}

function pad(s, n) {
  s = String(s);
  // 한글은 두 칸으로 센다
  let w = 0; for (const ch of s) w += /[\u1100-\u11ff\u3130-\u318f\uac00-\ud7a3\u2014\u2013\u00b1]/.test(ch) ? (/[\u2014\u2013\u00b1]/.test(ch) ? 1 : 2) : 1;
  return s + ' '.repeat(Math.max(0, n - w));
}

function passTextOf(m) {
  if (m.passText) return m.unit === 'ratio' && m.pass ? fmtRange(m.pass.map((x) => (x == null ? null : x * 100))) + '%' : m.passText;
  return '—';
}

export function textTable(title, metrics) {
  const lines = [`## ${title}`, ''];
  const wid = Math.max(14, ...metrics.map((m) => String(m.id).length + 2));
  const wv = Math.min(44, Math.max(16, ...metrics.map((m) => String(fmtVal(m.value, m.unit)).length + 8)));
  const wp = Math.min(44, Math.max(18, ...metrics.map((m) => String(passTextOf(m)).length + 2)));
  lines.push(pad('지표', wid) + pad('값', wv) + pad('PASS', wp) + pad('상태', 12) + '설명');
  for (const m of metrics) {
    const st = m.status.startsWith('n/a') ? 'n/a' : m.status;
    const na = m.status.startsWith('n/a') ? '  (' + m.status + ')' : '';
    lines.push(pad(m.id, wid) + pad(fmtVal(m.value, m.unit) + (m.unit && m.unit !== 'ratio' && m.value != null && typeof m.value === 'number' ? ' ' + m.unit : ''), wv) + pad(passTextOf(m), wp) + pad(st, 12) + (m.label || '') + na + (m.note ? '  [' + m.note + ']' : ''));
  }
  return lines.join('\n');
}

export function counts(metrics) {
  const c = { PASS: 0, WARN: 0, FAIL: 0, na: 0 };
  for (const m of metrics) { if (m.status === 'PASS') c.PASS++; else if (m.status === 'WARN') c.WARN++; else if (m.status === 'FAIL') c.FAIL++; else c.na++; }
  return c;
}

/** sections = [{ mode, title, metrics, detail, seconds }] → out 폴더에 report.json · report.txt. 반환: FAIL 수 */
export function writeReport(out, sections, meta = {}) {
  fs.mkdirSync(out, { recursive: true });
  const all = sections.flatMap((s) => s.metrics);
  const c = counts(all);
  const json = { tool: 'feelprobe', when: new Date().toISOString(), ...meta, counts: c, sections };
  fs.writeFileSync(path.join(out, 'report.json'), JSON.stringify(json, null, 1));
  const txt = [`# feelprobe 보고서 — ${json.when}`, `PASS ${c.PASS} · WARN ${c.WARN} · FAIL ${c.FAIL} · n/a ${c.na}`, ''];
  for (const s of sections) {
    txt.push(textTable(`${s.title}  (${s.seconds != null ? s.seconds.toFixed(0) + '초' : ''})`, s.metrics));
    if (s.notes && s.notes.length) { txt.push(''); for (const n of s.notes) txt.push('- ' + n); }
    txt.push('');
  }
  fs.writeFileSync(path.join(out, 'report.txt'), txt.join('\n'));
  return c.FAIL;
}

export function parseArgs(argv) {
  const o = { _: [] };
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (a.startsWith('--')) {
      const k = a.slice(2);
      const nxt = argv[i + 1];
      if (nxt == null || nxt.startsWith('--')) o[k] = true; else { o[k] = nxt; i++; }
    } else o._.push(a);
  }
  return o;
}
