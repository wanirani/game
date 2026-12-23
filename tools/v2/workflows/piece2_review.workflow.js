// 2장 「장미 수녀원」 설계서: 세 사람이 따로 읽고(이야기 · 만들 수 있는가 · 폴드에서의 재미와 모습) → 고쳐 쓰고 → 바로 시작할 수 있는 작업 지시서로 나눈다. 문서만, 브라우저 없음
export const meta = {
  name: 'piece2-review',
  description: 'Chapter 2 sheet: three independent readers (story, buildability, play and look), then the revision with everything built since November, then lane briefs and round scripts ready to start',
  phases: [
    { title: 'Read', detail: 'story and canon | can it be built today | play, pacing, feel and look' },
    { title: 'Revise', detail: 'the sheet, the owner page, the generation requests, the check' },
    { title: 'Plan', detail: 'rounds of three lanes, a brief for each lane, a script for each round' },
  ],
}
const D = '/home/user/game/tools/v2/workflows/piece2/'
const say = (...f) => 'Read these files whole before anything else - together they are your brief: ' + f.map((x) => D + x + '.txt').join(', ') + '. Then do the work in the order given and end with the report they ask for.'
phase('Read')
const reads = await parallel(['story', 'build', 'play'].map((k) => () => agent(say('doc_common', 'read_head', 'read_' + k), { label: 'READ-' + k, phase: 'Read', effort: 'high' })))
phase('Revise')
const revised = await agent(say('doc_common', 'revise') + ' Readers who ended without a report: ' + (['story', 'build', 'play'].filter((k, i) => !reads[i]).join(', ') || 'none') + ' (their file may still hold findings).', { label: 'REVISE', phase: 'Revise', effort: 'high' })
phase('Plan')
const plan = await agent(say('doc_common', 'plan'), { label: 'PLAN', phase: 'Plan', effort: 'high' })
return { reads, revised, plan }
