// src/ui/rarefont.js — 사람이 지은 이름의 드문 음절. 담당 ui.
//# allFunctionsCalledOnLoad
// 화면 글꼴 두 벌(css/fonts.css)은 게임의 글자에 나오는 음절만 가진다. 이름 글자판은 한글 2,350자를 받으므로 거기 없는 음절이 이름에 있으면
// 나머지 음절만 든 글꼴(assets/fonts/cut-*-more.woff2)을 같은 이름으로 더해 받는다. 그런 이름이 없으면 아무것도 받지 않는다.
// RARE 는 tools/pipeline/menu_fonts.py 가 적는다 (한 음절에 한 비트, 차례는 KS X 1001).

const RARE = 'aGDzvg/i5qUIDw7x9f8euM76gWAVExn/19l3I6DfD7j7WTFShiYg1DF5stEslff/qu098LSkBKPpSwXJ84PBQwZYd4NQOvj4gz/7k98Oqng/gOtsCMBDcID/e/j/wwsMABKox0MRvkZS//fAO/79QRVCgPVHgftABqT/keF7Ty4luOq+ufHegqf+VCo6348ahCzXSfF9zx+I/h1NCSChRh0PB+///R/GsYGD9KPDAYGBggl6oYEeX58PBlm/D1xJvweBoAyi/wGQ94Yk/3+Hg/oHQwHc83f+z+//+b7pAgDdD8heR3P/AOz/fCjA+z9KuqZBPG/3+78YCDK+w+3vgf6TXfJRfzAxwTd9eJyDv0ft/8PwEFykRReKSwp9rsf+n9uHObww';
const FACES = [['HK Title', 'cut-black-more'], ['HK UI', 'cut-text-more']];

let rare = null;
function rareSet() {
  if (rare) return rare;
  rare = new Set();
  try {
    const bits = atob(RARE);
    const dec = new TextDecoder('euc-kr');
    for (let i = 0; i < bits.length * 8; i++) {
      if (bits.charCodeAt(i >> 3) & (1 << (i & 7))) rare.add(dec.decode(new Uint8Array([0xB0 + Math.floor(i / 94), 0xA1 + (i % 94)])));
    }
  } catch { /* 해독기가 없으면 시스템 글꼴로 넘어간다 */ }
  return rare;
}

/** 이 글에 화면 글꼴에 없는 한글이 있는가 */
export const isRare = (text) => [...String(text || '')].some((c) => c >= '\uAC00' && c <= '\uD7A3' && rareSet().has(c));

let job = null;
/** 이 글(이름)을 그리기 전에 기다린다 → Promise. 드문 음절이 없으면 바로 풀린다. 못 받아도 던지지 않는다 (시스템 글꼴로 보인다) */
export function rareFont(ctx, text) {
  if (!isRare(text) || typeof FontFace !== 'function' || typeof document === 'undefined') return Promise.resolve(false);
  if (job) return job;
  const A = ctx && ctx.assets;
  job = Promise.all(FACES.map(async ([family, file]) => {
    const path = `fonts/${file}.woff2`;
    if (!A || A.has(path) === false) return;
    const f = new FontFace(family, `url("${await A.locate(path)}")`);
    await f.load();
    document.fonts.add(f);
  })).then(() => true, () => { job = null; return false; });
  return job;
}
