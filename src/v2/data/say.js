// A name filled into a Korean sentence with the particle its last syllable asks for (2026-12-24). Pure: no imports.
//   fill('{name}{을} 얻었습니다.', { name: '길종' })         -> '길종을 얻었습니다.'
//   fill('「{title}」{이} 적혔습니다.', { title: '일곱 수녀' }) -> '「일곱 수녀」가 적혔습니다.'
// THE VOICE OF THE SCREEN (docs/v2/DATA_FORMAT.md 7): what the game says to the player - lessons, notices, cards, refusals, the lines of the shop, the bag and the map - is one or
// two whole sentences in 합니다체. What belongs to the tale - talks, the entries of the chronicle, what is written about a thing, titles, banners, the goal under the section
// name - keeps the voice of the book (한다체). Buttons are a bare verb (「쉰다」, 「맡긴다」).
const PAIR = { 을: ['을', '를'], 이: ['이', '가'], 은: ['은', '는'], 과: ['과', '와'] };

/** does the word end in a closed syllable? Marks after it are passed over; a digit counts as it is read */
export function closed(word) {
  const s = String(word ?? '').replace(/[^0-9A-Za-z\uac00-\ud7a3]+$/, ''), c = s.charCodeAt(s.length - 1);
  if (c >= 0xac00 && c <= 0xd7a3) return (c - 0xac00) % 28 !== 0;
  return c >= 48 && c <= 57 && '013678'.includes(s[s.length - 1]);
}

/** the name of a thing with its number: 「조종」 · 「조종 4개」 */
export function many(o) { return o.n > 1 ? `${o.name ?? ''} ${o.n}개` : o.name ?? ''; }

export function fill(t, v) {
  let last = '';
  return String(t ?? '').replace(/\{(?:([a-z]+)|([을이은과]))\}/g, (m, k, j) => (k !== undefined ? (last = String(v[k] ?? '')) : PAIR[j][closed(last) ? 0 : 1]));
}
