#!/usr/bin/env node
// 풍운축구 로스터 문서 생성기 — node herokick/tools/gen_roster_md.mjs [출력 경로]
// src/data/roster.json(데이터)과 src/data/balance.js(위력 범위·격돌 공식 상수)를 읽어 docs/ROSTER.md 를 통째로 다시 쓴다.
// 문서 안의 표·분포·계산값은 모두 데이터에서 뽑고, 사람이 쓴 문장(팀 설명·출처표·인물 기준)은 이 파일 안에 둔다.
// 문장이 가리키는 기술·대사가 데이터에 없으면 멈춘다 — 데이터를 고치면 이 파일도 함께 고쳐야 한다는 뜻이다.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { BALANCE } from '../src/data/balance.js';
import { PITCHES } from '../src/data/pitches.js';

const here = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.join(here, '..');
const out = process.argv[2] ? path.resolve(process.argv[2]) : path.join(ROOT, 'docs', 'ROSTER.md');
const data = JSON.parse(fs.readFileSync(path.join(ROOT, 'src', 'data', 'roster.json'), 'utf8'));
const { teams, heroes, specials, summons } = data;

// ── 찾기 도우미 (없으면 멈춘다) ──────────────────────────────────────────────
const fail = (msg) => { throw new Error(`gen_roster_md: ${msg}`); };
const heroById = new Map(heroes.map((h) => [h.id, h]));
const specialById = new Map(specials.map((s) => [s.id, s]));
const summonById = new Map(summons.map((s) => [s.id, s]));
const pitchName = new Map(PITCHES.map((p) => [p.id, p.name]));
const H = (id) => heroById.get(id) || fail(`영웅 없음: ${id}`);
const S = (id) => specialById.get(id) || fail(`필살기 없음: ${id}`);
const nm = (id) => `「${S(id).name}」`;
// 조사: 앞말의 받침에 따라 과/와, 을/를, 이/가, 은/는, 으로/로 를 고른다
const lastCode = (word) => String(word).trim().slice(-1).charCodeAt(0);
const batchim = (word) => { const c = lastCode(word); return c >= 0xac00 && c <= 0xd7a3 && (c - 0xac00) % 28 !== 0; };
const rieul = (word) => { const c = lastCode(word); return c >= 0xac00 && c <= 0xd7a3 && (c - 0xac00) % 28 === 8; };
const JOSA = { 과: ['과', '와'], 을: ['을', '를'], 이: ['이', '가'], 은: ['은', '는'] };
const josa = (word, t) => (t === '으로' ? (batchim(word) && !rieul(word) ? '으로' : '로') : JOSA[t][batchim(word) ? 0 : 1]);
const nmj = (id, t) => nm(id) + josa(S(id).name, t);
const st = (id, k) => { const v = H(id).stats[k]; if (!Number.isInteger(v)) fail(`능력치 없음: ${id}.${k}`); return v; };
const statSum = (h) => Object.values(h.stats).reduce((a, b) => a + b, 0);
const count = (arr, f) => arr.reduce((m, x) => { const k = f(x); m[k] = (m[k] || 0) + 1; return m; }, {});
const sortedCounts = (obj, keys) => keys.map((k) => [k, obj[k] || 0]).sort((a, b) => b[1] - a[1]);
const fmtCounts = (obj, keys) => sortedCounts(obj, keys).map(([k, n]) => `\`${k}\` ${n}`).join(' · ');
const pct = (x) => `${Math.round(x * 100)}`;
const fix1 = (x) => (Math.round(x * 10) / 10).toFixed(1);
const sign = (x) => (x > 0 ? `+${fix1(x)}` : fix1(x).replace('-', '−'));

const ROLE_KO = { GK: '골키퍼', DF: '수비수', MF: '미드필더', FW: '공격수' };
const KIND_KO = { shot: '슛', dribble: '돌파', defense: '수비', save: '세이브', ultimate: '궁극기' };
const ELEM_KO = { fire: '불', water: '물', wind: '바람', earth: '흙', thunder: '번개', light: '빛', dark: '어둠', ice: '얼음', steel: '강철', spirit: '영혼' };
const SHOT_ARCH = ['blast', 'curve', 'drop', 'split', 'ground', 'zigzag', 'giant', 'vanish'];
const ARCH = { shot: SHOT_ARCH, dribble: ['dash', 'whirl', 'blink', 'ride', 'clone'], defense: ['shock', 'rush', 'pull', 'wall', 'freeze'], save: ['wall', 'catch', 'punch', 'time'], ultimate: SHOT_ARCH };
const ELEMENTS = Object.keys(ELEM_KO);
const LAUNCHES = ['overhead', 'volley', 'spin', 'stomp', 'charge', 'heel', 'flying', 'header', 'skyfall', 'rapid', 'summon'];
const GUARDS = ['palm', 'rampart', 'slash', 'vortex', 'roar', 'timestop'];
const IMPACTS = ['flash', 'shock', 'crack', 'burst', 'freeze'];
const CAMERAS = ['orbit', 'low', 'top', 'side', 'dolly'];
const KINDS = ['shot', 'dribble', 'defense', 'save', 'ultimate'];

// ── 사람이 쓴 문장 ───────────────────────────────────────────────────────────
const TAGLINE = { kor: '버티다가 한 방', jpn: '속도와 한칼', chn: '힘과 지략', fra: '포격 축구', eng: '전설과 기교', ita: '변화무쌍', gre: '정면 승부', egy: '태양과 모래' };

