// tools/pipeline/lib/names.mjs — 게임 코드 · 데이터가 실제로 쓰는 이름들을 한 곳에서 읽는다 (페이블 파이프라인 공용).
//   import { gameNames } from './lib/names.mjs'      → { teams, heroes, specials, summons, sfx, music, ann, ambience, pitches, elements }
//   node tools/pipeline/lib/names.mjs [--key sfx]   → JSON 을 표준 출력으로 (Python 도구가 부른다)
// 이름의 정본은 코드다: 효과음 = src/audio/sfx.js 의 SFX_NAMES, 음악 = music.js 의 MUSIC_IDS, 해설 = voice.js 의 ANNOUNCER_KEYS,
// 배경음 = pitches.js 의 ambience, 영웅 · 팀 · 필살기 = roster.json. 이 파일은 읽기만 한다.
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

export async function gameNames() {
  const roster = readJSON(path.join(HK, 'src/data/roster.json'));
  if (!roster) throw new Error('src/data/roster.json 을 읽지 못했습니다');
  const [sfx, music, voice, pitches, balance] = await Promise.all([
    imp('src/audio/sfx.js'), imp('src/audio/music.js'), imp('src/audio/voice.js'), imp('src/data/pitches.js'), imp('src/data/balance.js'),
  ]);
  const specialById = new Map(roster.specials.map((s) => [s.id, s]));
  const teams = roster.teams.map((t) => ({ id: t.id, name: t.name, nameEn: t.nameEn, colors: t.colors, captain: t.captain, lineup: t.lineup, homePitch: t.homePitch }));
  const heroes = {};
  for (const h of roster.heroes) {
    heroes[h.id] = {
      id: h.id, name: h.name, nameEn: h.nameEn, team: h.team, role: h.role, build: h.build, height: h.height, atkStyle: h.atkStyle,
      lookPrompt: h.lookPrompt, voice: h.voice, element: heroElement(h, specialById),
      captain: roster.teams.find((t) => t.id === h.team)?.captain === h.id,
      specials: Object.values(h.specials ?? {}).filter(Boolean),
    };
  }
  const els = balance.BALANCE?.fx?.elements ?? {};
  return {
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
    console.log('쓰는 법: node tools/pipeline/lib/names.mjs [--key <teams|heroes|specials|summons|sfx|music|ann|ambience|pitches|elements>]\n게임 코드 · 데이터의 이름들을 JSON 으로 낸다 (읽기만 한다).');
    process.exit(0);
  }
  const k = a.indexOf('--key') >= 0 ? a[a.indexOf('--key') + 1] : null;
  const n = await gameNames();
  process.stdout.write(JSON.stringify(k ? n[k] : n) + '\n');
}
