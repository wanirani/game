// 풍운축구 animlib — 클립 목록 + 가공 지시 (선언). tools/animlib/README.md
// 목록은 두 파일을 합쳐 만든다:
//   tools/pipeline/clip_plan.json   애니메이션 담당이 쓰는 배정표 (없어도 되고, 쓰는 중이어도 된다 — 읽을 수 있는 줄만 쓴다)
//   tools/animlib/overrides.json    손으로 적는 덮어쓰기 (같은 이름이면 칸마다 이쪽이 이긴다. 배정표에 없는 클립을 더할 수도 있다)
//
// 클립 한 줄 (정리된 모양):
//   n      게임 클립 이름 (소문자 · 숫자 · _)                 g    묶음: soccer fight keeper special emote react
//   id     Meshy 라이브러리 번호 = .work/_clips/<id>/raw.json   src  원본 클립 이름 (적어 두기용)
//   cut    [시작초, 끝초] | {loop:[최소초, 최대초], from, to} (가장 잘 이어지는 순환 구간을 찾는다) | 없으면 죽은 프레임만 자동으로 뺀다
//   loop   순환 · rev 거꾸로 · mir 좌우 거울상을 구워 넣기 (보통은 mirrors 를 쓴다 — 아래)
//   xz     골반 수평 이동: 'auto'(느린 이동만 뺌) | 'loop'(직선 성분 제거) | 'keep'(그대로, 첫 프레임이 원점)
//   y      'keep' | 'zero' | 'clamp'(서 있는 높이 위로 뜬 만큼 뺌 — 높이는 게임이 준다) | 'detrend'
//   fps    저장 키 간격 (기본 30) · speed 권장 재생 배속 (없으면 kind 규칙으로 정한다)
//   kind   이벤트 찾는 방법 — 아래 KINDS. 안 적으면 클립 이름 · 묶음에서 짐작한다 (guessKind: shot/pass/volley → kick, header → header, punch/jab → punch, gk_/save/dive → save …)
//   limb   타격 부위를 정해 줌: footR footL handR handL head hands feet (쉼표로 여럿). 없으면 kind 의 후보 가운데 가장 빠른 부위
//   at     접촉 시각 규칙: 'speed'(가장 빠른 순간) | 'forward'(앞 속도 최대) | 'reach'(가장 멀리 뻗은 순간)
//   hits   타격 수 (기본 1) · from/to 타격을 찾을 구간(자른 뒤의 초)
//   tContact 접촉 시각을 손으로 (자른 뒤의 초, 수 또는 배열) — 자동이 틀릴 때. 자리 · 방향은 그 시각의 FK 로 잰다
//   ev     손으로 더하는 이벤트 [[초, 이름], …] (자른 뒤의 시각). [초, 이름, 부위] 로 적으면 그 순간 그 부위의 자리 · 방향도 pts 에 잰다 (예: [0.36, 'land', 'footR'])
//          noAuto true | [이름…] 자동 이벤트를 끈다 (이름: contact hit release land body foot)
//   turn   몸을 Y 축으로 더 돌린다 — 수(도): 처음 0 에서 끝에 그 각까지 고르게 (한 바퀴에 조금 못 미치는 회전을 딱 한 바퀴로 맞출 때), [[초, 도], …]: 키를 따라 (+ = 캐릭터의 왼쪽으로)
//   dy     몸 전체를 위아래로 옮긴다 (m) · air 1 = 뜀이 여럿 잡힐 때 가장 높이 뜬 구간만 takeoff/land 로 적는다 (noAuto 에 'air' 를 적으면 뜀 통계 air 를 싣지 않는다)
//   roll   골반을 세계 Z 축으로 기울인다 [[초, 도], …] (+ = 머리가 캐릭터의 오른쪽 -X 로) · pitch 세계 X 축으로 (+ = 앞으로 엎어지는 쪽) · bend 윗몸(척추 + 목)을 앞으로 숙인다 [[초, 도], …]
//          dy 는 [[초, m], …] 키로도 적을 수 있다 (옆으로 눕힌 몸을 바닥까지 내릴 때) · dx [[초, m], …] 몸 전체를 옆으로 · pose [[뼈, 축 0–2, [[초, 도], …]], …] 뼈 하나를 덧돌린다 (팔꿈치 굽히기 · 턱 당기기) · walk m/s 또는 [[초, m/s], …] 몸이 보는 쪽으로 정말로 나아가게 한다 (제자리걸음 원본)
//   aim    true | {deg, in:[초,초], out:[초,초], hold, min} — 타격 순간 부위가 움직이는 수평 방향이 +Z 가 되게 몸을 Y 축으로 돌려 굽는다 (처음 · 끝은 앞을 본다). index 의 줄에 aim: 각(도) 이 실린다
//   mps    제자리 순환 클립이 뜻하는 이동 속도 m/s · use 쓰임 한 줄 · meta {…} index.json 의 그 줄에 그대로 실을 값 (예: {launch:'overhead'})
//   bad    true = 사서 보니 못 쓸 동작이라 만들지 않는다 → fallback 클립으로 대신하는 줄 {n, alias:<fallback>, fallback:true, bad:true} 을 넣는다 (why = 까닭 한 줄)
//   fallback 원본을 아직 사지 않았을 때 대신 틀 클립 이름 → build.mjs 가 {n, alias:<fallback>, fallback:true} 줄을 넣는다 (사고 나면 진짜 줄로 바뀐다)
//   events(= expect) 나와야 할 이벤트 이름들 — 만든 클립에 없으면 build.mjs 가 경고한다
// aliases : {n, alias:<있는 클립>, g?, speed?, use?}   자료 없이 이름만 하나 더 (재사용). index.json 에 {n, alias} 로 들어간다
//           g 를 안 적으면: 대상이 새 묶음의 클립이면 그 묶음, 옛 묶음의 클립이면 이름에서 짐작한 새 묶음 (옛 묶음의 구성은 바꾸지 않는다)
// mirrors : {n, mirror:<있는 클립>, g?, use?}          좌우 거울상. 자료를 굽지 않고 index.json 에 {n, mirror} + 뒤집은 메타로 들어가고, 런타임 로더가 읽을 때 뒤집는다
import fs from 'node:fs';
import path from 'node:path';
import * as C from './core.mjs';

