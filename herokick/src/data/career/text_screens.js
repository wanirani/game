// src/data/career/text_screens.js — 도전 모드 화면(src/ui/screens/career_*.js · career_keys.js)의 글자. 담당 ui.
//# allFunctionsCalledOnLoad
// text_career.js 는 규칙 쪽의 글자다. 여기는 화면을 지으며 더 필요해진 것만 있다. 쓰는 법은 같다: addText(TEXT_SCREENS) 뒤에 t('career.…').
// 글꼴에 없는 글자(가운뎃점 · 화살표 · 별 · 줄표 · 말줄임표)는 쓰지 않는다. tools/career/flow_proof.mjs 가 글꼴 표와 견준다.

import { OPEN_TIER, leagueOfTier } from './leagues.js';

export const TEXT_SCREENS = {
  // 저장 칸
  'career.slot.bad': '열리지 않는 저장', 'career.slot.bad.d': '선수의 기록이 남아 있지만 읽을 수 없습니다', 'career.slot.bad.go': '살펴보기', 'career.slot.found': '{n}번 칸에 이미 선수가 있습니다',
  'career.slot.note': `지금은 ${leagueOfTier(OPEN_TIER)[0].ko}까지 있습니다. 그 위의 리그는 준비하고 있습니다`, 'career.slot.more': '저장 관리', 'career.slot.manage': '관리', 'career.slot.load': '불러오기',
  'career.slot.auto': '경기가 끝날 때마다 저절로 저장됩니다', 'career.slot.last': '경기가 끝날 때마다 {at}에 저절로 저장됩니다. 마지막 저장: {when}',

  // 만들기
  'career.make.how': '어떻게 시작할까요?', 'career.make.free.note': '나라부터 능력치까지 내 손으로 정합니다',
  'career.make.start.note': '빠른 시작으로 골라도 외형과 이름은 나중에 바꿀 수 있습니다', 'career.make.dice': '아무나 한 명',
  'career.make.hint.step': '이전, 다음', 'career.make.hint.conf': '다음 대륙', 'career.make.noname': '이름을 정해 주세요',
  'career.make.foot': '주발', 'career.make.look.note': '외형은 능력에 영향을 주지 않습니다', 'career.look.face': '얼굴', 'career.look.turn': '옆으로 밀면 돌아봅니다', 'career.look.face.n': '얼굴 {n}',
  'career.make.tip.tall': '키가 크면', 'career.make.tip.short': '키가 작으면', 'career.make.tip.heavy': '몸이 무거우면', 'career.make.tip.light': '몸이 가벼우면',
  'career.make.leftWord': '남은 포인트', 'career.make.base': '기본 {n}', 'career.make.check': '고친 몸에 맞춰 포인트를 다시 나눠 주세요',
  'career.make.card.sub': '이대로 시작할까요?', 'career.make.card.note': '외형과 등 번호는 언제든, 이름은 시즌이 끝나면 바꿀 수 있습니다',
  'career.make.quit.yes': '버리기', 'career.make.quit.no': '계속 만들기',
  'career.keys.shift': '쌍자음', 'career.keys.erase': '지우기', 'career.keys.lang': '한글/영문', 'career.keys.space': '띄어쓰기',

  // 허브
  'career.hub.go': '준비하러 가기', 'career.hub.full': '가득 참',
  'career.cal.home': '홈', 'career.cal.away': '원정', 'career.coin': '코인',
  'career.opt.note': '난이도는 다음 경기부터 바뀝니다',

  // 경기 전 · 뒤
  'career.pre.hard': '도전', 'career.pre.coin': '{n} 코인', 'career.pre.rewardHead': '성공하면',
  'career.pre.key': '내 선수가 자라면 동료들도 힘을 냅니다', 'career.pre.key.up': '내 선수가 더 강해져 동료들도 힘을 냅니다',
  'career.pre.diff': '난이도: {name}',
  // 상대와의 기록 · 상대의 색깔 (POLISH_SPEC 6.2 · 6.3. 구단과 색깔의 짝은 club_style.js)
  'career.vs.lost': '지난번에 {a} 대 {b|으로} 진 상대입니다. 지금까지 {w}승 {d}무 {l}패.', 'career.vs.all': '지금까지 {w}승 {d}무 {l}패입니다.', 'career.vs.first': '처음 만나는 상대입니다.',
  'career.foe.press': '상대는 들이대는 팀입니다. 공을 빨리 내주면 뒤가 열립니다.',
  'career.foe.counter': '상대는 잠그고 역습하는 팀입니다. 골문 가까이에서만 차니 그 앞을 지키면 됩니다.',
  'career.foe.short': '상대는 짧은 패스로 푸는 팀입니다. 받는 선수에게 먼저 붙으면 끊을 수 있습니다.',
  'career.foe.long': '상대는 멀리서도 차는 팀입니다. 공 앞을 막아서면 몸에 맞습니다.',
  'career.foe.body': '상대는 몸싸움을 거는 팀입니다. 피하는 재주는 없으니 먼저 부딪혀도 됩니다.',
  'career.foe.trick': '상대는 재주를 부리는 팀입니다. 성급히 덤비지 말고 길을 막으세요. 패스는 자주 빗나갑니다.',
  'career.post.grow': '성장', 'career.post.train': '훈련', 'career.post.train.bar': '막대가 차면 +1', 'career.post.first': '첫 순위',
  'career.book.title': '기록장', 'career.book.new': '신기록', 'career.book.season': '시즌 최고', 'career.book.best': '한 경기 최고', 'career.book.late': '업데이트 전 기록은 일부뿐입니다', 'career.book.won': '가장 많이 이긴 상대', 'career.book.lost': '가장 많이 진 상대', 'career.book.prize': '받은 상', 'career.book.champ': '우승',

  // 기록장의 '기억에 남는 장면' (career/book.js 의 SCENES)
  'career.book.big': '기억에 남는 장면', 'career.big.last': '마지막 공격 골', 'career.big.line': '골라인 수비', 'career.big.lone': '1대1 선방', 'career.big.re': '리바운드 골',
  // 경기 기록의 아래 한 줄: 오늘의 장면 (career/book.js 의 storyOf)
  'career.story.last': '오늘의 장면: 마지막 공격에서 골이 터졌습니다.', 'career.story.last.h1': '오늘의 장면: 전반 마지막 공격에서 골이 터졌습니다.', 'career.story.line': '오늘의 장면: 골라인에서 공을 걷어냈습니다.', 'career.story.lone': '오늘의 장면: 골키퍼 앞의 1대1을 막았습니다.',
  'career.story.re': '오늘의 장면: 튀어나온 공을 다시 차 넣었습니다.', 'career.story.twice': '오늘의 장면: 잇달아 막아 골문을 지켰습니다.',
  'career.story.tline': '오늘의 장면: 동료가 골라인에서 공을 걷어냈습니다.', 'career.story.tre': '오늘의 장면: 동료가 튀어나온 공을 다시 차 넣었습니다.',
  'career.story.near': '오늘의 장면: 골대를 맞거나 살짝 빗나간 슛이 {n}번 있었습니다.',

  // 순위표
  'career.table.rank': '순위', 'career.table.p': '경기', 'career.table.w': '승', 'career.table.d': '무', 'career.table.l': '패', 'career.table.gd': '득실', 'career.table.pts': '승점',
  'career.league.lead': '득점과 도움', 'career.league.none': '아직 기록이 없습니다', 'career.league.last': '{n}라운드 결과',

  // 선수
  'career.me.age': '{n}살', 'career.me.gauge': '훈련 {a} / {b}', 'career.me.drill.fx': '{a} 많이, {b} 조금 오릅니다',
  'career.me.extra.note': '고른 훈련을 한 번 더 합니다', 'career.me.told.spend': '경기 능력이 이만큼 올랐습니다', 'career.me.told.train': '훈련 결과, 막대가 차면 +1',
  'career.me.look': '외형 바꾸기', 'career.me.look.note': '머리와 얼굴은 무료입니다', 'career.me.look.free': '코인이 들지 않습니다', 'career.me.look.ok': '이대로 바꾸기',
  'career.me.spent': '포인트 {n}개를 썼습니다', 'career.me.back': '포인트 {n}개를 돌려받았습니다', 'career.me.empty': '돌려받을 포인트가 없습니다',
  'career.me.name': '이름과 등 번호 바꾸기', 'career.me.name.open': '이름도 바꿀 수 있습니다', 'career.me.name.no': '지금은 등 번호만 됩니다', 'career.me.name.shut': '이름은 시즌이 끝나면 바꿀 수 있습니다', 'career.me.name.done': '이름표를 새로 달았습니다',
  'career.me.how': '포인트를 어떻게 쓸까요?', 'career.me.how.body': '자동으로 쓰면 레벨이 오를 때마다 포지션에 맞게 나눠 줍니다. 도전 모드 설정에서 언제든 바꿀 수 있습니다', 'career.me.how.own': '직접 나누기', 'career.me.how.auto': '자동으로 쓰기',

  // 시즌 끝
  'career.end.place': '위', 'career.end.note': '한 시즌 계약입니다. 다음 시즌이 끝나면 다시 고를 수 있습니다', 'career.offer.nofee': '계약금 없음',

  // 서명 · 기사
  'career.sign.hold': '꾹 눌러 서명', 'career.sign.hold.tip': '서명이 끝날 때까지 떼지 말고 눌러 주세요', 'career.sign.toNews': '기사 보기',
  'career.news.next': '첫 경기 준비하러 가기', 'career.news.notice': '알림', 'career.news.from': '{club} 총무 드림',
  'career.news.issue': '제{n}호', 'career.news.town': '동네 소식', 'career.news.short': '짧은 소식',
  'career.news.by': '글과 사진, 동네 기자단', 'career.news.by2': '글과 사진, 스포츠부',
  'career.news.facts': '선수 한눈에 보기', 'career.news.f.role': '포지션', 'career.news.f.foot': '주발', 'career.news.f.body': '키와 몸무게', 'career.news.f.no': '등 번호',
  'career.news.come': '{nick} 홈 경기, 구경은 공짜', 'career.news.come2': '{club} 홈 경기 표, 운동장 앞에서 팝니다',

  // 저장
  'career.save.ing': '저장 중', 'career.save.done': '저장됨', 'career.save.blocked': '저장하지 못했습니다',
  'career.save.memory.short': '저장 안 됨',
  'career.save.read': '저장을 불러오지 못했습니다. 저장한 것은 그대로 있습니다', 'career.save.write': '저장하지 못했습니다. 인터넷 연결을 확인해 주세요',
  'career.save.space': '이 기기에 저장할 자리가 없습니다. 저장 파일을 받아 두면 이어서 할 수 있습니다', 'career.save.nolocal': '이 기기에는 저장할 수 없습니다',
  'career.save.choose': '이 기기에 더 최근 기록이 있습니다. 어느 쪽으로 이어 할까요?', 'career.save.conflict': '다른 기기에서도 이 선수를 키웠습니다. 어느 쪽으로 이어 할까요?',
  'career.save.broken': '이 칸의 저장이 깨져 열 수 없습니다', 'career.save.newer': '더 새로운 버전에서 저장한 기록입니다. 게임을 새 버전으로 열면 이어서 할 수 있습니다',
  'career.save.from.mirror': '저장이 깨져 있어 이 기기에 있던 사본으로 되살렸습니다', 'career.save.from.bak': '저장이 깨져 있어 남겨 둔 사본으로 되돌렸습니다. 최근 몇 경기는 다시 뛰어야 합니다',
  'career.save.mine': '이 기기', 'career.save.theirs': '다른 기기', 'career.save.useMine': '이 기기 것으로', 'career.save.useTheirs': '다른 기기 것으로',
  'career.save.brief': '{name}, {season}시즌, 레벨 {lv}', 'career.save.retry': '다시 시도', 'career.save.later': '나중에', 'career.save.local': '이 기기에만 저장',
  'career.save.clear': '칸 비우기', 'career.save.clear.body': '깨진 저장을 지우고 빈칸으로 만듭니다. 되돌릴 수 없습니다.',
  'career.forfeit': '기권하기', 'career.save.slot': '{n}번 칸', 'career.save.at': '저장하는 곳', 'career.save.at.db': '내 계정', 'career.save.at.local': '이 기기', 'career.save.at.memory': '저장되지 않음',
  'career.save.in.done': '{name} 선수가 {n}번 칸에 들어왔습니다', 'career.save.carry.full': '빈칸이 없어 {name} 선수를 넣지 못했습니다. 칸을 하나 비우고 다시 열어 주세요',
  'set.tab.save': '저장', 'set.desc.saveAt': '도전 모드의 선수가 저장되는 곳입니다', 'set.desc.saveLast': '경기가 끝날 때마다 저절로 저장됩니다',
  'set.desc.save.keep': '지금 저장하고, 새 버전이나 다른 기기에서 이어 할 저장 파일을 받습니다', 'set.desc.save.load': '받아 둔 저장 파일을 골라 이어서 합니다. 넣기 전에 무엇이 들어 있는지 보여 드립니다',
  'set.desc.save.1': '저장하기, 불러오기, 칸 비우기', 'set.desc.save.2': '저장하기, 불러오기, 칸 비우기', 'set.desc.save.3': '저장하기, 불러오기, 칸 비우기',
  'career.set.keep': '저장 파일 받기', 'career.set.load': '저장 파일로 이어 하기', 'career.set.last': '마지막 저장',

  // 때
  'career.when.am': '오전', 'career.when.pm': '오후', 'career.when.hm': '{ap} {h}시 {m}분', 'career.when.h': '{ap} {h}시', 'career.when.none': '아직 없음',
  'career.when.today': '오늘 {time}', 'career.when.yesterday': '어제 {time}', 'career.when.day': '{mo}월 {d}일 {time}', 'career.when.full': '{y}년 {mo}월 {d}일 {time}',

  // 저장하기
  'career.keep.title': '저장하기', 'career.keep.ing': '저장하고 있습니다', 'career.keep.ok': '저장했습니다', 'career.keep.no': '저장하지 못했습니다', 'career.keep.temp': '이 창에만 있습니다',
  'career.keep.auto': '경기가 끝날 때마다 저절로 저장됩니다.', 'career.keep.no.d': '저장 파일을 받아 두면 잃지 않고 이어서 할 수 있습니다.', 'career.keep.temp.d': '여기서는 저장이 되지 않아 창을 닫으면 사라집니다. 저장 파일을 꼭 받아 주세요.',
  'career.keep.why': '새 버전이나 다른 기기에서 이어 하려면 저장 파일을 받아 두세요. 그곳의 불러오기에서 이 파일을 고르면 됩니다.',
  'career.keep.when': '저장한 때', 'career.keep.has': '파일에 담는 것', 'career.keep.has.n': '선수 {n}명, 기록과 설정', 'career.keep.has.0': '기록과 설정',
  'career.keep.miss': '빠진 선수가 있습니다', 'career.keep.miss.d': '{n}번 칸의 선수를 읽지 못해 파일에 담지 못했습니다. 잠시 뒤에 저장하기를 다시 눌러 주세요.', 'career.keep.shut.d': '{n}번 칸은 열리지 않아 파일에 담지 못했습니다.',
  'career.keep.file': '저장 파일 받기', 'career.keep.giving': '받는 중', 'career.keep.copy': '코드로 복사하기',
  'career.keep.sent': '파일을 내려받고 있습니다. 내려받은 파일 목록에 이 이름이 있는지 확인해 주세요.', 'career.keep.got': '저장 파일을 받았습니다. 지우지 말고 잘 보관해 주세요.',
  'career.keep.slow': '대답이 늦습니다. 다시 누르거나 코드로 복사해 주세요.', 'career.keep.nofile': '여기서는 파일을 만들 수 없습니다. 아래 코드를 모두 복사해 메모장에 붙여 두면 이어서 할 수 있습니다.',
  'career.save.code.note': '아래 코드를 모두 복사해 두면 새 버전이나 다른 기기에서 이어서 할 수 있습니다.', 'career.save.copy': '복사하기', 'career.save.copied': '복사했습니다', 'career.save.copy.hand': '골라 둔 코드를 길게 눌러 복사해 주세요',
  'career.file.name': '풍운축구_저장', 'career.file.head': '풍운축구 저장 파일입니다. 게임에서 불러오기를 누르고 이 파일을 고르면 이어서 할 수 있습니다.', 'career.file.when': '저장한 때: {when}', 'career.file.keep': '아래 코드는 고치지 말아 주세요.', 'career.file.miss': '읽지 못해 담지 못했습니다',

  // 불러오기
  'career.load.title': '불러오기', 'career.load.head': '이어서 하기', 'career.load.how': '받아 둔 저장 파일을 골라 주세요. 넣기 전에 무엇이 들어 있는지 먼저 보여 드립니다.',
  'career.load.file': '파일 고르기', 'career.load.file.d': '풍운축구_저장으로 시작하는 파일', 'career.load.paste': '코드 붙여 넣기', 'career.load.paste.d': '복사해 둔 코드가 있을 때',
  'career.load.reading': '파일을 읽고 있습니다', 'career.load.touch': '파일은 화면을 누르거나 키보드로 골라 주세요. 게임패드로는 파일 창이 열리지 않습니다.',
  'career.load.err.empty': '비어 있는 파일입니다. 다른 파일을 골라 주세요.', 'career.load.err.foreign': '저장 파일이 아닙니다. 이름이 풍운축구_저장으로 시작하는 파일을 골라 주세요.',
  'career.load.err.big': '저장 파일로는 너무 큽니다. 게임 파일이 아니라 저장 파일을 골라 주세요.', 'career.load.err.cut': '파일이 잘렸거나 깨져서 읽을 수 없습니다. 저장 파일을 다시 받아 주세요.',
  'career.load.err.newer': '더 새로운 버전에서 저장한 파일입니다. 게임을 새 버전으로 열면 불러올 수 있습니다.', 'career.load.err.read': '파일을 읽지 못했습니다. 다시 골라 주세요.',
  'career.save.in.note': '복사해 둔 코드를 처음부터 끝까지 붙여 넣어 주세요.', 'career.paste.go': '읽기',
  'career.paste.err.empty': '붙여 넣은 코드가 없습니다.', 'career.paste.err.foreign': '풍운축구의 코드가 아닙니다.', 'career.paste.err.big': '코드로는 너무 깁니다.',
  'career.paste.err.cut': '코드가 잘렸거나 글자가 달라졌습니다. 처음부터 끝까지 다시 복사해 주세요.', 'career.paste.err.newer': '더 새로운 버전에서 만든 코드입니다. 게임을 새 버전으로 열면 불러올 수 있습니다.',
  'career.load.note': '{when}에 저장한 것', 'career.load.at': '{when} 저장',
  'career.load.q.empty': '비어 있는 {n}번 칸에 들어갑니다', 'career.load.q.equal': '{n}번 칸에 똑같은 기록이 있어 바뀌지 않습니다', 'career.load.q.done': '{n}번 칸에 들어갔습니다', 'career.load.q.same': '{n}번 칸에 이미 있는 선수입니다. 어느 쪽으로 이어 할까요?',
  'career.load.q.mend': '{n}번 칸의 열리지 않는 저장을 이 기록으로 되살립니다', 'career.load.q.full': '빈칸이 없습니다. 어느 칸에 넣을까요?',
  'career.load.side.file': '저장 파일', 'career.load.side.here': '지금 {n}번 칸', 'career.load.ahead': '더 많이 진행한 기록', 'career.load.skip': '넣지 않기', 'career.load.mend': '여기에 넣기', 'career.load.swap': '{n}번 칸과 바꾸기', 'career.load.mini': '{season}시즌, 레벨 {lv}',
  'career.load.none': '선수는 들어 있지 않고 기록과 설정만 있습니다', 'career.load.undo': '바꾼 칸은 저장 관리에서 한 번 되돌릴 수 있습니다.',
  'career.load.torn.file': '저장 파일이 잘렸거나 깨져서 {who} 읽을 수 없습니다.', 'career.load.torn.paste': '코드가 잘렸거나 글자가 달라져서 {who} 읽을 수 없습니다.', 'career.load.torn.who': '{list} 선수를', 'career.load.torn.any': '선수를',
  'career.load.torn.some': '{list} 선수는 기록이 깨져 있어 읽지 못했습니다.', 'career.load.torn.n': '선수 {n}명은 기록이 깨져 있어 읽지 못했습니다.',
  'career.load.again.file': '저장 파일을 다시 받아 주세요.', 'career.load.again.paste': '코드를 처음부터 끝까지 다시 복사해 주세요.',
  'career.load.lost': '파일의 일부가 깨져 있어 읽을 수 있는 것만 보여 드립니다.', 'career.load.more': '선수가 세 명보다 많아 가장 많이 나아간 세 명만 보여 드립니다.',
  'career.load.gain': '함께 들어오는 것: {list}. 지금 것이 더 좋으면 그대로 둡니다.', 'career.load.left': '드림팀 칸이 가득 차 {n}개는 넣지 못합니다.',
  'career.load.gain.records': '팀 전적', 'career.load.gain.practice': '연습 기록', 'career.load.gain.arcade': '최고 기록', 'career.load.gain.dream': '드림팀', 'career.load.gain.cup': '하던 컵', 'career.load.gain.settings': '설정',
  'career.load.go': '불러오기', 'career.load.go.rec': '기록만 받기', 'career.load.ok': '확인', 'career.load.ing': '불러오는 중',
  'career.load.done': '{name} 선수를 {n}번 칸에 불러왔습니다', 'career.load.done.n': '선수 {n}명을 불러왔습니다', 'career.load.done.rec': '기록과 설정을 불러왔습니다', 'career.load.done.none': '바뀐 것이 없습니다',
  'career.load.fail.write': '저장하지 못해 바꾸지 않았습니다. 잠시 뒤에 다시 눌러 주세요.', 'career.load.fail.space': '이 기기에 저장할 자리가 없어 바꾸지 않았습니다.',
  'career.load.fail.conflict': '다른 창에서 {n}번 칸의 기록이 바뀌어 그대로 두었습니다. 지금 기록을 보고 다시 골라 주세요.', 'career.load.fail.choose': '{n}번 칸은 어느 쪽으로 이어 할지 먼저 골라야 합니다. 그 칸을 한 번 열어 본 뒤 다시 불러와 주세요.', 'career.load.fail.newer': '{n}번 칸에는 더 새로운 버전의 기록이 있어 바꾸지 않았습니다.',
  'career.load.part': '{list} 선수는 들어갔습니다.', 'career.load.part.write': '{list} 선수는 저장이 막혀 아직 넣지 못했습니다. 잠시 뒤에 다시 눌러 주세요.', 'career.load.part.space': '{list} 선수는 이 기기에 저장할 자리가 없어 넣지 못했습니다.',

  // 한 칸의 관리
  'career.care.keep': '새 버전이나 다른 기기에서 이어 할 때', 'career.care.load': '받아 둔 저장 파일로 이어 할 때',
  'career.undo': '불러오기 전으로 되돌리기', 'career.undo.ask': '{n}번 칸을 되돌릴까요?', 'career.undo.again': '마음이 바뀌면 같은 자리에서 다시 바꿀 수 있습니다.',
  'career.undo.body': '지금의 {now}({a}) 대신 불러오기 전의 {old}({b}) 선수가 돌아옵니다.', 'career.undo.same': '지금의 {a} 대신 불러오기 전의 {b} 기록이 돌아옵니다.',
  'career.undo.when': '지금 기록 대신 불러오기 전의 기록({b} 저장)이 돌아옵니다.', 'career.undo.bad': '열리지 않는 저장 대신 불러오기 전의 {old}({b}) 선수가 돌아옵니다.', 'career.undo.yes': '되돌리기', 'career.undo.done': '{name} 선수로 되돌렸습니다',
  'career.care.conflict': '다른 창에서 {n}번 칸의 기록이 바뀌어 그대로 두었습니다. 지금 기록을 보고 다시 골라 주세요.', 'career.care.choose': '{n}번 칸은 어느 쪽으로 이어 할지 먼저 골라야 합니다. 칸을 한 번 열어 주세요.',

  // 저장되지 않는 곳
  'career.memory.note': '이 창을 닫으면 기록이 사라집니다. 쉬기 전에 저장하기를 눌러 저장 파일을 받아 주세요.', 'career.memory.note0': '이 창을 닫으면 기록이 사라집니다. 경기를 마치면 저장하기로 저장 파일을 받을 수 있습니다.',
  'career.memory.title': '창을 닫으면 기록이 사라집니다', 'career.memory.body': '여기서는 저장이 되지 않습니다. 저장 파일을 받아 두면 다음에 불러와서 이어서 할 수 있습니다.',

  // 스타일 상점 (물건의 이름과 설명은 styles.js, 별의 이름은 wordplay.js)
  'career.style.title': '스타일 상점', 'career.style.entry': '스타일', 'career.style.tab.cele': '세리머니', 'career.style.tab.shot': '슛 폼', 'career.style.tab.drib': '드리블', 'career.style.star': '{name} 스타일',
  'career.style.buy': '{n} 코인으로 구입', 'career.style.use': '쓰기', 'career.style.using': '쓰는 중', 'career.style.own': '가지고 있음', 'career.style.want': '목표로 삼기', 'career.style.wanted': '목표',
  'career.style.price': '{n} 코인', 'career.style.free': '기본', 'career.style.new': '새로 열림', 'career.style.newTag': '새로', 'career.style.newN': '새로 열림 {n}', 'career.style.seen': '경기에서 봤습니다', 'career.style.slot': '{n}번',
  'career.style.ask': '이 스타일을 {n} 코인으로 살까요?', 'career.style.ask.body': '사고 나면 {m} 코인이 남습니다. 한번 산 스타일은 계속 쓸 수 있습니다.', 'career.style.ask.yes': '구입하기', 'career.style.ask.no': '그만두기',
  // 스페셜 미션으로 받은 이용권 (CAREER_SPEC 6.5)
  'career.style.zero': '무료', 'career.style.take': '이용권으로 받기', 'career.style.ask.take': '이용권으로 값 없이 받을까요?', 'career.style.ask.take.body': '코인은 들지 않습니다. 한번 받은 것은 계속 쓸 수 있습니다.', 'career.style.ask.take.yes': '받기',
  'career.style.ask.coupon': '이용권으로 {n} 코인을 아낍니다. 사고 나면 {m} 코인이 남습니다.', 'career.style.coupon50': '반값 이용권 {n}장', 'career.style.coupon100': '무료 이용권 {n}장',
  'career.style.short': '{n} 코인이 모자랍니다. 앞으로 {m}경기쯤이면 모입니다.', 'career.style.short.far': '{n} 코인이 모자랍니다.', 'career.style.toGo': '목표까지 {n} 코인', 'career.style.ready': '목표를 살 수 있습니다',
  'career.style.set': '목표로 삼았습니다. 얼마나 남았는지 운동장에서 볼 수 있습니다.', 'career.style.honest': '스타일은 보이는 동작만 바꿉니다. 능력치와 골이 들어갈 확률은 그대로입니다.',
  'career.style.gk': '이긴 경기의 끝에 1번 세리머니를 합니다.', 'career.style.gkPlain': '골키퍼의 세리머니는 골을 넣었을 때만 나옵니다.',
  'career.style.kick': '미리 보기: {kind}', 'career.style.kick.firm': '보통 슛', 'career.style.kick.curl': '감아차기', 'career.style.kick.knuckle': '무회전', 'career.style.kick.first': '논스톱',
  'career.style.need.lv': '레벨 {n}부터 살 수 있습니다.', 'career.style.need.pop': '인기도 {n}부터 살 수 있습니다.', 'career.style.need.m': '{n}경기를 뛰면 살 수 있습니다.',
  'career.style.need.deed.FW': '골과 도움을 합쳐 {n}개를 하면 살 수 있습니다. 지금 {v}개입니다.', 'career.style.need.deed.MF': '골과 도움을 합쳐 {n}개를 하면 살 수 있습니다. 지금 {v}개입니다.',
  'career.style.need.deed.DF': '골, 도움, 공 뺏기를 합쳐 {n}개를 하면 살 수 있습니다. 지금 {v}개입니다.', 'career.style.need.deed.GK': '골, 도움, 선방을 합쳐 {n}개를 하면 살 수 있습니다. 지금 {v}개입니다.',
  'career.style.short.lv': '레벨 {n}', 'career.style.short.pop': '인기도 {n}', 'career.style.short.m': '{n}경기', 'career.style.short.deed': '활약 {n}',
  'career.style.gift.champ': '시즌에서 우승하면 무료로 받습니다.', 'career.style.gift.hat': '한 경기에서 3골을 넣으면 무료로 받습니다.',
  'career.style.gift.air': '머리나 발리로 3골을 넣으면 무료로 받습니다. 지금 {v}골입니다.', 'career.style.gift.mis': '경기 미션을 10번 해내면 무료로 받습니다. 지금 {v}번입니다.',
  'career.style.post.gift': '새 스타일을 받았습니다: {name}', 'career.style.post.open': '새 스타일이 열렸습니다: {name}', 'career.style.post.ready': '목표로 삼은 스타일을 살 수 있습니다: {name}',
  'career.style.post.toGo': '{name}까지 {n} 코인', 'career.style.post.seen': '오늘 본 스타일: {name}', 'career.style.post.seen2': '오늘 본 스타일: {a}, {b}',
  'career.style.fixed': '스타일 기록의 일부를 읽지 못해 기본 스타일로 되돌렸습니다. 코인은 그대로입니다.',
};
