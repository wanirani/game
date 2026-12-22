// tools/career/harness_node.js — bot.mjs 를 브라우저에서 그대로 쓰기 위한 node:path · node:url · node:fs 의 아주 작은 대역 (harness.html 의 importmap).
// 경로 대신 주소를 다룬다. bot.mjs 가 부르는 것만 있다. 파일은 없다고 답한다: 시험대의 경기는 잰 값(measured.json)이 아니라 결과 모델(한 판 2.4골)로 돈다.
export const fileURLToPath = (url) => String(url);
export const pathToFileURL = (p) => ({ href: String(p) });
export default {
  dirname: (p) => String(p).replace(/\/[^/]*$/, ''),
  resolve: (a, b) => new URL(b + '/', a + '/').href.replace(/\/$/, ''),
  join: (a, b) => `${a}/${b}`,
  existsSync: () => false,
  readFileSync: () => { throw new Error('harness: no files'); },
};