/** 이 도구가 만드는 묶음 (옛 묶음 locomotion · combat · reactions · magic · story · enemy 는 건드리지 않는다) */
export const NEW_GROUPS = ['soccer', 'fight', 'keeper', 'special', 'emote', 'react', 'party'];
export const GROUP_KO = { soccer: '축구 (슛 · 패스 · 드리블 · 헤더 · 태클)', fight: '격투 (잽 · 훅 · 발차기)', keeper: '골키퍼', special: '필살기 발동 동작', emote: '세리머니 · 감정', react: '피격 · 넉다운', locomotion: '이동', combat: '전투(옛)', reactions: '피격(옛)', magic: '마법(옛)', story: '이야기(옛)', enemy: '적 전용(옛)', party: '골 장면 (영웅마다 다른 세리머니 · 동료의 환호 · 진 편의 몸짓) — 경기가 시작된 뒤에 받는다' };

/**
 * kind → 이벤트 찾는 규칙.
 *   strike : 타격 이벤트 이름 ('contact' = 공에 닿음, 'hit' = 상대를 침). 있으면 limbs 후보에서 타격을 찾는다
 *   limbs  : 후보 부위 · at : 접촉 시각 규칙 · lead : 시작→타격이 이 초가 되게 권장 배속을 정함 (max 까지)
 *   air    : 뜀을 찾아 'takeoff' · 'land' 를 적는다 · body : 몸이 바닥에 닿는 'body' 를 적는다 · feet : 발 디딤 'footL/R' 을 적는다
 *   g      : 묶음을 안 적었을 때의 기본 묶음
 */
