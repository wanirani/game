// 3D 개선판 2차에 나란히: 그래픽 메모리 · 싸움 중 쓰레기 · 튀는 관절 · 120Hz 고른 움직임 · 첫 순간의 끊김 (검수는 2차의 VERIFY-3D-2 가 함께)
export const meta = {
  name: 'up3d-perf',
  description: '3D edition, improved: graphics memory, garbage in a fight, joints that jump, even motion at 120 Hz, first-time hitches',
  phases: [{ title: 'Build', detail: 'one lane beside round 2; judged by round 2\'s verifier' }],
}
const DIR = '/home/user/game/tools/v2/workflows/up3d/'
phase('Build')
return await agent('Read these three files whole before anything else - together they are your brief: ' + DIR + 'common.txt (the project and its rules), ' + DIR + 'round2.txt (what is going on now, who owns which files) and ' + DIR + 'perf.txt (your lane). Your progress log: ' + DIR + 'logs/perf.md. Then do the work, in the order given, and end with the report they ask for.', { label: 'PERF', phase: 'Build', effort: 'high' })