const TEAM_PROSE = {
  kor: () => `이순신의 ${nmj('hagikjin', '과')} 강감찬의 ${nm('gwiju_whirlwind')} 쳐내기로 골문 앞을 잠그고, 패스 ${st('sejong', 'pass')} 의 세종대왕이 공을 풀어 준다. 마무리는 힘 ${st('gwanggaeto', 'power')} 광개토대왕의 ${nm('earth_cleaver')} 지면탄과 선덕여왕의 ${nm('cheomseongdae_meteor')} 낙하 슛. 주장이 수비수라서 궁극기 ${nmj('turtle_ship_charge', '은')} 자기 진영 깊은 곳에서 일직선으로 뚫고 나가는 역습 무기가 된다.`,
  jpn: () => `속도 ${st('minamoto_yoshitsune', 'speed')} 의 요시쓰네가 ${nm('eight_boat_leap')} 순간이동과 ${nm('hiyodorigoe_drop')} 낙하 슛으로 흔들고, 슛 ${st('miyamoto_musashi', 'shot')} 의 무사시가 ${nm('niten_twin_shadow')} 분열 슛과 땅을 가르는 궁극기 ${nmj('ganryu_cleave', '으로')} 끝낸다. 패스 ${st('katsushika_hokusai', 'pass')} 의 호쿠사이는 ${nm('great_wave')} 감아차기와 ${nmj('brush_doubles', '으로')} 공을 나르는 연결 고리이고, 토모에 고젠의 ${nmj('naginata_cyclone', '이')} 중앙을 쓸어 낸다. 킨타로는 잡지 않고 힘으로 쳐내는 골키퍼라 흘러나온 공을 다투는 일이 잦다.`,
  chn: () => `진시황의 ${nm('great_wall_save')} 성벽 세이브와 항우의 ${nm('uproot_mountains')} 충격파로 중앙이 가장 단단하다. 패스 ${st('zhuge_liang', 'pass')}·기술 ${st('zhuge_liang', 'tech')} 의 제갈량이 ${nm('straw_boat_arrows')}, ${nm('southeast_wind')}, ${nmj('empty_fort', '으로')} 경기 흐름을 주무르고, 힘 ${st('guan_yu', 'power')}·슛 ${st('guan_yu', 'shot')} 의 관우가 ${nm('seven_armies_flood')} 물결 지면탄으로 정면에서 밀어붙인다. 화목란은 ${nm('two_hares')} 분신 돌파와 ${nm('guanshan_flight')} 얼음 낙하 슛으로 변칙을 더한다.`,
  fra: () => `슛 ${st('napoleon', 'shot')} 의 나폴레옹이 직선 포탄 ${nmj('toulon_cannonade', '과')} 분열 궁극기 ${nmj('emperors_battery', '으로')} 멀리서도 골문을 두드린다. 달타냥은 ${nm('musketeer_lunge')} 지그재그 슛과 분신으로 수비를 흔들고, 능력치가 고른 잔 다르크가 ${nmj('banner_charge', '과')} ${nmj('lily_rampart', '으로')} 공수 양쪽을 받친다. 뒤는 샤를마뉴의 ${nmj('twelve_paladins', '과')} 롤랑의 ${nmj('oliphant_blast', '이')} 지킨다.`,
  eng: () => `아서 왕의 ${nm('excalibur_flash')} 직선탄과 하늘에서 내리꽂는 궁극기 ${nmj('sword_from_the_stone', '이')} 주포다. 로빈 후드는 ${nm('vanishing_arrow')} 사라지는 슛과 ${nmj('merry_snatch', '으로')} 빈틈을 만들고, 패스 ${st('elizabeth_i', 'pass')} 의 엘리자베스 1세가 ${nm('fireships_of_calais')} 분열 슛과 ${nmj('tilbury_speech', '으로')} 흐름을 조율한다. 부디카의 ${nm('queens_chariot')} 돌진이 뒤를 지키고, 넬슨은 ${nm('nelson_touch')} 물의 손으로 공을 잡아 바로 역습을 연다.`,
  ita: () => `슛 ${st('julius_caesar', 'shot')}·패스 ${st('julius_caesar', 'pass')} 의 카이사르가 직접 넣기도 하고 뿌리기도 하는 지휘관형 공격수다. 거대한 주사위 슛 ${nm('alea_iacta_est')}, 번개 지그재그 궁극기 ${nm('veni_vidi_vici')}, 다 빈치의 ${nm('ornithopter_flight')}, 로물루스의 ${nm('she_wolf_run')}까지 공격 방식이 가장 다양하다. 스파르타쿠스의 ${nmj('vesuvius_bomb', '은')} 소유자가 예로 든 ‘오버헤드킥 → 섬광 → 불꽃 슛’ 그대로이고, ${nm('broken_chains')} 충격파와 마르쿠스 아우렐리우스의 시간 정지 세이브가 뒤를 받친다.`,
  gre: () => `레오니다스의 ${nm('molon_labe')} 방패 캐치, 헤라클레스의 ${nm('nemean_grapple')}, 알렉산드로스의 ${nmj('macedonian_phalanx', '으로')} 수비 필살기가 묵직하다. 공격은 속도 ${st('achilles', 'speed')} 아킬레우스의 ${nm('pelian_spear')} 오버헤드 직선탄과 알렉산드로스의 ${nmj('issus_lightning', '이')} 정면을 뚫는다. 오디세우스만은 예외로, ${nm('trojan_horse_gift')}·${nm('nobody')}·${nmj('siren_song', '으로')} 상대를 속이는 꾀돌이다.`,
  egy: () => `슛 ${st('ramesses_ii', 'shot')} 의 람세스 2세가 ${nm('kadesh_arrows')} 분열 슛, ${nm('victory_in_thebes')} 전차 돌파, ${nm('colossus_step')} 충격파, ${nm('sun_of_abu_simbel')} 궁극기까지 혼자서 네 가지를 해낸다. 기술 ${st('cleopatra', 'tech')} 의 클레오파트라는 ${nm('nile_night_current')} 감아차기와 순간이동, 속도 ${st('tutankhamun', 'speed')} 의 투탕카멘은 ${nm('golden_scarab')} 지그재그 슛과 모래 회오리로 수비를 흔든다. 쿠푸는 ${nm('eternal_pyramid')} 안의 시간을 멈춰 공을 집어 든다.`,
};

// 같은 팀 다섯 명이 화면에서 한눈에 갈리도록 잡은 실루엣과 색 (lookPrompt 의 요약)
const SILHOUETTE = {
  gang_gamchan: '작은 키의 백발 노장 · 짙은 자줏빛 관복 · 검은 관모 · 갈색 장갑',
  yi_sunsin: '놋쇠 못이 박힌 짙은 남색 갑옷 · 붉은 술 달린 둥근 쇠 투구',
  sejong: '붉은 용무늬 웃옷 · 뒤에 작은 날개 둘이 솟은 낮은 관',
  gwanggaeto: '넓은 어깨 · 쇠 비늘 갑옷 · 불꽃 장식 금동 투구',
  seondeok: '흰 웃옷과 금빛 장화 · 틀어 올린 머리 위 금 머리띠 관',
  kintaro: '다부진 몸 · 붉은 배두렁이 조끼와 맨팔 · 단발',
  tomoe_gozen: '검게 옻칠한 갑옷 · 연분홍 소매와 바지 · 짧게 묶어 올린 머리',
  katsushika_hokusai: '마른 노인 · 하늘색 파도무늬 겉옷 · 둥근 천 두건',
  miyamoto_musashi: '소매를 걷어 올린 짙은 감색 웃옷 · 거칠게 묶은 머리',
  minamoto_yoshitsune: '가장 작은 몸 · 흰 웃옷과 연보라 바지 · 턱끈 맨 검은 모자',
  qin_shi_huang: '검은 웃옷 · 위가 평평한 검은 관 · 검은 장갑',
  xiang_yu: '가장 큰 덩치 · 검은 쇠 비늘 갑옷 · 짙은 붉은 바지',
  zhuge_liang: '키 크고 마른 선비 · 학 깃털 무늬 흰 웃옷',
  guan_yu: '대춧빛 얼굴과 쇄골까지 오는 검은 수염 · 청록 웃옷과 황금 갑옷',
  hua_mulan: '붉은 웃옷 위 갈색 가죽 조끼 · 높이 묶은 머리',
  charlemagne: '큰 키 · 흰 수염 · 파란 웃옷과 금테 왕관 · 갈색 장갑',
  roland: '사슬 갑옷 위 파란 겉옷 · 코 가리개 투구',
  jeanne_darc: '은빛 판금 갑옷과 흰 겉옷 · 투구 없는 갈색 단발',
  napoleon: '옆으로 쓴 이각모 · 짧은 파란 군복과 흰 승마 바지',
  dartagnan: '깃털 꽂은 모자 · 파란 조끼 겉옷 · 끝이 말린 콧수염',
  nelson: '앞뒤로 쓴 이각모 · 짙은 감색 해군복 · 장밋빛 어깨띠 · 흰 장갑',
  boudica: '붉은 머리 쪽 · 장밋빛 체크무늬 옷 · 어깨만 덮는 털가죽',
  elizabeth_i: '붉은 올림머리와 흰 주름 깃 · 장밋빛·금빛 비단 웃옷 · 흰 장화',
  king_arthur: '은빛 갑옷 · 흰 겉옷의 장밋빛 용 · 어깨만 덮는 장밋빛 덧옷',
  robin_hood: '장밋빛 깃털의 뾰족 모자 · 적갈색 웃옷과 가죽 조끼',
  marcus_aurelius: '곱슬 수염 · 자주색 민소매 웃옷과 비스듬한 흰 띠 · 갈색 장갑',
  spartacus: '맨 가슴 · 왼쪽 어깨에만 청동 보호대',
  leonardo_da_vinci: '흰 수염 노신사 · 적갈색 웃옷 · 납작한 자주 베레모',
  julius_caesar: '금빛 가슴 갑옷 · 어깨만 덮는 자주색 덧옷 · 월계관',
  romulus: '늑대 머리 털가죽 두건 · 흰 웃옷과 가죽 가슴받이',
  leonidas: '청록 볏 단 청동 투구 · 어깨만 덮는 진홍 덧옷 · 가죽 장갑',
  heracles: '가장 큰 덩치 · 사자 머리 두건 · 맨 가슴',
  odysseus: '달걀 모양 펠트 모자 · 흰 웃옷과 비스듬한 청록 띠',
  alexander: '사자 갈기 같은 금갈색 머리 · 흰 리넨 갑옷과 청록 어깨 덧옷',
  achilles: '투구 없는 짧은 금발 · 청동 갑옷 · 오른발 뒤꿈치의 청록 띠',
  khufu: '흰 리넨 두건과 의례용 턱수염 · 사암빛 웃옷 · 갈색 장갑',
  hatshepsut: '턱선 단발과 새 날개 모양 머리띠 관 · 청록 웃옷',
  cleopatra: '구슬 단 땋은 단발 · 흰 웃옷 · 뱀 모양 금 팔찌',
  ramesses_ii: '둥근 푸른 전투 왕관 · 금빛 비늘 갑옷',
  tutankhamun: '작은 몸 · 금색과 파란색 줄무늬 두건 · 흰 웃옷',
};