export const KINDS = {
  kick:   { g: 'soccer',  strike: 'contact', limbs: ['footR', 'footL'], at: 'speed', lead: 0.28, max: 1.5, air: true, feet: true },              // 슛 · 패스 · 발리 · 오버헤드 (발 → 공)
  header: { g: 'soccer',  strike: 'contact', limbs: ['head'], at: 'forward', lead: 0.3, max: 1.4, air: true, feet: true },                        // 헤더 (이마 → 공)
  tackle: { g: 'soccer',  strike: 'contact', limbs: ['footR', 'footL'], at: 'reach', lead: 0.25, max: 1.5, air: true, body: true, feet: false },  // 슬라이딩 태클 (뻗은 발 → 공)
  punch:  { g: 'fight',   strike: 'hit', limbs: ['handR', 'handL'], at: 'reach', lead: 0.22, max: 1.6, feet: true },                               // 잽 · 훅 · 어퍼컷 (주먹 → 상대)
  strike: { g: 'fight',   strike: 'hit', limbs: ['footR', 'footL'], at: 'speed', lead: 0.3, max: 1.6, air: true, feet: true },                     // 돌려차기 · 밀어차기 (발 → 상대)
  attack: { g: 'fight',   strike: 'hit', limbs: ['handR', 'handL', 'footR', 'footL'], at: 'speed', lead: 0.3, max: 1.6, air: true, feet: true },   // 부위를 모를 때 (limb 로 정해 주는 편이 낫다 — 발차기에서도 팔이 빠르게 휘둘린다)
  save:   { g: 'keeper',  strike: 'contact', limbs: ['hands', 'handR', 'handL'], at: 'reach', lead: 0.3, max: 1.4, air: true, body: true, feet: false },   // 골키퍼 다이빙 · 펀칭 · 캐치 (손 → 공)
  jump:   { g: 'soccer',  air: true, feet: true },
  loco:   { g: 'soccer',  feet: true },                                                                                                           // 드리블 달리기 · 옆걸음 등 (순환이면 mps 를 잰다)
  react:  { g: 'react',   air: true, body: true, feet: true, speed: 1.2 },                                                                         // 맞음 · 날아감 · 넉다운 · 일어남
  cast:   { g: 'special', strike: 'release', limbs: ['hands', 'handR', 'handL'], at: 'speed', speed: 1.1, air: true, feet: true },                 // 기 모으기 · 손으로 쏘기 (손이 가장 빠른 순간 = release)
  emote:  { g: 'emote' },
  story:  { g: 'emote' },
};

const NAME_RE = /^[a-z][a-z0-9_]*$/;
/** 배정표에서 흔히 쓸 만한 다른 낱말 → 이 도구의 묶음 · kind */
const GROUP_SYN = { gk: 'keeper', goalkeeper: 'keeper', goalie: 'keeper', reaction: 'react', reactions: 'react', hurt: 'react', celebrate: 'emote', celebration: 'emote', emotes: 'emote', story: 'emote', specials: 'special', skill: 'special', skills: 'special', magic: 'special', combat: 'fight', fighting: 'fight', attack: 'fight', football: 'soccer', ball: 'soccer', locomotion: 'soccer', move: 'soccer' };
const KIND_SYN = { shoot: 'kick', shot: 'kick', pass: 'kick', volley: 'kick', head: 'header', heading: 'header', slide: 'tackle', sliding: 'tackle', jab: 'punch', hook: 'punch', hit: 'react', hurt: 'react', knockdown: 'react', reaction: 'react', gk: 'save', dive: 'save', keeper: 'save', catch: 'save', celebrate: 'emote', celebration: 'emote', taunt: 'emote', special: 'cast', skill: 'cast', magic: 'cast', run: 'loco', move: 'loco', locomotion: 'loco', dribble: 'loco', idle: 'loco', loop: 'loco', once: 'story' };
/** kind 를 안 적었을 때 클립 이름 · 묶음에서 짐작한다 (틀리면 overrides.json 에 kind 를 적는다) */
const KIND_GUESS = [
  [/^(gk|keeper|save|dive|parry|catch)/, 'save'], [/(header|heading|^head)/, 'header'], [/(tackle|slide)/, 'tackle'],
  [/(shot|shoot|pass|volley|kick_?ball|lob|cross|clear|overhead|bicycle|trap|chip)/, 'kick'],
  [/(punch|jab|hook|upper|elbow|shoulder|palm|chop|slap)/, 'punch'], [/(kick|knee|stomp|sweep|roundhouse)/, 'strike'],
  [/(hit|hurt|stagger|knock|launch|fall|down|getup|get_up|stun|dizzy|death|ko$)/, 'react'], [/(cast|charge|special|ult|power|aura|summon|release)/, 'cast'],
  [/(jump|leap|hop|vault)/, 'jump'], [/(run|walk|jog|sprint|dribble|strafe|idle|stance|step|dash|turn|dodge|roll|evade|guard|block|spin)/, 'loco'], [/(cheer|taunt|win|lose|celebr|dance|bow|wave|cry|laugh|salute|pose|clap)/, 'emote'],
];
const GROUP_KIND = { soccer: 'kick', fight: 'attack', keeper: 'save', special: 'cast', emote: 'emote', react: 'react' };
export function guessKind(n, g) { for (const [re, k] of KIND_GUESS) if (re.test(n)) return k; return GROUP_KIND[g] ?? 'story'; }

