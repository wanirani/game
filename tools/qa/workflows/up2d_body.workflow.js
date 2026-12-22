// 2D판 개선: 인물의 비율과 움직임 (2026-12-22 소유자: "인물의 비율과 움직임이 왜 이렇게 이상하게 느껴지지?") — 만들기 → 애니메이터의 눈으로 검토 → 남은 것 고치기
export const meta = {
  name: 'up2d-body',
  description: '2D edition: how the people stand and move - straight standing legs, a run that covers its ground without sliding, push-off and flight, bending cloth; then a review with an animator\'s eye and a second pass on what is left',
  phases: [{ title: 'Build', detail: 'BODY lane' }, { title: 'Review', detail: 'independent look at every hero' }, { title: 'Second pass', detail: 'fix the worst things left' }],
}
const DIR = '/home/user/game/tools/qa/workflows/up2d/'
const read = (id) => 'Read these files whole before anything else - together they are your complete brief: ' + DIR + 'common.txt and ' + DIR + id + '.txt . '
phase('Build')
const built = await agent(read('body') + 'Then do the work they describe, in the order given, and end with the report they ask for.', { label: 'BODY', phase: 'Build', effort: 'high' })
phase('Review')
const review = await agent(read('body_review') + 'Read ' + DIR + 'body.txt too. THE LANE REPORT (do not trust it; null = the lane died):\n' + String(built).slice(0, 5000), { label: 'BODY-review', phase: 'Review', effort: 'high' })
phase('Second pass')
const second = await agent(read('body') + 'THIS IS A SECOND PASS: the lane has built it (its report and progress log /tmp/claude-0/up2d/body_progress.md), an independent reviewer has looked at every hero. Time box: 50 minutes. Fix what the reviewer found, the worst first, look at new strips after each fix, keep every check of the brief green, make the two owner files again, and report what is fixed, what is refused and why, what is left.\n=== LANE REPORT ===\n' + String(built).slice(0, 5000) + '\n=== REVIEW ===\n' + String(review).slice(0, 7000), { label: 'BODY-2', phase: 'Second pass', effort: 'high' })
return { built, review, second }
