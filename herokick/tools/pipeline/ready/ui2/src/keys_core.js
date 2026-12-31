// 게임의 src/ui/career_keys.js 에서 그대로 옮긴 조합 규칙 (견본용)
const KEYS = (() => { const LEAD = 'ㄱㄲㄴㄷㄸㄹㅁㅂㅃㅅㅆㅇㅈㅉㅊㅋㅌㅍㅎ';
const VOW = 'ㅏㅐㅑㅒㅓㅔㅕㅖㅗㅘㅙㅚㅛㅜㅝㅞㅟㅠㅡㅢㅣ';
const TAIL = ['', 'ㄱ', 'ㄲ', 'ㄳ', 'ㄴ', 'ㄵ', 'ㄶ', 'ㄷ', 'ㄹ', 'ㄺ', 'ㄻ', 'ㄼ', 'ㄽ', 'ㄾ', 'ㄿ', 'ㅀ', 'ㅁ', 'ㅂ', 'ㅄ', 'ㅅ', 'ㅆ', 'ㅇ', 'ㅈ', 'ㅊ', 'ㅋ', 'ㅌ', 'ㅍ', 'ㅎ'];
const JOIN = {
  ㅗㅏ: 'ㅘ', ㅗㅐ: 'ㅙ', ㅗㅣ: 'ㅚ', ㅜㅓ: 'ㅝ', ㅜㅔ: 'ㅞ', ㅜㅣ: 'ㅟ', ㅡㅣ: 'ㅢ', ㅏㅣ: 'ㅐ', ㅓㅣ: 'ㅔ', ㅑㅣ: 'ㅒ', ㅕㅣ: 'ㅖ',
  ㄱㅅ: 'ㄳ', ㄴㅈ: 'ㄵ', ㄴㅎ: 'ㄶ', ㄹㄱ: 'ㄺ', ㄹㅁ: 'ㄻ', ㄹㅂ: 'ㄼ', ㄹㅅ: 'ㄽ', ㄹㅌ: 'ㄾ', ㄹㅍ: 'ㄿ', ㄹㅎ: 'ㅀ', ㅂㅅ: 'ㅄ',
};
const SPLIT = Object.fromEntries(Object.entries(JOIN).map(([k, v]) => [v, [k[0], k[1]]]));
const syl = (l, v, tl) => String.fromCharCode(0xac00 + LEAD.indexOf(l) * 588 + VOW.indexOf(v) * 28 + TAIL.indexOf(tl));
const isV = (c) => VOW.includes(c);
const isC = (c) => LEAD.includes(c);

/** 낱자 목록 → 글자. 낱자가 아닌 것(빈칸 · 영문)은 그대로. fits(글자) = 쓸 수 있는 음절인가: 겹받침이 쓸 수 없는 글자(갌 …)를 만들면 붙이지 않고 다음 글자로 넘긴다 */
function compose(list, fits = null) {
  let out = '';
  let l = '', v = '', tl = '';
  const flush = () => {
    if (l && v) out += syl(l, v, tl);
    else out += l + v;
    l = ''; v = ''; tl = '';
  };
  for (const c of list) {
    if (isV(c)) {
      if (tl) {                                    // 받침이 다음 글자의 첫소리로 넘어간다 (겹받침이면 뒤 것만)
        const two = SPLIT[tl];
        const next = two ? two[1] : tl;
        tl = two ? two[0] : '';
        flush();
        l = next; v = c;
      } else if (v && JOIN[v + c]) v = JOIN[v + c];
      else if (l && !v) v = c;
      else { flush(); v = c; }
    } else if (isC(c)) {
      if (!l && !v) l = c;
      else if (l && v && !tl && TAIL.includes(c)) tl = c;
      else if (tl && JOIN[tl + c] && (!fits || fits(syl(l, v, JOIN[tl + c])))) tl = JOIN[tl + c];
      else { flush(); l = c; }
    } else { flush(); out += c; }
  }
  flush();
  return out;
}

const KO = ['ㅂㅈㄷㄱㅅㅛㅕㅑㅐㅔ', 'ㅁㄴㅇㄹㅎㅗㅓㅏㅣ', 'ㅋㅌㅊㅍㅠㅜㅡ'];
const KO2 = { ㅂ: 'ㅃ', ㅈ: 'ㅉ', ㄷ: 'ㄸ', ㄱ: 'ㄲ', ㅅ: 'ㅆ', ㅐ: 'ㅒ', ㅔ: 'ㅖ' };
const EN = ['QWERTYUIOP', 'ASDFGHJKL', 'ZXCVBNM'];
return { compose, KO, KO2, EN }; })();