// 실제로 전해지는 말·고전 구절에서 온 대사. match 의 낱말이 그 영웅의 대사·기술 이름(주장이면 팀 구호까지)에 있어야 한다.
const QUOTE_SOURCES = [
  { hero: 'gang_gamchan', match: ['별이 떨어진 자리'], text: '허허, 별이 떨어진 자리에 골이 났구나', src: '그가 태어난 집에 큰 별이 떨어졌다는 『고려사』 열전의 이야기(낙성대 전설)를 살린 말' },
  { hero: 'yi_sunsin', match: ['필사즉생', '열두 척의 배'], text: '필사즉생 / 신에게는 아직 열두 척의 배가 있사옵니다 (팀 구호 “죽기를 각오하면 반드시 산다”)', src: '『난중일기』 정유년(1597) 9월 15일의 ‘必死則生 必生則死’, 명량 해전을 앞두고 올린 장계의 ‘今臣戰船 尙有十二’(이분 『행록』, 『이충무공전서』)' },
  { hero: 'sejong', match: ['나랏말싸미', '스물여덟 자를 만드노니'], text: '나랏말싸미 / 새로 스물여덟 자를 만드노니', src: '『훈민정음』 언해본 서문(‘나랏말ᄊᆞ미’, ‘새로 스믈여듧 字ᄅᆞᆯ 맹ᄀᆞ노니’)을 오늘 말로 옮긴 것' },
  { hero: 'tomoe_gozen', match: ['한 사람이 천을 당한다'], text: '한 사람이 천을 당한다', src: '「헤이케 이야기」 9권 「기소의 최후」가 토모에를 ‘一人当千’의 무사라 일컬은 구절' },
  { hero: 'katsushika_hokusai', match: ['다섯 해만 더'], text: '하늘이 다섯 해만 더 준다면 더 멋진 골도 그릴 텐데', src: '이지마 교신 『가쓰시카 호쿠사이전』(1893)이 전하는 그의 마지막 말 ‘하늘이 다섯 해만 더 살게 해 준다면 참된 화가가 될 수 있을 텐데’를 경기 대사로 고친 것' },
  { hero: 'miyamoto_musashi', match: ['천 일의 단, 만 일의 련'], text: '천 일의 단, 만 일의 련 (팀 구호 “천 일의 단련, 만 일의 연마”)', src: '『오륜서』 물의 권 ‘千日の稽古を鍛とし、万日の稽古を練とす’' },
  { hero: 'minamoto_yoshitsune', match: ['사슴도 네 발, 말도 네 발'], text: '사슴도 네 발, 말도 네 발이다', src: '이치노타니의 벼랑 내려가기 장면. 『겐페이 성쇠기』 등 「헤이케 이야기」 계열 군담이 전하는 말' },
  { hero: 'xiang_yu', match: ['역발산기개세'], text: '역발산기개세', src: '「해하가」 ‘力拔山兮氣蓋世’ (『사기』 「항우 본기」)' },
  { hero: 'hua_mulan', match: ['관산을 나는 듯', '나란히 달리면', '철컥철컥'], text: '관산을 나는 듯 넘어 / 나란히 달리면 누가 알아보랴 / 철컥철컥, 실을 당겨라', src: '「목란사」의 ‘關山度若飛’, 끝 구절 ‘雙兔傍地走 安能辨我是雄雌’, 첫 구절 ‘唧唧復唧唧’(베 짜는 소리)을 살린 말' },
  { hero: 'napoleon', match: ['프랑스어가 아니다', '가장 끈질긴 자'], text: '불가능? 그것은 프랑스어가 아니다 / 승리는 가장 끈질긴 자의 것이다 (팀 구호 “불가능은 없다”)', src: '1813년 르마루아 장군에게 보낸 편지의 ‘cela n’est pas français’. 뒤의 말은 나폴레옹의 말로 널리 전해지나 정확한 출전이 확인되지 않은 격언이라 “전해지는 말”로만 쓴다' },
  { hero: 'dartagnan', match: ['모두는 하나를 위해'], text: '모두는 하나를 위해, 하나는 모두를 위해', src: '뒤마의 소설 『삼총사』(1844)의 ‘Tous pour un, un pour tous’ — 실존 인물의 말이 아니라 소설 속 말' },
  { hero: 'nelson', match: ['맡은 바를 다하라', '의무를 다했을 뿐'], text: '저마다 맡은 바를 다하라 / 의무를 다했을 뿐이오 (팀 구호와 같음)', src: '트라팔가르 해전의 깃발 신호 ‘England expects that every man will do his duty’와 그 해전에서 남긴 말 ‘Thank God, I have done my duty’를 살린 말' },
  { hero: 'elizabeth_i', match: ['왕의 심장과 배짱'], text: '내게는 왕의 심장과 배짱이 있노라', src: '1588년 틸버리 연설 ‘I have the heart and stomach of a king’' },
  { hero: 'marcus_aurelius', match: ['가로막는 것이 곧 길'], text: '가로막는 것이 곧 길이 된다', src: '『명상록』 5권 20절' },
  { hero: 'julius_caesar', match: ['주사위는 던져졌다', '왔노라, 보았노라, 이겼노라'], text: '주사위는 던져졌다 / 왔노라, 보았노라, 이겼노라 (팀 구호와 같음. 골 대사 “넣었노라”는 이를 비튼 것)', src: '수에토니우스 『황제 열전』과 플루타르코스 『영웅전』이 전하는 ‘alea iacta est’, ‘veni, vidi, vici’' },
  { hero: 'leonardo_da_vinci', match: ['자연이 가장 좋은 스승'], text: '자연이 가장 좋은 스승이라네', src: '『회화론』으로 묶인 공책 글에서 남의 그림만 따라 그리는 화가는 ‘자연의 손자’일 뿐이라며 자연에게 배우라고 한 생각을 줄여 옮긴 말 — 원문 그대로의 문장은 아니다' },
  { hero: 'leonidas', match: ['와서 가져가라'], text: '와서 가져가라 (그리스 팀 구호와 같음)', src: '플루타르코스 『스파르타인의 말』의 ‘μολὼν λαβέ’' },
  { hero: 'odysseus', match: ['아무도 아니'], text: '내 이름은 ‘아무도 아니’라오', src: '「오디세이아」 9권, 키클롭스에게 댄 가짜 이름 ‘우티스(Οὖτις)’' },
  { hero: 'achilles', match: ['노래하라, 나의 분노를'], text: '노래하라, 나의 분노를', src: '「일리아스」 첫 구절 ‘노래하소서, 여신이여, 아킬레우스의 분노를’을 아킬레우스 자신의 말로 바꾼 것' },
  { hero: 'khufu', match: ['피라미드 앞에서는 멈춘다'], text: '시간조차 피라미드 앞에서는 멈춘다', src: '아랍 속담으로 전하는 말 ‘사람은 시간을 두려워하고, 시간은 피라미드를 두려워한다’를 고친 것' },
  { hero: 'ramesses_ii', match: ['왕 중의 왕', '테베의 승리'], text: '왕 중의 왕 / 달려라, 테베의 승리여 (돌파 기술 이름 「테베의 승리」도 같은 바탕)', src: '디오도로스 『역사 총서』 1권이 전하는 비문의 ‘왕 중의 왕’, 카데시 전투 기록이 전하는 람세스 2세의 전차 말 이름 ‘테베의 승리’' },
];

