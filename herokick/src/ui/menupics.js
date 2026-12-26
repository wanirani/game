// src/ui/menupics.js — 메뉴의 그림: 어느 파일을 쓰는가, 얼굴이 어디 있는가, 언제 미리 받는가 (docs/UI_KIT.md 6장). 담당 ui. 타이틀 뒤에 받는다.
//# allFunctionsCalledOnLoad
// 그림은 assets/ui/menu/ 에 있다: key_<곳>(화면 바탕) · night_<팀>(팀 색의 밤 경기장) · duo/<영웅>(팀 두 색의 얼굴) · gray/<영웅>(흑백, 메인의 여섯만) ·
// big/<영웅>(큰 그림, 아래의 열셋만) · ball · logo · shirt. 큰 그림이 없는 영웅은 같은 구도의 컷인(assets/cutins/<영웅>.webp)을 쓴다.

const M = 'ui/menu/';
/** 큰 그림을 가진 영웅 (주장 여덟 + 메인 · 설정 · 조작법에 서는 다섯). 나머지는 컷인 */
export const BIG = Object.freeze(['yi_sunsin', 'miyamoto_musashi', 'guan_yu', 'napoleon', 'king_arthur', 'julius_caesar', 'alexander', 'ramesses_ii', 'hua_mulan', 'elizabeth_i', 'leonardo_da_vinci', 'zhuge_liang', 'jeanne_darc']);
/** 메인 메뉴의 모드마다 서는 영웅 */
export const MAIN_HEROES = Object.freeze({ quick: 'yi_sunsin', career: 'hua_mulan', cup: 'julius_caesar', dream: 'alexander', practice: 'miyamoto_musashi', watch: 'elizabeth_i' });

/** 팀 → [판의 색, 그 위의 글자색]. 데이터의 팀 색보다 진하고 서로 덜 닮게 골랐다 (SPEC 2장) */
export const SLAB = Object.freeze({
  kor: ['#d6182c', '#fff'], jpn: ['#5a35e0', '#fff'], chn: ['#f2a900', '#0b0c10'], fra: ['#1c5ae6', '#fff'], eng: ['#d6277f', '#fff'],
  ita: ['#8f2fd0', '#fff'], gre: ['#0db4d0', '#0b0c10'], egy: ['#f2620f', '#0b0c10'], dream: ['#ffffff', '#0b0c10'],
});

const FOCUS_DEFAULT = [0.64, 0.33];
const FOCUS_OWN = { julius_caesar: [0.755, 0.3] };   // 메뉴에서만 다른 눈길 자리
let focus = {};

/** 영웅 그림에서 얼굴이 있는 자리 [가로, 세로] (0 … 1) */
export const focusOf = (id) => FOCUS_OWN[id] || focus[`cutins/${id}.webp`] || FOCUS_DEFAULT;

/** 얼굴 자리 표를 받는다 (한 번) */
export async function loadFocus(ctx) {
  try { if (ctx.assets && ctx.assets.has('cutins/focus.json') !== false) focus = (await ctx.assets.json('cutins/focus.json')) || {}; } catch { focus = {}; }
}

/** assets/ 아래의 길. 없는 것으로 알려진 그림이면 '' (에셋 없이 돌리는 시험) */
export const src = (ctx, path) => (ctx.assets && ctx.assets.has(path) !== false ? ctx.assets.url(path) : '');
/** 화면 바탕: 'night' 같은 이름이면 메뉴의 바탕 그림, '/' 가 든 것은 assets/ 아래의 길 그대로 */
export const groundPath = (name) => (name.includes('/') ? name : `${M}key_${name}.webp`);
export const nightPath = (team) => `${M}night_${SLAB[team] ? team : 'dream'}.webp`;
export const bigPath = (id) => (BIG.includes(id) ? `${M}big/${id}.webp` : `cutins/${id}.webp`);
export const duoPath = (id) => `${M}duo/${id}.webp`;
export const grayPath = (id) => `${M}gray/${id}.webp`;
export const menuPath = (name) => M + name;

// ── 미리 받기 ─────────────────────────────────────────────────────────────────

const got = new Map();                     // 길 → { img, ready: Promise<bool>, ok }

/** 그림 하나를 받아 풀어 둔다 → Promise<bool>. 두 번 불러도 한 번만 받는다. 못 받아도 던지지 않는다 */
export function fetchPic(ctx, path) {
  let g = got.get(path);
  if (g) return g.ready;
  if (!ctx.assets || ctx.assets.has(path) === false || typeof Image === 'undefined') return Promise.resolve(false);
  const img = new Image();
  img.decoding = 'async';
  g = { img, ok: false, ready: null };
  g.ready = new Promise((res) => {
    img.onload = () => { const end = () => { g.ok = true; res(true); }; if (img.decode) img.decode().then(end, end); else end(); };
    img.onerror = () => { got.delete(path); res(false); };
  });
  got.set(path, g);
  ctx.assets.locate(path).then((url) => { img.src = url; }, img.onerror);
  return g.ready;
}
/** fetchPic 이 받아 둔 그림 그대로 (캔버스에 그릴 때). 아직이거나 못 받았으면 null */
export const picOf = (path) => (hasPic(path) ? got.get(path).img : null);
/** 이미 받아 둔 그림인가 */
export const hasPic = (path) => !!(got.get(path) && got.get(path).ok);

