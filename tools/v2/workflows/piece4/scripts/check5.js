export const meta = {
  name: 'v2-piece4-check5',
  description: 'The last check before owner app 2 of the chapter of Bran: PLAY and LOOK by eye and hand, three readers of the code, each followed by one who tries to refute the findings; all on one frozen tree',
  phases: [{ title: 'Verify', detail: 'PLAY and LOOK, 45 minutes each' }, { title: 'Read', detail: 'rules, scene, glass: 30 minutes each, no browser' }, { title: 'Refute', detail: 'one per reader, 20 minutes' }],
}
const D = '/home/user/game/tools/v2/workflows/piece4'
const T = '/tmp/claude-0/v4/verify5_tree'
const HEAD = 'You check a new chapter of a Korean 3D action game. Your tree is the FROZEN COPY ' + T + ' (node_modules linked; begin every command with cd ' + T + '); never edit there and never run tools in the live tree /home/user/game, only read there and write your own log files under ' + D + '/logs. '
const EYES = HEAD + 'Look at the clock now (date -u +%H:%M:%S) and stop 45 minutes later. Read ' + D + '/build_common.txt completely, then ' + D + '/round5.txt, then ' + D + '/verify5.txt, and do it for '
const EYES_TAIL = ' Notes: the reports of the lanes whose work you check stand at the end of their logs in ' + D + '/logs: read them, trust none of them. The machine has 4 processors: at most one browser each, no foreground command longer than 170 seconds, a time measured above load 5 is no finding. Scratch files under /tmp/claude-0/v4/verify5. Write findings with exact edits into your log AS THEY COME, worst first. Your final answer is what verify5.txt asks for at its end.'
const FINDINGS = { type: 'object', additionalProperties: false, required: ['findings', 'not_read'], properties: {
  findings: { type: 'array', maxItems: 12, items: { type: 'object', additionalProperties: false, required: ['id', 'level', 'file', 'line', 'what', 'way', 'edit'], properties: {
    id: { type: 'string' }, level: { type: 'integer', minimum: 1, maximum: 4 }, file: { type: 'string' }, line: { type: 'integer' }, what: { type: 'string' }, way: { type: 'string' }, edit: { type: 'string' } } } },
  not_read: { type: 'string' } } }
const VERDICTS = { type: 'object', additionalProperties: false, required: ['verdicts'], properties: {
  verdicts: { type: 'array', items: { type: 'object', additionalProperties: false, required: ['id', 'verdict', 'why', 'edit'], properties: {
    id: { type: 'string' }, verdict: { type: 'string', enum: ['CONFIRMED', 'REFUTED', 'OPEN'] }, why: { type: 'string' }, edit: { type: 'string' } } } } } }
const READ = (n) => HEAD + 'Look at the clock now (date -u +%H:%M:%S) and stop 30 minutes later. Read ' + D + '/build_common.txt, then ' + D + '/review5.txt completely, and be the reader ' + n + ' of it. Keep notes in ' + D + '/logs/review5_' + n.toLowerCase() + '.md as you go. No browser. At most twelve findings, worst first, each with the way to it and the exact edit; an empty list is a good answer when it is true. In not_read say plainly which files of your part you did not read.'
const REFUTE = (n, f) => HEAD + 'Look at the clock now (date -u +%H:%M:%S) and stop 20 minutes later. Read ' + D + '/review5.txt, and be THE REFUTER of it for the reader ' + n + '. No browser. Append your verdicts to ' + D + '/logs/review5_' + n.toLowerCase() + '.md. Give one verdict per id, none left out. The findings: ' + JSON.stringify(f)
const [eyes, code] = await parallel([
  () => parallel(['PLAY', 'LOOK'].map((n) => () => agent(EYES + n + '. Your log: ' + D + '/logs/verify5_' + n.toLowerCase() + '.md.' + EYES_TAIL, { label: 'VERIFY5 ' + n, phase: 'Verify', effort: 'high' }))),
  () => pipeline(['RULES', 'SCENE', 'GLASS'],
    (n) => agent(READ(n), { label: 'READ ' + n, phase: 'Read', schema: FINDINGS, effort: 'high' }),
    (r, n) => (r && r.findings.length ? agent(REFUTE(n, r.findings), { label: 'REFUTE ' + n, phase: 'Refute', schema: VERDICTS, effort: 'high' }).then((v) => ({ reader: n, findings: r.findings, not_read: r.not_read, verdicts: v ? v.verdicts : null })) : { reader: n, findings: [], not_read: r ? r.not_read : 'NO ANSWER', verdicts: [] })),
])
return { eyes: ['PLAY', 'LOOK'].map((n, i) => ({ lane: n, report: (eyes && eyes[i]) || 'NO REPORT: read the log in ' + D + '/logs' })), code }