const FEMALE = ['seondeok', 'tomoe_gozen', 'hua_mulan', 'jeanne_darc', 'boudica', 'elizabeth_i', 'hatshepsut', 'cleopatra'];
// 군마 소환물의 영웅별 재질 색
const HORSE_TINT = { gaemamusa_sally: '광개토대왕의 철갑마', thousand_li_ride: '관우의 붉은 말', alps_crossing: '나폴레옹의 흰 말', bucephalus: '알렉산드로스의 검은 말' };

// 이번 검토에서 이름을 바꾼 기술: 지금 id → 예전 이름
const RENAMED = {
  gwiju_whirlwind: '귀주의 남풍', uldolmok_whirlpool: '명량 회오리', earth_cleaver: '대륙 가르기', gaemamusa_sally: '개마무사 돌격',
  twin_blade_pinwheel: '이천일류 회전 베기', guanshan_flight: '찬 빛 유성', lily_rampart: '오를레앙 성벽', pendragon_flame: '펜드래건의 포효',
  greenwood_hide_and_seek: '숲 그림자 건너뛰기', vanishing_arrow: '셔우드의 사라진 화살', blueprint_spiral: '황금 나선', seven_hills_leap: '마르스의 창',
  outrun_the_wind: '발 빠른 질주', nile_night_current: '나일의 코브라', victory_in_thebes: '카데시 전차', golden_scarab: '황금 마스크', armored_car: '다 빈치 전차',
};
// 이번 검토 전의 위력(문서의 비교용 기록). 지금 데이터와 비교해 바뀐 폭을 보여 준다.
const OLD_POWER = { fwShot: [82, 90], save: [82, 90], timeSave: 88, napoleonShot: 90 };

// ── 데이터 점검: 문장이 가리키는 것들이 실제로 있는지 ─────────────────────────
for (const t of teams) { if (!TAGLINE[t.id] || !TEAM_PROSE[t.id]) fail(`팀 문장이 없음: ${t.id}`); if (!pitchName.has(t.homePitch)) fail(`경기장 없음: ${t.homePitch}`); }
for (const h of heroes) if (!SILHOUETTE[h.id]) fail(`실루엣 문장이 없음: ${h.id}`);
for (const id of Object.keys(SILHOUETTE)) H(id);
for (const id of FEMALE) H(id);
const teamOfCaptain = new Map(teams.map((t) => [t.captain, t]));
for (const q of QUOTE_SOURCES) {
  const h = H(q.hero);
  const pool = [h.voice.shout, h.voice.goal, h.voice.hit, ...specials.filter((s) => s.hero === h.id).flatMap((s) => [s.quote, s.name])];
  if (teamOfCaptain.has(h.id)) pool.push(teamOfCaptain.get(h.id).motto);
  if (h.team === 'gre') pool.push(teams.find((t) => t.id === 'gre').motto);
  for (const m of q.match) if (!pool.some((x) => String(x).includes(m))) fail(`출처표의 “${m}” 가 ${h.name} 의 대사에 없음`);
}
for (const id of Object.keys(RENAMED)) S(id);
for (const id of Object.keys(HORSE_TINT)) if (S(id).summon !== 'war_horse') fail(`${id} 는 군마를 쓰지 않음`);

// ── 격돌 공식 (GDD 9.7, 상수는 balance.js) ────────────────────────────────────
const P = BALANCE.special.power;
const GK = BALANCE.gk;
const TIMING = BALANCE.special.gkPrompt.bonus;
const SAVE = BALANCE.special.save;
const CL = BALANCE.special.clash;
const clamp01 = (x) => Math.max(0, Math.min(1, x));
const distF = (d) => Math.max(P.distMin, Math.min(P.distMax, P.distMax - P.distSlope * (d - P.distRef)));
const archBonus = (a) => (a === 'drop' ? BALANCE.special.shot.drop.powerBonus : a === 'giant' ? BALANCE.special.shot.giant.powerBonus : 0);
function shotS(sp, d, powerOverride) {
  const h = H(sp.hero);
  const ult = sp.kind === 'ultimate' ? BALANCE.special.ultimate.powerBonus : 0;
  return (powerOverride ?? sp.power) * distF(d) + P.perShotStat * (h.stats.shot - 5) + archBonus(sp.archetype) + ult;
}
const POS = { near: GK.position.nearBonus, mid: 0, far: -GK.position.farPenalty };
const POS_KO = { near: '위치 좋음', mid: '위치 보통', far: '위치 나쁨' };
const TIMING_KO = { perfect: '타이밍 완벽', good: '타이밍 좋음', ok: '타이밍 보통', miss: '헛누름' };
function gkNone(gkId, pos) { return GK.normalSave.base + GK.normalSave.perDef * H(gkId).stats.defense + POS[pos]; }
function gkSave(save, shotSp, timing, pos) {
  const h = H(save.hero);
  let g = save.power + GK.saveSpecialPerDef * (h.stats.defense - 5) + TIMING[timing];
  if (save.archetype !== 'catch' && save.archetype !== 'time') g += POS[pos];
  if (save.archetype === 'wall') g += SAVE.wall.matchup[shotSp.archetype] || 0;
  if (save.archetype === 'catch') g += SAVE.catch.matchup[shotSp.archetype] || 0;
  if (save.archetype === 'punch') g += SAVE.punch.powerBonus;
  return g;
}
function outcome(delta, save) {
  if (save?.archetype === 'time') {
    if (delta <= 0) return { goal: 0, parry: 0, catch: 1 };
    const goal = clamp01(delta / SAVE.time.goalSpan);
    return { goal, parry: 1 - goal, catch: 0 };
  }
  const goal = clamp01((delta - CL.goalFrom) / CL.goalSpan);
  let cat = clamp01((CL.catchFrom - delta) / CL.catchSpan);
  let parry = Math.max(0, 1 - goal - cat);
  if (save?.archetype === 'catch') { cat += parry * SAVE.catch.parryToCatch; parry *= 1 - SAVE.catch.parryToCatch; }
  return { goal, parry, catch: cat };
}
const resultCell = (o, save) => (save?.archetype === 'punch' ? `${pct(o.goal)} / 반사 ${pct(o.parry + o.catch)} %` : `${pct(o.goal)} / ${pct(o.parry)} / ${pct(o.catch)} %`);

// ── 문서 조립 ────────────────────────────────────────────────────────────────
const L = [];
const w = (s = '') => L.push(s);
const specialCell = (s) => {
  const parts = [`\`${s.archetype}\``, `\`${s.element}\``, String(s.power)];
  if (s.choreo.launch) parts.push(`발동 \`${s.choreo.launch}\``);
  if (s.choreo.guard) parts.push(`방어 \`${s.choreo.guard}\``);
  if (s.summon) parts.push(`소환 ${summonById.get(s.summon).name}`);
  return `${KIND_KO[s.kind]} **${s.name}** (${parts.join(' · ')})`;
};
const heroLabel = (h) => `${h.name}${teams.some((t) => t.captain === h.id) ? ' ★' : ''}`;

