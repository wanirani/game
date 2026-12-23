// 3D 개선판: 인물의 손 — 손가락이 있는 손 하나를 만들어 모두에게 달고, 채찍을 쥐게 하고, 말할 때 펴게 한다 (따로 된 작업 나무에서) → 독립 검수
export const meta = {
  name: 'hands-3d',
  description: '3D 개선판 인물의 손: 채찍을 쥐는 손과 말할 때 펴는 손을 만들고 독립 검수',
  phases: [
    { title: 'Build', detail: 'HANDS: 손 만들기 · 굽히기 · 몸마다 달기 · 큰 그림으로 보기' },
    { title: 'Verify', detail: 'VERIFY-HANDS: 가까이서 보고, 견주고, 작은 것은 고치고, 넣을지 판정' },
  ],
}
const DIR = '/home/user/game/tools/v2/workflows/piece2/'
phase('Build')
const report = await agent('Read these two files whole before anything else - together they are your brief: ' + DIR + 'build_common.txt (the project, the rules, how to work) and ' + DIR + 'hands.txt (your own part; where they differ, this one wins). Then do the work, in the order given, and end with the report it asks for.', { label: 'HANDS', phase: 'Build', effort: 'high' })
phase('Verify')
const verdict = await agent('Read these three files whole before anything else - together they are your brief: ' + DIR + 'build_common.txt, ' + DIR + 'hands.txt (what the maker was asked) and ' + DIR + 'verify_hands.txt (your own part). Then do the work and end with the report it asks for.\n\nTHE MAKER\'S REPORT (do not trust it; null = the maker was cut off: read the log and the tree, and judge what is there):\n' + (report == null ? 'null' : String(report).slice(0, 7000)), { label: 'VERIFY-HANDS', phase: 'Verify', effort: 'high' })
return { report, verdict }