/** 영웅 id 들 (roster.json + 작업 폴더). 배정표가 영웅별로 적혀 있을 때 영웅 id 를 클립 이름으로 잘못 읽지 않으려고 쓴다 */
function heroIds() {
  const s = new Set();
  try { for (const h of C.readJSON(path.join(C.HK, 'src/data/roster.json'), null)?.heroes ?? []) if (typeof h?.id === 'string') s.add(h.id); } catch { /* 없어도 된다 */ }
  try { for (const d of fs.readdirSync(C.DIRS.work)) if (!d.startsWith('_')) s.add(d); } catch { /* 없어도 된다 */ }
  return s;
}
const first = (o, ...keys) => { for (const k of keys) if (o[k] !== undefined && o[k] !== null && o[k] !== '') return o[k]; return undefined; };
const num = (v) => (typeof v === 'number' && Number.isFinite(v) ? v : typeof v === 'string' && /^\d+$/.test(v) ? Number(v) : undefined);

/** 배정표 · 덮어쓰기의 한 줄(어떤 칸 이름으로 적었든) → 정리된 한 줄. 모르는 칸은 버린다 */
function normClip(o, inherit = {}) {
  const c = { ...inherit };
  const n = first(o, 'n', 'clip', 'game', 'gameClip', 'game_clip', 'gameName', 'game_name', 'as', 'key') ?? (typeof o.name === 'string' && NAME_RE.test(o.name) && [o.actionName, o.action_name, o.clipName, o.clip_name, o.srcName, o.src, o.source, o.action].some((v) => typeof v === 'string') ? o.name : undefined);
  if (typeof n === 'string') c.n = n;
  const id = [o.actionId, o.action_id, o.animation_action_id, o.clipId, o.clip_id, o.action, o.srcId, o.src_id, o.id].map(num).find((v) => v !== undefined);
  if (id !== undefined) c.id = id;
  const src = [o.actionName, o.action_name, o.clipName, o.clip_name, o.srcName, o.src_name, o.src, o.source, o.meshy, o.action].find((v) => typeof v === 'string' && /[A-Za-z]/.test(v));
  if (typeof src === 'string') c.src = src; else if (c.n === undefined && typeof o.name === 'string') c.src = o.name;
  const g = first(o, 'g', 'group'); if (typeof g === 'string') c.g = g;
  const kind = first(o, 'kind', 'type'); if (typeof kind === 'string') c.kind = kind;
  const cut = first(o, 'cut', 'cutHint', 'cut_hint', 'range');
  if (Array.isArray(cut) && cut.length === 2 && cut.every((v) => typeof v === 'number')) c.cut = cut; else if (cut && typeof cut === 'object' && Array.isArray(cut.loop)) c.cut = cut;
  for (const k of ['loop', 'rev', 'mir']) if (typeof o[k] === 'boolean') c[k] = o[k];
  for (const k of ['xz', 'y', 'at', 'limb', 'use']) if (typeof o[k] === 'string') c[k] = o[k];
  if (typeof o.root === 'string' && /^(auto|loop|keep)(\/(keep|zero|clamp|detrend))?$/.test(o.root)) { const [a, b] = o.root.split('/'); c.xz = a; if (b) c.y = b; }   // "keep/clamp" 처럼 한 칸에 적어도 된다
  for (const k of ['fps', 'speed', 'hits', 'from', 'to', 'mps', 'dy', 'air', 'walk']) if (typeof o[k] === 'number') c[k] = o[k];
  if (typeof o.turn === 'number' || (Array.isArray(o.turn) && o.turn.length >= 1 && o.turn.every((v) => Array.isArray(v) && v.length === 2 && v.every((x) => typeof x === 'number')))) c.turn = o.turn;
  const isKeys = (v) => Array.isArray(v) && v.length >= 1 && v.every((x) => Array.isArray(x) && x.length === 2 && x.every((y) => typeof y === 'number'));
  for (const k of ['roll', 'pitch', 'bend', 'dy', 'dx', 'walk']) if (isKeys(o[k])) c[k] = o[k];   // 검수에서 더한 칸 (build.mjs process1 의 설명)
  if (Array.isArray(o.pose)) { const p = o.pose.filter((x) => Array.isArray(x) && typeof x[0] === 'string' && x[1] >= 0 && x[1] <= 2 && isKeys(x[2])); if (p.length) c.pose = p; }
  if (o.aim === true || (o.aim && typeof o.aim === 'object' && !Array.isArray(o.aim))) c.aim = o.aim; else if (o.aim === false || o.aim === null) delete c.aim;
  const tc = first(o, 'tContact', 't_contact', 'contactT', 'contact_t', 'hitT', 'hit_t'); if (typeof tc === 'number' || (Array.isArray(tc) && tc.every((v) => typeof v === 'number'))) c.tContact = tc;
  if (Array.isArray(o.ev)) c.ev = o.ev.filter((e) => Array.isArray(e) && typeof e[0] === 'number' && typeof e[1] === 'string');
  if (o.noAuto === true || Array.isArray(o.noAuto)) c.noAuto = o.noAuto;
  const desc = first(o, 'use', 'desc', 'description', 'note', 'why'); if (c.use === undefined && typeof desc === 'string') c.use = desc;
  if (o.meta && typeof o.meta === 'object' && !Array.isArray(o.meta)) c.meta = { ...(inherit.meta ?? {}), ...o.meta };
  if (typeof o.fallback === 'string') c.fallback = o.fallback;
  if (typeof o.bad === 'boolean') c.bad = o.bad;
  if (typeof o.why === 'string') c.why = o.why;
  const exp = first(o, 'events', 'expect'); if (Array.isArray(exp) && exp.length && exp.every((e) => typeof e === 'string')) c.expect = exp;
  const alias = first(o, 'alias', 'aliasOf', 'alias_of', 'reuse', 'same', 'sameAs'); if (typeof alias === 'string') c.alias = alias;
  const mirror = first(o, 'mirror', 'mirrorOf', 'mirror_of'); if (typeof mirror === 'string') c.mirror = mirror;
  return c;
}