w('# 풍운축구 로스터 — 8개국 40영웅');
w();
w('데이터 원본은 `herokick/src/data/roster.json` 하나다. 이 문서는 `node herokick/tools/gen_roster_md.mjs` 가 그 JSON 과 `src/data/balance.js` 에서 만들어 낸 출력이므로 손으로 고치지 않는다 — JSON 을 고친 뒤 생성기를 다시 돌린다. 숫자와 이름이 다르면 JSON 이 옳다.');
w('검증: `node herokick/tools/validate_roster.mjs` (모든 규칙 통과 시 종료 코드 0).');
w();
w('## 읽는 법');
w();
w('- 포지션: 골키퍼(GK) 1 · 수비수(DF) 1 · 미드필더(MF) 1 · 공격수(FW) 2. 표의 순서가 곧 `lineup` 순서다. ★ 는 주장.');
w('- 능력치: 속도/힘/슛/패스/수비/기술 (각 1–10) = 합. 합은 38–44, 주장이 팀에서 가장 높다.');
w('- 필살기 표기: 종류 **이름** (`원형` · `원소` · 위력 · 동작 · 소환물). 기력 1칸, 궁극기만 3칸. 골키퍼는 세이브 하나, 수비수는 슛·수비, 미드필더와 공격수는 슛·돌파·수비, 주장은 궁극기 추가.');
w('- 원형(archetype)과 원소(element)의 뜻은 `BRIEF.md` 5절을 따른다. `발동`·`방어` 는 5.1절의 연출 동작(`choreo.launch` / `choreo.guard`)이다.');
w('- 위력(power)은 GDD 9절 권장 범위(`balance.js` 의 `BALANCE.special.powerGuide`) 안에 있다. 격돌 계산은 아래 「필살기 위력과 격돌 공식」 절.');
w();
w('## 팀 한눈에');
w();
w('| 팀 | id | 주색 · 보조색 · 강조색 | 홈 경기장 | 주장 | 구호 |');
w('|---|---|---|---|---|---|');
for (const t of teams) w(`| ${t.name} (${t.nameEn}) | \`${t.id}\` | \`${t.colors.primary}\` · \`${t.colors.secondary}\` · \`${t.colors.accent}\` | ${pitchName.get(t.homePitch)} (\`${t.homePitch}\`) | ${H(t.captain).name} | ${t.motto} |`);
w();
w('팀 주색은 색상각이 서로 20° 이상 떨어진 여덟 가지(빨강·남보라·노랑·파랑·장밋빛·자주·청록·주황)이고 잔디와 겹치는 초록 계열은 쓰지 않는다. 나라의 실제 대표 색이 서로 겹치는 팀(파랑 셋, 빨강 셋)이 많아 구분을 먼저 생각해 골랐다. 영웅마다 `lookPrompt` 에 팀 주색 낱말(red · indigo-violet · imperial yellow · royal blue · rose-pink · purple · cyan · orange)이 들어가 있고, 검증기가 이를 확인한다.');
w();

for (const t of teams) {
  const members = t.lineup.map(H);
  const tsp = specials.filter((s) => H(s.hero).team === t.id);
  w(`## ${t.name} · ${t.nameEn} — ${TAGLINE[t.id]}`);
  w();
  w(`- 문장: ${t.flagDesc}`);
  w(`- 홈 경기장: ${pitchName.get(t.homePitch)} · 구호: “${t.motto}”`);
  w();
  w('| 영웅 | 포지션 | 칭호 | 능력치 | 필살기 |');
  w('|---|---|---|---|---|');
  for (const h of members) {
    const sv = h.stats;
    const cells = KINDS.map((k) => h.specials[k]).filter(Boolean).map((id) => specialCell(S(id)));
    w(`| **${heroLabel(h)}**<br>${h.era} | ${ROLE_KO[h.role]} | ${h.title} | ${sv.speed}/${sv.power}/${sv.shot}/${sv.pass}/${sv.defense}/${sv.tech} = ${statSum(h)} | ${cells.join('<br>')} |`);
  }
  w();
  const elem = sortedCounts(count(tsp, (s) => s.element), ELEMENTS).filter(([, n]) => n > 0).slice(0, 3).map(([e, n]) => `${ELEM_KO[e]} ${n}`).join(' · ');
  w(`**팀 색깔.** ${TEAM_PROSE[t.id]()} 많이 쓰는 원소는 ${elem}.`);
  w();
  w(`**실루엣 구분.** ${members.map((h) => `${h.name}(${SILHOUETTE[h.id]})`).join(' / ')}.`);
  w();
}

// 팀 균형
const teamRows = teams.map((t) => {
  const hs = heroes.filter((h) => h.team === t.id);
  const sp = specials.filter((s) => H(s.hero).team === t.id);
  const by = (k) => sp.filter((s) => s.kind === k).reduce((a, s) => a + s.power, 0);
  return { t, stats: hs.reduce((a, h) => a + statSum(h), 0), shot: by('shot'), dribble: by('dribble'), defense: by('defense'), save: by('save'), ultimate: by('ultimate'), total: sp.reduce((a, s) => a + s.power, 0) };
});
const spread = (k) => { const v = teamRows.map((r) => r[k]); return Math.max(...v) / Math.min(...v) - 1; };
w('## 팀 균형');
w();
w('어느 팀도 능력치 합이나 필살기 위력 합에서 다른 팀을 5% 넘게 앞서지 않는다(검증기 규칙). 슛·돌파·수비는 종류별 합도 5% 안에 들도록 맞췄다.');
w();
w('| 팀 | 능력치 합 | 슛 4개 | 돌파 3개 | 수비 4개 | 세이브 | 궁극기 | 위력 합 |');
w('|---|---|---|---|---|---|---|---|');
for (const r of teamRows) w(`| ${r.t.name} | ${r.stats} | ${r.shot} | ${r.dribble} | ${r.defense} | ${r.save} | ${r.ultimate} | ${r.total} |`);
w(`| **최대 ÷ 최소 − 1** | ${pct(spread('stats'))}% | ${pct(spread('shot'))}% | ${pct(spread('dribble'))}% | ${pct(spread('defense'))}% | ${pct(spread('save'))}% | ${pct(spread('ultimate'))}% | ${pct(spread('total'))}% |`);
w();
w('세이브만 차이가 큰 까닭: 시간 정지 세이브(마르쿠스 아우렐리우스·쿠푸)는 위치·역동작을 무시하는 대신 GDD 9.8절대로 위력을 5–10 낮게 준다. 타이밍 좋음·위치 좋음을 넣어 계산한 골키퍼 방어력 G 로 비교하면 여덟 골키퍼가 거의 같다:');
w();
w('| 골키퍼 | 세이브 | 원형 | 위력 | 수비 | G (타이밍 좋음 · 위치 좋음 · 상성 0) |');
w('|---|---|---|---|---|---|');
const dummyShot = { archetype: 'split' };
for (const s of specials.filter((x) => x.kind === 'save')) {
  const h = H(s.hero);
  w(`| ${h.name} | ${s.name} | \`${s.archetype}\` | ${s.power} | ${h.stats.defense} | ${fix1(gkSave(s, dummyShot, 'good', 'near'))} |`);
}
w();
w('`catch`·`time` 은 위치 보정을 받지 않는 대신 나쁜 위치(−10)와 역동작(−8)도 받지 않고, `punch` 는 G +5 를 받는 대신 공을 잡지 못한다. `time` 은 G 가 낮아 보이지만 Δ ≤ 0 이면 100% 캐치이고, Δ > 0 이어도 골 확률이 Δ ÷ 20 이다.');
w();