/** 캔버스에 오려 그리는 그림들: <img> 가 아니라 바이트로 미리 받는다 (fetchBits 가 푼다) */
const CUT = new Set([`${M}faces.webp`, `${M}shirt.webp`]);
const take = (ctx, path) => (CUT.has(path) && typeof createImageBitmap === 'function' && ctx.assets && ctx.assets.has(path) !== false ? ctx.assets.buffer(path).then(() => ctx.assets.stow(path)) : fetchPic(ctx, path));
/**
 * 캔버스에 그릴 그림 → Promise<ImageBitmap | HTMLImageElement | null>. <img> 는 미리 풀어 두어도 캔버스에 그리는 그 순간에 화면의 실에서 다시 푼다(느린 기기에서 한 장에 30~70 ms).
 * 바이트에서 만든 비트맵은 다른 실에서 풀린다. 다 쓴 쪽이 close() 한다. 만들지 못하면 예전처럼 <img> 다
 */
export async function fetchBits(ctx, path) {
  const A = ctx.assets;
  if (A && A.has(path) !== false && typeof createImageBitmap === 'function') {
    try {
      const raw = await A.buffer(path);
      if (raw) { const bits = await createImageBitmap(new Blob([raw], { type: 'image/webp' })); A.stow(path); return bits; }
    } catch { /* 아래의 <img> 로 */ }
  }
  return (await fetchPic(ctx, path)) ? picOf(path) : null;
}

const teamOf = (ctx, hero) => { try { return ctx.data.getHero(hero).team; } catch { return null; } };

/** 메인 메뉴의 첫 그림 묶음: 타이틀이 누름을 받기 시작한 뒤에 */
export function warmMain(ctx) {
  const h = Object.values(MAIN_HEROES);
  return Promise.all([groundPath('night'), nightPath(teamOf(ctx, h[0]) || 'kor'), bigPath(h[0]), menuPath('logo.webp'), menuPath('ball.webp'), ...h.map(grayPath)].map((p) => fetchPic(ctx, p)));
}

let idle = null;
const REST_MS = 2500;                      // 메인 메뉴가 뜨고 이만큼은 받지 않는다: 메뉴의 음악과 첫 그림에 회선을 비워 준다
/** 모드에서 처음 만나는 바탕과 그림 (빠른 대전의 첫 화면은 두 팀의 그림이고, 바탕은 불러오는 화면의 것이다) */
const MODE_PICS = { quick: ['tunnel'], career: ['dawn', 'locker', 'town', `${M}shirt.webp`], practice: ['training'], dream: [`${M}faces.webp`] };
const picsOf = (id) => (MODE_PICS[id] || []).map(groundPath);

/** 메인 메뉴에서 그 줄을 골랐다: 누르기 전에 그 영웅과 첫 화면의 바탕부터 */
export const warmHero = (ctx, id) => Promise.all([bigPath(MAIN_HEROES[id]), nightPath(teamOf(ctx, MAIN_HEROES[id])), ...picsOf(id)].map((p) => take(ctx, p)));

/**
 * 메뉴에서 쉬는 동안 나머지를 하나씩 이어서 받는다: 지난번에 고른 두 팀(빠른 대전의 첫 화면) → 줄마다 그 영웅과 바탕 · 그 모드의 모듈(warm). alive() 가 거짓인 동안(경기 중)은 쉰다.
 * 메인 메뉴가 뜬 뒤에 부른다. 두 번 불러도 한 줄로만 받는다. 다른 바탕은 그 화면이 스스로 받는다
 */
export function warmIdle(ctx, alive = () => true, warm = null) {
  if (idle) return idle;
  const last = (ctx.save && ctx.save.get('last', null)) || {}, teams = [last.home || 'kor', last.away || 'fra'];
  const jobs = [...teams.flatMap((id) => teamPics(ctx, id)).concat(picsOf('quick')).map((p) => () => fetchPic(ctx, p)), ...Object.keys(MAIN_HEROES).slice(1).flatMap((id) => [() => (warm ? warm(id) : null), () => warmHero(ctx, id)])];
  idle = (async () => {
    await new Promise((r) => setTimeout(r, REST_MS));
    for (const job of jobs) {
      while (!alive()) await new Promise((r) => setTimeout(r, 1500));
      await job();
    }
  })();
  return idle;
}

/** 팀 하나의 그림 길: 밤 바탕 · 주장의 큰 그림 · 다섯 얼굴 */
export function teamPics(ctx, id) {
  let team = null;
  try { team = ctx.data.getTeam(id); } catch { return []; }
  return [nightPath(id), bigPath(team.captain), ...team.lineup.filter((h) => h !== team.captain).map(duoPath)];
}
/** 팀 고르기: 고른 팀을 먼저, 이웃을 그다음에 받는다 */
export function warmTeams(ctx, ids) { return ids.reduce((p, id) => p.then(() => Promise.all(teamPics(ctx, id).map((x) => fetchPic(ctx, x)))), Promise.resolve()); }
