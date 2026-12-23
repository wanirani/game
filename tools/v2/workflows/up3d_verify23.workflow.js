// 3D 개선판 2·3차의 독립 검수 (2026-12-23 03:20): 작업 환경이 다시 시작되어 두 묶음의 마지막 단계(검수)만 따로 돌린다. 얼린 나무 rel2 를 둘이 나누어 본다
export const meta = {
  name: 'up3d-verify23',
  description: '3D edition, improved: two independent verifiers of the frozen second app - one for the machine, menus and saves, one for picture, story, sound and fights',
  phases: [{ title: 'Verify', detail: 'the frozen tree rel2, two verifiers side by side' }],
}
const DIR = '/home/user/game/tools/v2/workflows/up3d/'
const note = '\n\nWHAT CHANGED SINCE THE BRIEFS WERE WRITTEN: the container was restarted at 03:08 UTC on 2026-12-23; all building lanes have ended and the frozen tree /tmp/claude-0/v3d/rel2 EXISTS (do not wait for it, do not make it). Your time box starts now. Nobody else builds in the live tree. The lanes\' reports are files: /tmp/claude-0/v3d/reports/{title,map,perf,light,ground,look2,stage,ambience,balance,main}.md (map and stage: their own logs up3d/logs/map.md and stage.md instead, they were cut before they could write a report) - do not trust them. main.md is what the main session did itself: judge it like a lane, the lessons of the controls above all. The machine has 4 processors and both of you use it: at most two browsers each at a time, and never leave one running when you stop. Old bot saves: /tmp/claude-0/v3d/verify1/chapter/saves and /tmp/claude-0/v3d/whip/chapter/saves. Keep your own output small: write long results to files under /tmp/claude-0/v3d/verify2 or verify3 and read what you need. Append to your progress log at least every 15 minutes, so that work can go on after another restart.'
const brief = (id) => 'Read these files whole before anything else - together they are your brief: ' + DIR + 'common.txt (the project and its rules), ' + DIR + 'round2.txt and ' + DIR + 'round3.txt (what was built, who owned which files), ' + DIR + 'verify2.txt (the frozen tree and how to repair in it) and ' + DIR + id + '.txt (your own part). Then do the work, in the order given, and end with the report they ask for.' + note
phase('Verify')
const [v2, v3] = await parallel(['verify2', 'verify3'].map((id) => () => agent(brief(id), { label: id.toUpperCase().replace('VERIFY', 'VERIFY-3D-'), phase: 'Verify', effort: 'high' })))
return { v2, v3 }