// 위력과 격돌
const byKind = (k, role) => specials.filter((s) => s.kind === k && (!role || H(s.hero).role === role)).map((s) => s.power);
const rng = (arr) => (Math.min(...arr) === Math.max(...arr) ? `${arr[0]} (모두 같음)` : `${Math.min(...arr)}–${Math.max(...arr)}`);
const G9 = BALANCE.special.powerGuide;
w('## 필살기 위력과 격돌 공식 (GDD 9.7)');
w();
w(`처음 로스터는 위력을 GDD 9절 권장 범위보다 높게 잡았다(공격수 슛 ${OLD_POWER.fwShot.join('–')}, 세이브 ${OLD_POWER.save.join('–')}, 시간 정지 세이브 ${OLD_POWER.timeSave}). 그 값으로 9.7절 격돌 공식을 돌리면 기력 없는 골키퍼를 상대로 공격수 필살 슛이 열에 아홉 넘게 들어가고(아래 표 맨 아랫줄), 시간 정지 세이브는 위치·역동작을 무시하는데도 위력이 가장 높아 9.8절(“power 를 5–10 낮게”)과 어긋났다. GDD 범위를 넓히는 대신 로스터의 위력을 GDD 범위 안으로 내렸다. 그래서 GDD 와 \`balance.js\` 는 바뀌지 않았고, 검증기는 \`balance.js\` 의 \`BALANCE.special.powerGuide\` 를 직접 읽어 범위를 확인한다(\`balance.js\` 가 기준).`);
w();
w('| 종류 | GDD 권장 (`powerGuide`) | 로스터 실제 범위 | 비고 |');
w('|---|---|---|---|');
w(`| 슛 — 공격수 | ${G9.shot.join('–')} | ${rng(byKind('shot', 'FW'))} | 포지션별로 좁힌다: 공격수 > 미드필더 > 수비수 |`);
w(`| 슛 — 미드필더 | ${G9.shot.join('–')} | ${rng(byKind('shot', 'MF'))} | |`);
w(`| 슛 — 수비수 | ${G9.shot.join('–')} | ${rng(byKind('shot', 'DF'))} | 자기 진영에서 쏘면 거리 감쇠를 받는다 |`);
w(`| 돌파 | ${G9.dribble.join('–')} | ${rng(byKind('dribble'))} | 팀마다 합이 같다 |`);
w(`| 수비 | ${G9.defense.join('–')} | ${rng(byKind('defense'))} | 팀마다 합이 같다 |`);
w(`| 세이브 (time 제외) | ${G9.save.join('–')} | ${rng(specials.filter((s) => s.kind === 'save' && s.archetype !== 'time').map((s) => s.power))} | |`);
w(`| 세이브 (time) | ${G9.save.join('–')} | ${rng(specials.filter((s) => s.kind === 'save' && s.archetype === 'time').map((s) => s.power))} | 다른 세이브 평균보다 5–10 낮게 (9.8절) |`);
w(`| 궁극기 | ${G9.ultimate.join('–')} | ${rng(byKind('ultimate'))} | 격돌 때 +${BALANCE.special.ultimate.powerBonus} |`);
w();
w(`**계산 예시** (난수·충전·연타 제외. S = power × f(거리) + ${P.perShotStat}·(슛 − 5) + 원형 보정(\`drop\` +${BALANCE.special.shot.drop.powerBonus}, \`giant\` +${BALANCE.special.shot.giant.powerBonus}) + 궁극기 +${BALANCE.special.ultimate.powerBonus}, f(d) = clamp(${P.distMax} − ${P.distSlope}·(d − ${P.distRef}), ${P.distMin}, ${P.distMax}). 필살기 없는 골키퍼 G = ${GK.normalSave.base} + ${GK.normalSave.perDef}·수비 + 위치, 필살 세이브 G = power + ${GK.saveSpecialPerDef}·(수비 − 5) + 타이밍 + 위치 + 상성. 속임 슛은 골키퍼가 읽었다고 친다.)`);
w();
w('| 상황 | S | G | Δ | 골 / 쳐냄 / 캐치 |');
w('|---|---|---|---|---|');
const ex = [];
const addEx = (label, s, g, save) => { const d = s - g; ex.push(`| ${label} | ${fix1(s)} | ${fix1(g)} | ${sign(d)} | ${resultCell(outcome(d, save), save)} |`); };
{
  const nap = S('toulon_cannonade');
  const qinSave = S('great_wall_save'), nelsonSave = S('nelson_touch'), marcusSave = S('meditations_stillness'), gangSave = S('gwiju_whirlwind');
  const s14 = shotS(nap, 14);
  addEx(`나폴레옹 ${nm('toulon_cannonade')}(${nap.power}, 슛 ${st('napoleon', 'shot')}) 14 m — 기력 없는 진시황(수비 ${st('qin_shi_huang', 'defense')}), 위치 좋음`, s14, gkNone('qin_shi_huang', 'near'));
  addEx(`같은 슛 — 진시황 ${nm('great_wall_save')}(\`wall\`, \`blast\` 에 +8), 타이밍 좋음, 위치 좋음`, s14, gkSave(qinSave, nap, 'good', 'near'), qinSave);
  addEx(`같은 슛 — 넬슨 ${nm('nelson_touch')}(\`catch\`), 타이밍 좋음`, s14, gkSave(nelsonSave, nap, 'good', 'near'), nelsonSave);
  addEx(`같은 슛 — 강감찬 ${nm('gwiju_whirlwind')}(\`punch\`), 타이밍 보통, 위치 보통`, s14, gkSave(gangSave, nap, 'ok', 'mid'), gangSave);
  addEx(`같은 슛 — 마르쿠스 아우렐리우스 ${nm('meditations_stillness')}(\`time\`), 타이밍 좋음`, s14, gkSave(marcusSave, nap, 'good', 'near'), marcusSave);
  addEx(`미드필더 슛 세종대왕 ${nm('hunmin_28')} 16 m — 같은 세이브, 타이밍 좋음`, shotS(S('hunmin_28'), 16), gkSave(marcusSave, S('hunmin_28'), 'good', 'near'), marcusSave);
  const sej = S('hunmin_28');
  addEx(`세종대왕 ${nm('hunmin_28')}(${sej.power}, 슛 ${st('sejong', 'shot')}) 16 m — 기력 없는 레오니다스(수비 ${st('leonidas', 'defense')}), 위치 보통`, shotS(sej, 16), gkNone('leonidas', 'mid'));
  const yi = S('uldolmok_whirlpool');
  addEx(`이순신 ${nm('uldolmok_whirlpool')}(${yi.power}, 슛 ${st('yi_sunsin', 'shot')}) 22 m — 기력 없는 쿠푸(수비 ${st('khufu', 'defense')}), 위치 보통`, shotS(yi, 22), gkNone('khufu', 'mid'));
  const sena = S('cheomseongdae_meteor');
  addEx(`선덕여왕 ${nm('cheomseongdae_meteor')}(\`drop\` ${sena.power}, 슛 ${st('seondeok', 'shot')}) 14 m — 샤를마뉴 ${nm('twelve_paladins')}(\`wall\`, \`drop\` 에 −8), 타이밍 좋음, 위치 좋음`, shotS(sena, 14), gkSave(S('twelve_paladins'), sena, 'good', 'near'), S('twelve_paladins'));
  const ram = S('sun_of_abu_simbel'), khSave = S('eternal_pyramid');
  addEx(`람세스 2세 궁극기 ${nm('sun_of_abu_simbel')}(\`giant\` ${ram.power}) 16 m — 쿠푸 ${nm('eternal_pyramid')}(\`time\`), 타이밍 완벽`, shotS(ram, 16), gkSave(khSave, ram, 'perfect', 'near'), khSave);
  addEx(`(이전 값) 나폴레옹 슛 위력 ${OLD_POWER.napoleonShot}, 14 m — 기력 없는 진시황, 위치 좋음`, shotS(nap, 14, OLD_POWER.napoleonShot), gkNone('qin_shi_huang', 'near'));
}
for (const r of ex) w(r);
w();
w('지금 값에서는 기력 없는 골키퍼를 상대로 한 공격수 필살 슛이 열에 일곱쯤 들어가고(GDD 9.7절 예시와 같은 수준), 필살 세이브와 맞붙으면 타이밍과 상성이 승부를 가른다. 궁극기는 기력 3칸을 쓰는 만큼 시간 정지 세이브로도 거의 막을 수 없다.');
w();

