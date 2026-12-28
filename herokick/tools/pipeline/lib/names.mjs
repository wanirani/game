// tools/pipeline/lib/names.mjs — 게임 코드 · 데이터가 실제로 쓰는 이름들을 한 곳에서 읽는다 (페이블 파이프라인 공용).
//   import { gameNames } from './lib/names.mjs'      → { teams, heroes, specials, summons, sfx, music, ann, ambience, pitches, elements, modes, flipbooks, fxTex, crowdCards, brushStrokes }
//   node tools/pipeline/lib/names.mjs [--key sfx]   → JSON 을 표준 출력으로 (Python 도구가 부른다)
// 이름의 정본은 코드다: 효과음 = src/audio/sfx.js 의 SFX_NAMES, 음악 = music.js 의 MUSIC_IDS, 해설 = voice.js 의 ANNOUNCER_KEYS,
// 배경음 = pitches.js 의 ambience, 영웅 · 팀 · 필살기 = roster.json, 모드 = src/ui/screens/menu.js, 플립북 = src/gfx/fx/flipbook.js. 이 파일은 읽기만 한다.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

export const HK = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../..');
export const PIPE = path.join(HK, 'tools/pipeline');
export const readJSON = (f, d = null) => { try { return JSON.parse(fs.readFileSync(f, 'utf8')); } catch { return d; } };

const imp = (rel) => import(pathToFileURL(path.join(HK, rel)).href);

/** 영웅의 대표 원소 = 첫 필살기(shot → dribble → defense → save → ultimate)의 원소 (src/ui/portrait.js 의 초상 테두리와 같은 규칙) */
function heroElement(h, specialById) {
  for (const slot of ['shot', 'dribble', 'defense', 'save', 'ultimate']) {
    const id = h.specials?.[slot];
    if (id && specialById.get(id)?.element) return specialById.get(id).element;
  }
  return null;
}

const srcText = (rel) => { try { return fs.readFileSync(path.join(HK, rel), 'utf8'); } catch { return ''; } };

/** 메뉴의 모드 id (src/ui/screens/menu.js 의 MODES · TOOLS: ['quick', 'menu.quick', …] …) — ui/bg_<mode>.webp 의 이름. title 은 ui/bg_title 줄이 따로 있다.
 *  화면 코드는 DOM 을 쓰므로 들여오지 않고 글을 읽는다. 못 읽으면 FABLE 3.1 의 다섯 + watch · help */
