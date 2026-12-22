// tools/career/harness_node.js — bot.mjs 를 브라우저에서 그대로 쓰기 위한 node:path · node:url 의 아주 작은 대역 (harness.html 의 importmap).
// 경로 대신 주소를 다룬다. bot.mjs 가 부르는 것만 있다.
export const fileURLToPath = (url) => String(url);
export const pathToFileURL = (p) => ({ href: String(p) });
export default {
  dirname: (p) => String(p).replace(/\/[^/]*$/, ''),
  resolve: (a, b) => new URL(b + '/', a + '/').href.replace(/\/$/, ''),
  join: (a, b) => `${a}/${b}`,
};