// 원형 분포
const usage = Object.fromEntries(KINDS.map((k) => [k, count(specials.filter((s) => s.kind === k), (s) => s.archetype)]));
w('## 원형 분포');
w();
w('모든 원형이 종류별로 두 번 이상 쓰인다. 궁극기 여덟 개는 슛 원형 여덟 가지를 하나씩 나눠 가졌고, 주장의 궁극기는 자기 필살 슛과 원형이 다르다. 한 팀의 필살 슛 네 개도 원형이 서로 다르다.');
w();
w('| 종류 | 원형별 사용 수 |');
w('|---|---|');
for (const k of KINDS) w(`| ${KIND_KO[k]} (\`${k}\`) | ${fmtCounts(usage[k], ARCH[k])} |`);
w(`| 원소 | ${fmtCounts(count(specials, (s) => s.element), ELEMENTS)} |`);
w();

// 연출
const shotLikes = specials.filter((s) => s.kind === 'shot' || s.kind === 'ultimate');
const saves = specials.filter((s) => s.kind === 'save');
const owner = shotLikes.filter((s) => s.element === 'fire' && s.choreo.launch === 'overhead' && s.choreo.impact === 'flash');
const overheads = shotLikes.filter((s) => s.choreo.launch === 'overhead');
w('## 필살기 연출 (choreo)');
w();
w('`BRIEF.md` 5.1절에 따라 필살기마다 `choreo` 가 붙는다: 슛·궁극기는 `launch`, 세이브는 `guard`, 그리고 모두에게 `impact`·`camera`·`beat`(동작을 한 문장으로 쓴 것). 같은 팀의 슛·궁극기 다섯 개는 발동 동작이 모두 다르고, (원형, 원소, 동작) 조합은 게임 전체에서 하나도 겹치지 않는다.');
w();
w('| 구분 | 동작별 사용 수 |');
w('|---|---|');
w(`| 발동 \`launch\` (슛·궁극기 ${shotLikes.length}개) | ${fmtCounts(count(shotLikes, (s) => s.choreo.launch), LAUNCHES)} |`);
w(`| 방어 \`guard\` (세이브 ${saves.length}개) | ${fmtCounts(count(saves, (s) => s.choreo.guard), GUARDS)} |`);
w(`| 임팩트 \`impact\` (전체 ${specials.length}개) | ${fmtCounts(count(specials, (s) => s.choreo.impact), IMPACTS)} |`);
w(`| 카메라 \`camera\` (전체 ${specials.length}개) | ${fmtCounts(count(specials, (s) => s.choreo.camera), CAMERAS)} |`);
w();
if (!owner.length) fail('오너 예시 조합(fire + overhead + flash) 슛이 없음');
for (const s of owner) w(`소유자가 예로 든 “공을 띄워서 오버헤드킥을 하는 순간 엄청난 임팩트와 섬광 후 불꽃 슛”은 ${H(s.hero).name}의 ${nm(s.id)}(\`${s.archetype}\` · \`fire\` · 발동 \`overhead\` · 임팩트 \`flash\` · 카메라 \`${s.choreo.camera}\`)${josa(s.name, '이')} 그대로 따른다: “${s.choreo.beat}” 검증기는 이 조합의 슛이 하나도 없으면 실패한다.`);
w();
w(`오버헤드킥을 쓰는 기술은 ${overheads.map((s) => `${H(s.hero).name} ${nm(s.id)}(\`${s.element}\`)`).join(', ')} 이고 원소가 저마다 다르다.`);
w();
w(`**지킬 수 없는 규칙 하나.** 5.1절은 방어 동작 6종이 각각 두 번 이상 쓰여야 한다고 하지만, 세이브는 팀마다 하나뿐이라 8팀이면 ${saves.length}개로 6종 × 2회 = 12개를 채울 수 없다. 그래서 검증기는 세이브가 12개 미만이면 6종을 각 1회 이상, 12개 이상(12팀부터)이면 각 2회 이상을 요구하며, 지금은 6종을 모두 한 번 이상 쓰고 조합이 겹치지 않게 했다.`);
w();
w('### 골키퍼의 반격 — 필살 세이브 여덟 가지');
w();
w('세이브는 날아든 필살 슛을 정면에서 받아치는 장면으로 쓴다. 모든 `beat` 가 슛과 맞부딪히는 순간을 그린다.');
w();
w('| 골키퍼 | 세이브 | 원형 · 원소 · 위력 | 방어 · 임팩트 · 카메라 | 동작 (`beat`) |');
w('|---|---|---|---|---|');
for (const s of saves) w(`| ${H(s.hero).name} | **${s.name}** | \`${s.archetype}\` · \`${s.element}\` · ${s.power} | \`${s.choreo.guard}\` · \`${s.choreo.impact}\` · \`${s.choreo.camera}\` | ${s.choreo.beat} |`);
w();

// 소환물
w('## 소환물 (Blender 로우폴리 소품)');
w();
w(`모두 ${summons.length}개. 모델 설명 전문은 JSON 의 \`summons[].modelDesc\` 에 있다. 파일 이름은 \`assets/props/<id>.glb\` 를 권한다.`);
w();
w('| 소환물 | id | 쓰는 필살기 |');
w('|---|---|---|');
for (const sm of summons) w(`| ${sm.name} | \`${sm.id}\` | ${sm.usedBy.map((id) => `${H(S(id).hero).name} ${nm(id)}`).join(', ')} |`);
w();
const horseUsers = summonById.get('war_horse')?.usedBy || [];
for (const id of horseUsers) if (!HORSE_TINT[id]) fail(`군마 색이 정해지지 않은 기술: ${id}`);
const shared = summons.filter((sm) => sm.usedBy.length > 1 && sm.id !== 'war_horse').map((sm) => sm.name);
w(`군마는 재질 색만 바꿔 ${horseUsers.length}개 기술이 함께 쓰고(${horseUsers.map((id) => HORSE_TINT[id]).join(', ')}), ${shared.map((n, i) => (i < shared.length - 1 ? n + josa(n, '과') : n)).join(' ')}도 두 기술씩 함께 쓴다.`);
w();

