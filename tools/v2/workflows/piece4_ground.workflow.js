// 브란 편(조각 4)의 밑그림: 세 사람이 읽고(이야기 · 엔진 · 그림과 소리) → 세 사람이 따로 구상을 쓰고 → 한 사람이 견주어 뼈대를 정한다. 문서만 쓴다.
export const meta = {
  name: 'v2-piece4-ground',
  description: 'Ground work for the Bran chapter: three readers write digests (story, engine, art and sound), three outline writers each write a whole outline of the chapter from a different side, one judge compares them and writes the frame the chapter sheet must follow',
  phases: [
    { title: 'Read', detail: 'three digests: story and canon, what the engine can do, art and sound with prices' },
    { title: 'Outline', detail: 'three independent outlines: the heart first, the play first, the lean one' },
    { title: 'Judge', detail: 'scores, checks of the claims, the frame' },
  ],
}
const P = '/home/user/game/tools/v2/workflows/piece4/'
const HEAD = `Read ${P}ground_common.txt first, whole; it binds you. Then do the brief in `
phase('Read')
const read = (k) => agent(`${HEAD}${P}ground_${k}.txt.`, { label: 'read:' + k, phase: 'Read', effort: 'high' })
const digests = await parallel([() => read('story'), () => read('build'), () => read('art')])
const D = ['STORY', 'ENGINE', 'ART AND SOUND'].map((n, i) => `=== ${n} (short form; the whole is in the file) ===\n${String(digests[i] ?? 'the reader died: read the sources yourself').slice(0, 3200)}`).join('\n\n')
const SIDES = [
  { k: 'heart', t: 'YOUR SIDE IS THE HEART: the people and the two nights come first. Ask at every beat what Bran, Gareth, the old knight, the two Hadwins and Kael want and lose, and what the player will still feel a week later; let the play grow out of that.' },
  { k: 'play', t: 'YOUR SIDE IS THE PLAY AND THE SPECTACLE: the shield, the hammer, the fire, the iron come first. Ask at every minute what the thumbs do and why it feels magnificent on the Fold: weight and speed together, light and sound, a great blow worth waiting for, a fight people talk about; let the story be carried by it.' },
  { k: 'lean', t: 'YOUR SIDE IS THE SMALLEST STRONG CHAPTER: few places, few bodies, everything used twice and finished to the last detail. Ask of every part whether the chapter would be weaker without it; spend what you save on polish of what stays. It must still be ninety minutes nobody wants to put down.' },
]
phase('Outline')
const outs = await parallel(SIDES.map((s) => () => agent(`${HEAD}${P}outline.txt.\n${s.t}\nYour file: ${P}outline_${s.k}.md.\n\nWHAT THE READERS SAY\n${D}`, { label: 'outline:' + s.k, phase: 'Outline', effort: 'high' })))
phase('Judge')
const judged = await agent(`${HEAD}${P}judge.txt.\n\nTHE WRITERS' SHORT FORMS\n${SIDES.map((s, i) => `=== ${s.k} ===\n${String(outs[i] ?? 'died: judge the file as it stands').slice(0, 2200)}`).join('\n\n')}`, { label: 'judge', phase: 'Judge', effort: 'high' })
return { digests: digests.map((d) => String(d ?? 'null').slice(0, 2600)), outs: outs.map((d) => String(d ?? 'null').slice(0, 1800)), judged }