export function menuModes() {
  const t = srcText('src/ui/screens/menu.js');
  const ids = [...t.matchAll(/\[\s*'([a-z0-9_]+)'\s*,\s*(?:r\.\w+\s*\?\s*)?'menu\./g)].map((m) => m[1]).filter((id) => id !== 'title');
  return ids.length ? [...new Set(ids)] : ['quick', 'cup', 'dream', 'practice', 'watch', 'settings', 'help'];
}

/** 플립북 이름 = src/gfx/fx/flipbook.js 가 찾는 이름: DEFAULTS 의 열쇠(burst · imp_* · hit_spark · dust · smoke · splash · debris)
 *  + 원소마다 <원소>_burst · burst_<원소> (BURST_NAMES). 코드가 바뀌면 따라온다. 못 읽으면 같은 목록을 손으로 */
export function flipbookNames(elements) {
  const t = srcText('src/gfx/fx/flipbook.js');
  const block = (t.match(/const DEFAULTS = \{([\s\S]*?)\n\};/) ?? [])[1] ?? '';
  let keys = [...block.matchAll(/(?:^|[\s,{])([a-z][a-z0-9_]*)\s*:\s*\{/g)].map((m) => m[1]);
  if (!keys.length) keys = ['burst', 'imp_flash', 'imp_shock', 'imp_crack', 'imp_burst', 'imp_freeze', 'hit_spark', 'dust', 'smoke', 'splash', 'debris'];
  const perEl = /el \+ '_burst'/.test(t) || !t ? elements.map((e) => e + '_burst') : [];
  const perEl2 = /'burst_' \+ el/.test(t) ? elements.map((e) => 'burst_' + e) : [];
  return [...new Set([...keys, ...perEl, ...perEl2])];
}

/** 이펙트 정지 질감 tex/fx/<name>.webp (ARCH 13.1: spark flare smoke ring streak crack glyph_<element>). 붓 획은 tex/fx/brush_<n> 줄 */
const FX_TEX = ['spark', 'flare', 'smoke', 'ring', 'streak', 'crack'];

export async function gameNames() {
  const roster = readJSON(path.join(HK, 'src/data/roster.json'));
  const look = readJSON(path.join(HK, 'tools/pipeline/look_prompts.json'));      // 외형 프롬프트 { 영웅 id: 글 }. 게임의 자료에는 없다
  if (!roster) throw new Error('src/data/roster.json 을 읽지 못했습니다');
  if (!look) throw new Error('tools/pipeline/look_prompts.json 을 읽지 못했습니다');
  const [sfx, music, voice, pitches, balance] = await Promise.all([
    imp('src/audio/sfx.js'), imp('src/audio/music.js'), imp('src/audio/voice.js'), imp('src/data/pitches.js'), imp('src/data/balance.js'),
  ]);
  const specialById = new Map(roster.specials.map((s) => [s.id, s]));
  const teams = roster.teams.map((t) => ({ id: t.id, name: t.name, nameEn: t.nameEn, colors: t.colors, captain: t.captain, lineup: t.lineup, homePitch: t.homePitch }));
  const heroes = {};
  for (const h of roster.heroes) {
    heroes[h.id] = {
      id: h.id, name: h.name, nameEn: h.nameEn, team: h.team, role: h.role, build: h.build, height: h.height, atkStyle: h.atkStyle,
      lookPrompt: look[h.id], voice: h.voice, element: heroElement(h, specialById),
      captain: roster.teams.find((t) => t.id === h.team)?.captain === h.id,
      specials: Object.values(h.specials ?? {}).filter(Boolean),
    };
  }
  const els = balance.BALANCE?.fx?.elements ?? {};
  const elNames = Object.keys(els);
  return {
    modes: menuModes(), flipbooks: flipbookNames(elNames), fxTex: [...FX_TEX, ...elNames.map((e) => 'glyph_' + e)],
    crowdCards: ['1', '2', '3', '4', '5', '6'], brushStrokes: ['1', '2', '3'],
    teams, heroes,
    specials: roster.specials.map((s) => ({ id: s.id, hero: s.hero, name: s.name, kind: s.kind, element: s.element, summon: s.summon })),
    summons: (roster.summons ?? []).map((s) => ({ id: s.id, name: s.name })),
    sfx: [...sfx.SFX_NAMES], music: [...music.MUSIC_IDS], ann: [...voice.ANNOUNCER_KEYS],
    ambience: [...new Set(pitches.PITCHES.map((p) => p.ambience).filter(Boolean))],
    pitches: pitches.PITCHES.map((p) => ({ id: p.id, name: p.name, music: p.music, ambience: p.ambience })),
    elements: Object.fromEntries(Object.entries(els).map(([k, v]) => [k, { name: v.name, primary: v.primary, secondary: v.secondary }])),
  };
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const a = process.argv.slice(2);
  if (a.includes('--help') || a.includes('-h')) {
    console.log('쓰는 법: node tools/pipeline/lib/names.mjs [--key <teams|heroes|specials|summons|sfx|music|ann|ambience|pitches|elements|modes|flipbooks|fxTex|crowdCards|brushStrokes>]\n게임 코드 · 데이터의 이름들을 JSON 으로 낸다 (읽기만 한다).');
    process.exit(0);
  }
  const k = a.indexOf('--key') >= 0 ? a[a.indexOf('--key') + 1] : null;
  const n = await gameNames();
  process.stdout.write(JSON.stringify(k ? n[k] : n) + '\n');
}