// 인물 기준
const ceYear = (h) => (h.era.includes('기원전') ? -Infinity : Math.max(...(h.era.match(/\d{3,4}/g) || ['0']).map(Number)));
const latest = heroes.reduce((a, h) => (ceYear(h) > ceYear(a) ? h : a));
w('## 인물을 고른 기준');
w();
w(`- 오래전 인물과 전설·신화 속 영웅만 골랐다. 가장 늦은 인물은 ${latest.name}(${ceYear(latest)}년 사망)이고, 20세기 이후 인물은 없다.`);
w('- 종교 창시자·성직 인물, 20세기 이후 인물, 한일 근현대사와 임진왜란의 가해 인물은 넣지 않았다. 검증기의 `DENY_NAMES` 가 이 목록을 지킨다.');
w('- 처음 일본 미드필더였던 사카모토 료마는 뺐다. 막부 말기·메이지 유신의 중심인물이고, 1867년 울릉도(당시 일본 이름 ‘다케시마’) 개척 계획을 세운 기록이 있어 한국 초등학생이 보는 게임의 영웅으로 맞지 않는다. 자리는 같은 미드필더 역할(패스·기술형, 슛·돌파·수비 필살기 셋)로 화가 가쓰시카 호쿠사이가 이어받았다. 「가나가와 앞바다의 큰 파도」는 한국 교과서와 미술책에도 실리는 그림이라 아이들이 알아보기 쉽다.');
w('- 일본 팀은 옛이야기의 장사(킨타로), 헤이안 말기의 무사(토모에 고젠·요시쓰네), 검객(무사시), 화가(호쿠사이)로 짰다. 확신이 서지 않는 인물은 뺐다: 핫토리 한조와 오다 노부나가 같은 전국 시대 무장은 임진왜란 시기와 겹치거나 가까워 넣지 않았다.');
w('- 스파르타쿠스는 트라키아 출신이지만 이야기의 무대(카푸아 검투사 양성소, 베수비오산)가 이탈리아라서 이탈리아(로마) 팀에 넣었다.');
w('- 관우의 「천 리를 홀로 달리다」·「오관돌파」와 제갈량의 「안개 속 화살 빌리기」·「동남풍」·「공성계」는 실제 역사가 아니라 소설 『삼국지연의』의 이야기를 바탕으로 했다. 롤랑·아서 왕·로빈 후드·화목란·킨타로·로물루스와 그리스 영웅들도 전설·문학 속 모습으로 그렸다.');
w(`- 여성 영웅 ${FEMALE.length}명: ${FEMALE.map((id) => H(id).name).join(', ')}.`);
w('- 싸움은 만화처럼 그린다: 피·죽음·처치를 말하는 낱말은 쓰지 않고(검증기가 화면 문구를 검사한다), 칼·창·화살은 빛의 이펙트로만 나오며 맞은 상대는 튕겨 나가거나 넘어지거나 잠깐 굳을 뿐이다.');
w('- 외형은 모두 `BRIEF.md` 6절 규칙을 따른다: 갈라진 바지와 장화, 무릎 아래로 내려오는 옷자락 없음(웃옷은 허벅지 중간까지), 빈손, 작고 단단한 머리 장식, 어깨 아래로 내려오지 않는 머리, 가슴까지 오지 않는 수염(가장 긴 관우·레오나르도도 쇄골까지 한 덩어리), 망토 대신 어깨만 덮는 짧고 빳빳한 덧옷, 팀 색 포인트. 무기는 필살기 이펙트로만 나온다. 검증기가 `lookPrompt` 에서 이 규칙을 어기는 낱말(knee-length 웃옷, long hair, cape, quiver, fan 등)을 찾아낸다.');
w('- 시범 모델 `assets/heroes/yi_sunsin.glb` 와 맞추려고 이순신의 외형을 짙은 남색 못 박힌 갑옷(무릎 바로 위까지)·붉은 허리띠·붉은 술 달린 둥근 투구로 적었다.');
w();

// 출처표
w('## 대사의 출처');
w();
w('컷인 대사와 외침 가운데 아래는 실제로 전해지는 말이나 고전·문학의 구절을 옮기거나 살짝 고친 것이다. 그 밖의 대사는 모두 이 게임을 위해 새로 썼고, 실존 인물이 한 유명한 말처럼 내세우지 않는다. 생성기는 표의 대사가 실제 데이터에 있는지 확인한다.');
w();
w('| 영웅 | 대사 | 바탕 |');
w('|---|---|---|');
for (const q of QUOTE_SOURCES) w(`| ${H(q.hero).name} | ${q.text} | ${q.src} |`);
w();

// 검토 기록
w('## 검토 기록 (2026-12-18 로스터 검토)');
w();
w('- **인물 교체**: 사카모토 료마 → 가쓰시카 호쿠사이 (위 「인물을 고른 기준」). 료마의 기술 셋은 지우고 호쿠사이의 ' + ['great_wave', 'brush_doubles'].map(nm).join('·') + '·' + nmj('fuji_screen', '을') + ' 새로 만들었다.');
w(`- **오너 예시**: ${owner.map((s) => `${H(s.hero).name} ${nmj(s.id, '을')}`).join(', ')} \`blast\` · \`fire\` · \`overhead\` · \`flash\` 로 고쳐 “띄우기 → 오버헤드킥 → 섬광 → 불꽃 슛” 순서를 그대로 따르게 했다.`);
w('- **위력**: GDD 9절 범위 안으로 내리고 팀마다 슛·돌파·수비 합을 맞췄다. 시간 정지 세이브를 가장 낮은 세이브로 내렸다(위 「필살기 위력과 격돌 공식」).');
w(`- **이름이 겹치거나 모티프와 어긋나던 기술**: ${Object.entries(RENAMED).map(([id, old]) => `「${old}」→${nm(id)}`).join(', ')}. 다른 기술과 핵심 낱말이 겹치던 이름(남풍/동남풍, 돌격/돌진, 회오리, 유성/별똥별, 성벽·새벽의 ‘오를레앙’, 포효/사자후, 그림자, 황금, 창, 질주, 전차, 카데시, 이천일류), 정복을 앞세운 이름(대륙 가르기), 아이들에게 죽음을 떠올리게 하는 소재(클레오파트라의 독사, 무덤에 묻힌 황금 가면)를 그리던 이름을 고쳤다. 같은 팀 안에서 원형·발동 동작이 겹치지 않도록 하트셉수트·클레오파트라·투탕카멘의 발동 동작도 바꿨다.`);
w('- **외형**: 무릎 길이 웃옷을 모두 허벅지 중간 길이로, 망토를 어깨만 덮는 덧옷으로, 어깨 아래 머리를 묶거나 짧게 고쳤다. 제갈량의 깃털 부채, 로빈 후드의 화살통처럼 손이나 등에 매달리는 물건을 뺐다. 같은 팀에서 색이 겹치던 영웅(아서 왕·엘리자베스 1세, 마르쿠스 아우렐리우스·레오나르도, 토모에 고젠·요시쓰네, 쿠푸·투탕카멘)의 옷 색과 머리 장식을 갈랐다.');
w('- **표현**: 화장·외모를 놀리는 대사, 출처가 엇갈리는 말을 실존 인물의 명언처럼 쓴 대사, 떠오르는 해 문양(욱일 연상)을 뺐다. 세이브 여덟 개의 동작 문장을 날아든 슛을 받아치는 반격 장면으로 다시 썼다. 롤랑의 소개·광개토대왕의 칭호·알렉산드로스의 시대 표기를 바로잡고 영국 팀 영문 이름을 BRITAIN 으로 고쳤다(부디카·아서 왕은 잉글랜드보다 오래된 브리튼의 인물이다).');
w();

w('## 팀을 늘릴 때');
w();
w('1. `teams` 에 팀 하나, `heroes` 에 다섯 명(GK 1 · DF 1 · MF 1 · FW 2), `specials` 에 열세 개(세이브 1 · 슛 4 · 수비 4 · 돌파 3 · 궁극기 1), 필요하면 `summons` 를 더한다.');
w('2. 주색은 기존 팀과 색상각이 20° 이상 떨어지고 초록 계열(70°–170°)이 아닌 색으로 고른다.');
w('3. `tools/validate_roster.mjs` 맨 위의 `TEAM_IDS` 에 새 팀 id 를, `TEAM_COLOR_WORD` 에 그 팀 주색의 영어 낱말을 더하고(팀 수·영웅 수는 여기서 계산된다), 소환물이 14개를 넘으면 `SUMMON_COUNT` 도 고친 뒤 검증을 돌린다. 위력은 다른 팀과 종류별 합이 5% 안에 들게 맞춘다.');
w('4. `tools/gen_roster_md.mjs` 의 `TAGLINE`·`TEAM_PROSE`·`SILHOUETTE` 에 새 팀과 영웅의 문장을 더하고 생성기를 돌려 이 문서를 다시 만든다.');
w('5. 에셋은 영웅 id 그대로 `assets/heroes/<id>.glb`, `assets/portraits/<id>.webp`, `assets/cutins/<id>.webp` 로 둔다.');

fs.writeFileSync(out, L.join('\n') + '\n');
console.log(`${path.relative(process.cwd(), out) || out} 를 썼다 (${L.length}줄).`);