/** 배정표를 걷어 클립 줄들을 모은다. 모양을 정해 두지 않았으므로 너그럽게 읽는다 (README 의 "배정표가 읽히는 모양") */
function readPlan(plan, warn) {
  const out = [];
  if (!plan || typeof plan !== 'object') return out;
  const CHILD = ['clips', 'gameClips', 'game_clips', 'cuts', 'uses', 'games', 'outputs', 'provides', 'as'], HEROES = heroIds();
  const gOf = (k, inherit) => { const g = NEW_GROUPS.includes(k) ? k : GROUP_SYN[k]; return g && NEW_GROUPS.includes(g) && (NEW_GROUPS.includes(k) || k in GROUP_SYN) ? { ...inherit, g } : inherit; };
  /** 산 클립 하나 아래에 적힌 게임 클립들: [{n,…}] · ['shot','volley'] · {shot:{cut}, volley:[0.2,1.0]} → 객체 배열 (없으면 null) */
  const kidsOf = (o) => {
    const all = [];
    for (const k of CHILD) {
      const v = o[k];
      if (Array.isArray(v) && v.length && v.every((x) => typeof x === 'string' || (x && typeof x === 'object' && !Array.isArray(x)))) all.push(...v.map((x) => (typeof x === 'string' ? { n: x } : x)));
      else if (v && typeof v === 'object' && !Array.isArray(v)) { const es = Object.entries(v); if (es.length && es.every(([kk, x]) => NAME_RE.test(kk) && (x === true || (x && typeof x === 'object')))) all.push(...es.map(([kk, x]) => (Array.isArray(x) ? { n: kk, cut: x } : x === true ? { n: kk } : { ...x, n: first(x, 'n', 'clip') ?? kk }))); }
    }
    return all.length ? all : null;
  };
  const visit = (o, inherit, depth) => {
    if (Array.isArray(o)) { for (const x of o) visit(x, inherit, depth); return; }
    if (!o || typeof o !== 'object' || depth > 4) return;
    const kids = kidsOf(o);
    if (kids) {   // 산 클립 하나 아래에 게임 클립 여러 개 (cut 만 다름). 맨 위의 {clips:[…]} 도 이 길로 온다
      const c = normClip({ ...o, n: undefined, clip: undefined }, inherit), base = {}; for (const k of ['id', 'src', 'g', 'kind']) if (c[k] !== undefined) base[k] = c[k];
      visit(kids, base, depth + 1);
      if (depth === 0) for (const [k, v] of Object.entries(o)) if (!CHILD.includes(k) && v && typeof v === 'object') visit(Array.isArray(v) ? v : { [k]: v }, gOf(k, inherit), depth + 1);   // 맨 위에 다른 표가 더 있을 수 있다
      return;
    }
    const c = normClip(o, inherit);
    if (c.n !== undefined) { out.push(c); return; }
    if (depth < 3) for (const [k, v] of Object.entries(o)) {   // {soccer:[…], fight:[…]} · {shot:{…}, pass:{…}} · {yi_sunsin:{actionId, clips:[…]}}
      if (Array.isArray(v)) visit(v, gOf(k, inherit), depth + 1);
      else if (v && typeof v === 'object') {
        const inh = gOf(k, inherit), cc = kidsOf(v) ? {} : normClip(v, inh);
        if (!kidsOf(v) && cc.n === undefined && NAME_RE.test(k) && !HEROES.has(k) && !(k in GROUP_SYN) && !NEW_GROUPS.includes(k) && (cc.id !== undefined || cc.alias || cc.mirror)) { cc.n = k; out.push(cc); }
        else visit(v, inh, depth + 1);
      }
    }
  };
  // 재사용 · 거울상을 따로 적은 표: {aliases:{이름: 대상}} · {mirrors:[{n, mirror}]} …
  const side = (v, field) => {   // 이름과 대상이 같은 줄({name:'idle', from:'idle'})은 "있는 클립을 그대로 쓴다"는 적어 두기일 뿐이라 넘어간다
    const one = (x, n0) => { const c = normClip(x), tgt = c[field] ?? first(x, 'of', 'from', 'target', 'to'), n = n0 ?? c.n ?? (typeof x.name === 'string' ? x.name : undefined); delete c.from; delete c.to; if (typeof n === 'string' && typeof tgt === 'string' && n !== tgt) out.push({ ...c, n, [field]: tgt }); };
    if (Array.isArray(v)) { for (const x of v) if (x && typeof x === 'object') one(x); }
    else if (v && typeof v === 'object') for (const [n, x] of Object.entries(v)) { if (typeof x === 'string') { if (x !== n) out.push({ n, [field]: x }); } else if (x && typeof x === 'object') one(x, n); }
  };
  const rest = { ...plan };
  for (const k of ['aliases', 'alias', 'reuse']) if (rest[k] && typeof rest[k] === 'object') { side(rest[k], 'alias'); delete rest[k]; }
  for (const k of ['mirrors', 'mirror']) if (rest[k] && typeof rest[k] === 'object') { side(rest[k], 'mirror'); delete rest[k]; }
  try { visit(Array.isArray(plan) ? plan : rest, {}, 0); } catch (e) { warn('clip_plan.json 을 읽다 멈춤: ' + e.message); }
  return out;
}

