// src/data/career/text_screens.js — 도전 모드 화면(src/ui/screens/career_*.js · career_keys.js)의 글자. 담당 ui.
// text_career.js 는 규칙 쪽의 글자다. 여기는 화면을 지으며 더 필요해진 것만 있다. 쓰는 법은 같다: addText(TEXT_SCREENS) 뒤에 t('career.…').
// 글꼴에 없는 글자(가운뎃점 · 화살표 · 별 · 줄표 · 말줄임표)는 쓰지 않는다. tools/career/flow_proof.mjs 가 글꼴 표와 견준다.

export const TEXT_SCREENS = {
  // 저장 칸
  'career.slot.bad': '열리지 않는 저장', 'career.slot.bad.d': '선수의 기록이 남아 있지만 읽을 수 없습니다', 'career.slot.bad.go': '살펴보기', 'career.slot.found': '{n}번 칸에 이미 선수가 있습니다',
  'career.slot.note': '지금은 동네 리그와 권역 리그까지 있습니다. 실업 리그부터는 준비하고 있습니다', 'career.slot.more': '저장 관리', 'career.slot.manage': '관리', 'career.slot.load': '가져오기',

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
  'career.pre.key': '내 선수. 잘 자라면 동료들도 힘을 냅니다', 'career.pre.key.up': '내 선수가 더 강해졌습니다. 동료들도 힘을 냅니다',
  'career.post.grow': '성장', 'career.post.train': '훈련', 'career.post.train.bar': '막대가 차면 +1', 'career.post.first': '첫 순위',

  // 순위표
  'career.table.rank': '순위', 'career.table.club': '팀', 'career.table.p': '경기', 'career.table.w': '승', 'career.table.d': '무', 'career.table.l': '패', 'career.table.gd': '득실', 'career.table.pts': '승점',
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
  'career.news.by': '글과 사진, 동네 기자단',
  'career.news.facts': '선수 한눈에 보기', 'career.news.f.role': '포지션', 'career.news.f.foot': '주발', 'career.news.f.body': '키와 몸무게', 'career.news.f.no': '등 번호',
  'career.news.come': '{nick} 홈 경기, 구경은 공짜',

  // 저장
  'career.save.ing': '저장 중', 'career.save.done': '저장됨', 'career.save.blocked': '저장하지 못했습니다',
  'career.save.memory': '여기서는 저장이 되지 않습니다. 창을 닫으면 기록이 사라집니다', 'career.save.memory.short': '저장 안 됨',
  'career.save.read': '저장을 불러오지 못했습니다. 저장한 것은 그대로 있습니다', 'career.save.write': '저장하지 못했습니다. 인터넷 연결을 확인해 주세요',
  'career.save.space': '이 기기에 저장할 자리가 없습니다. 코드로 내보내 두면 이어서 할 수 있습니다', 'career.save.nolocal': '이 기기에는 저장할 수 없습니다',
  'career.save.choose': '이 기기에 더 최근 기록이 있습니다. 어느 쪽으로 이어 할까요?', 'career.save.conflict': '다른 기기에서도 이 선수를 키웠습니다. 어느 쪽으로 이어 할까요?',
  'career.save.broken': '이 칸의 저장이 깨져 열 수 없습니다', 'career.save.newer': '더 새로운 게임에서 저장한 기록입니다. 게임을 새로 고치면 열 수 있습니다',
  'career.save.from.mirror': '저장이 깨져 있어 이 기기에 있던 사본으로 되살렸습니다', 'career.save.from.bak': '저장이 깨져 있어 남겨 둔 사본으로 되돌렸습니다. 최근 몇 경기는 다시 뛰어야 합니다',
  'career.save.mine': '이 기기', 'career.save.theirs': '다른 기기', 'career.save.useMine': '이 기기 것으로', 'career.save.useTheirs': '다른 기기 것으로',
  'career.save.brief': '{name}, {season}시즌, 레벨 {lv}', 'career.save.retry': '다시 시도', 'career.save.later': '나중에', 'career.save.local': '이 기기에만 저장',
  'career.save.clear': '칸 비우기', 'career.save.clear.body': '깨진 저장을 지우고 빈칸으로 만듭니다. 되돌릴 수 없습니다.',
  'career.forfeit': '기권하기', 'career.save.slot': '{n}번 칸', 'career.save.at': '저장하는 곳', 'career.save.at.db': '내 계정', 'career.save.at.local': '이 기기', 'career.save.at.memory': '저장되지 않음',
  'career.save.in': '코드로 가져오기', 'career.save.in.note': '복사해 둔 코드를 처음부터 끝까지 붙여 넣어 주세요', 'career.save.in.go': '가져오기', 'career.save.in.done': '{name} 선수가 {n}번 칸에 들어왔습니다',
  'career.save.in.over': '{n}번 칸에 덮어쓸까요?', 'career.save.in.now': '지금 칸', 'career.save.in.new': '가져올 선수', 'career.save.in.swap': '덮어쓰기',
  'career.save.err.cut': '코드가 잘렸거나 틀립니다. 처음부터 끝까지 다시 복사해 주세요', 'career.save.err.format': '도전 모드의 코드가 아닙니다', 'career.save.err.newer': '더 새로운 게임에서 만든 코드입니다',
  'set.tab.save': '저장', 'set.desc.saveAt': '도전 모드의 선수가 저장되는 곳입니다',
  'set.desc.save.1': '코드로 내보내기, 가져오기, 칸 비우기', 'set.desc.save.2': '코드로 내보내기, 가져오기, 칸 비우기', 'set.desc.save.3': '코드로 내보내기, 가져오기, 칸 비우기',
  'career.save.code': '코드로 내보내기', 'career.save.code.note': '아래 글을 모두 복사해 두면 다른 기기에서 이어 할 수 있습니다', 'career.save.copy': '복사하기', 'career.save.copied': '복사했습니다',

  // 스타일 상점 (물건의 이름과 설명은 styles.js, 별의 이름은 wordplay.js)
  'career.style.title': '스타일 상점', 'career.style.entry': '스타일', 'career.style.tab.cele': '세리머니', 'career.style.tab.shot': '슛 폼', 'career.style.tab.drib': '드리블', 'career.style.star': '{name} 스타일',
  'career.style.buy': '사기 {n} 코인', 'career.style.use': '쓰기', 'career.style.using': '쓰는 중', 'career.style.own': '가지고 있음', 'career.style.want': '목표로 삼기', 'career.style.wanted': '목표',
  'career.style.price': '{n} 코인', 'career.style.free': '기본', 'career.style.new': '새로 열림', 'career.style.newN': '새로 열림 {n}', 'career.style.seen': '경기에서 봤습니다', 'career.style.slot': '{n}번',
  'career.style.ask': '이 스타일을 {n} 코인에 살까요?', 'career.style.ask.body': '사고 나면 {m} 코인이 남습니다. 한번 산 스타일은 계속 쓸 수 있습니다.', 'career.style.ask.yes': '사기', 'career.style.ask.no': '그만두기',
  // 스페셜 미션으로 받은 이용권 (CAREER_SPEC 6.5)
  'career.style.zero': '무료', 'career.style.take': '이용권으로 받기', 'career.style.ask.take': '이용권으로 이 스타일을 받을까요?', 'career.style.ask.take.body': '코인은 들지 않습니다. 한번 받은 스타일은 계속 쓸 수 있습니다.', 'career.style.ask.take.yes': '받기',
  'career.style.ask.coupon': '이용권으로 {n} 코인을 아낍니다. 사고 나면 {m} 코인이 남습니다.', 'career.style.coupon50': '반값 이용권 {n}장', 'career.style.coupon100': '무료 이용권 {n}장',
  'career.style.short': '{n} 코인이 모자랍니다. 앞으로 {m}경기쯤이면 모입니다.', 'career.style.short.far': '{n} 코인이 모자랍니다.', 'career.style.toGo': '목표까지 {n} 코인', 'career.style.ready': '목표를 살 수 있습니다',
  'career.style.set': '목표로 삼았습니다. 얼마나 남았는지 운동장에서 볼 수 있습니다.', 'career.style.honest': '스타일은 보이는 동작만 바꿉니다. 능력치와 골이 들어갈 확률은 그대로입니다.',
  'career.style.gk': '이긴 경기의 끝에 1번 세리머니를 합니다.', 'career.style.gkPlain': '골키퍼의 세리머니는 골을 넣었을 때만 나옵니다.', 'career.style.still': '움직임은 경기에서 볼 수 있습니다.',
  'career.style.kick.firm': '보통 슛', 'career.style.kick.curl': '감아차기', 'career.style.kick.knuckle': '무회전', 'career.style.kick.first': '논스톱',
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