/**
 * 목록을 읽는다. 돌려주는 값 {clips, aliases, mirrors, warnings, havePlan, refs(배정표가 이름만 가리킨 클립), states([상태, 클립 이름] — 배정표의 states)}
 *   clips   : 자료가 있는 클립 (id 가 있고 alias · mirror 가 아닌 것). 원본(raw.json)이 있는지는 build.mjs 가 본다
 * opt: {plan: 다른 배정표 경로, overrides: 다른 덮어쓰기 경로}
 */
export function loadSpec(opt = {}) {
  const warnings = [], warn = (s) => warnings.push(s);
  let plan = null, havePlan = false;
  try { plan = C.readJSON(opt.plan ?? C.DIRS.plan, null); havePlan = plan != null; }
  catch (e) { warn('clip_plan.json 을 읽지 못했습니다 (쓰는 중일 수 있습니다) — 덮어쓰기만으로 만듭니다: ' + e.message.split('\n')[0]); }
  const ov = C.readJSON(opt.overrides ?? C.DIRS.overrides, {}) ?? {};
  const by = new Map();
  const refs = new Set();   // 배정표가 이름만 가리킨 클립 (launches · guards … 의 {clip:'sp_overhead'}) — 정의가 아니다. build.mjs 가 끝에 실제로 있는지 본다
  for (const c of readPlan(plan, warn)) {
    if (!NAME_RE.test(c.n)) { warn(`배정표: 이름 '${c.n}' 은 쓸 수 없습니다 (소문자 · 숫자 · _)`); continue; }
    if (c.id === undefined && !c.alias && !c.mirror) { refs.add(c.n); continue; }
    if (by.has(c.n)) warn(`배정표: '${c.n}' 이 두 번 나옵니다 — 뒤의 것을 씁니다`);
    by.set(c.n, { ...c, _from: 'plan' });
  }
  const states = plan && typeof plan.states === 'object' && !Array.isArray(plan.states) ? Object.entries(plan.states).filter(([, v]) => typeof v === 'string') : [];
  const ovClips = Array.isArray(ov.clips) ? ov.clips.map((o) => [first(o, 'n', 'name'), o]) : Object.entries(ov.clips ?? {});
  for (const [n, o] of ovClips) {
    if (typeof n !== 'string' || !NAME_RE.test(n)) { warn(`overrides: 이름 '${n}' 은 쓸 수 없습니다`); continue; }
    if (o === null || o === false) { by.delete(n); continue; }   // 배정표의 줄을 뺀다
    const base = by.get(n) ?? { _from: 'overrides' }, c = normClip({ ...o, n }, base);
    if (o.cut === null) delete c.cut; if (o.alias === null) delete c.alias; if (o.mirror === null) delete c.mirror;
    by.set(n, c);
  }
  for (const [field, table] of [['alias', ov.aliases], ['mirror', ov.mirrors]]) {
    for (const [n, x] of Object.entries(table ?? {})) {
      if (!NAME_RE.test(n)) { warn(`overrides: 이름 '${n}' 은 쓸 수 없습니다`); continue; }
      if (x === null) { by.delete(n); continue; }
      const o = typeof x === 'string' ? { [field]: x } : x, c = normClip({ ...o, n }, {});
      if (typeof c[field] !== 'string') { warn(`overrides.${field}es: '${n}' 의 대상이 없습니다`); continue; }
      by.set(n, { ...c, _from: 'overrides' });
    }
  }
  for (const n of ov.drop ?? []) by.delete(n);

  const clips = [], aliases = [], mirrors = [];
  for (const c of by.values()) {
    if (c.alias && c.mirror) { warn(`'${c.n}': alias 와 mirror 를 함께 적었습니다 — mirror 를 씁니다`); delete c.alias; }
    if (c.g !== undefined && !NEW_GROUPS.includes(c.g)) { const g = GROUP_SYN[String(c.g).toLowerCase()]; if (g) c.g = g; else { warn(`'${c.n}': 묶음 '${c.g}' 은 이 도구가 만들지 않습니다 (${NEW_GROUPS.join(' ')}) — 기본 묶음에 넣습니다`); delete c.g; } }
    if (c.mirror) { mirrors.push({ n: c.n, mirror: c.mirror, ...(c.g ? { g: c.g } : {}), ...(c.use ? { use: c.use } : {}), ...(c.speed != null ? { speed: c.speed } : {}), ...(c.meta ? { meta: c.meta } : {}) }); continue; }
    if (c.alias) { aliases.push({ n: c.n, alias: c.alias, ...(c.g ? { g: c.g } : {}), ...(c.use ? { use: c.use } : {}), ...(c.speed != null ? { speed: c.speed } : {}), ...(c.meta ? { meta: c.meta } : {}) }); continue; }
    if (c.id === undefined) { warn(`'${c.n}': 원본 번호(id)가 없습니다 — 건너뜀`); continue; }
    if (c.kind !== undefined && !KINDS[c.kind]) { const k = KIND_SYN[String(c.kind).toLowerCase()]; if (k) c.kind = k; else { const k2 = guessKind(c.n, c.g); warn(`'${c.n}': 모르는 kind '${c.kind}' — 이름에서 짐작한 '${k2}' 로 봅니다 (${Object.keys(KINDS).join(' ')})`); c.kind = k2; } }
    if (c.kind === undefined) { c.kind = guessKind(c.n, c.g); c._kindGuessed = true; }
    c.g ??= KINDS[c.kind].g;
    if (c.limb && !c.limb.split(',').every((l) => [...C.LIMBS, 'hands', 'feet'].includes(l))) { warn(`'${c.n}': 모르는 부위 '${c.limb}' — 자동으로 찾습니다`); delete c.limb; }
    clips.push(c);
  }
  return { clips, aliases, mirrors, warnings, havePlan, refs: [...refs], states };
}
