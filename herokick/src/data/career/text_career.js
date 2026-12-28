// src/data/career/text_career.js — 도전 모드 첫 조각(CA1)의 화면 글자. 담당 career.
//# allFunctionsCalledOnLoad
// 도전 모드를 열 때 addText 로 얹고 t('career.…') 로 읽는다 (src/ui/text.js 의 규칙 그대로).
// 규칙 모듈이 돌려주는 코드(name.err · note · offer 의 kind …)의 글자도 모두 여기에 있다.

export const TEXT_CAREER = {
  'career.title': '도전 모드',
  'career.desc': '내 선수를 만들어 동네 운동장에서 시작합니다',

  // 저장 칸
  'career.slot.head': '저장 칸을 고르세요',
  'career.slot.empty': '비어 있는 칸',
  'career.slot.new': '새로 시작',
  'career.slot.go': '이어 하기',
  'career.slot.line': '{season}시즌 {round}라운드, 레벨 {lv}',
  'career.slot.end': '{season}시즌 끝, 레벨 {lv}', 'career.slot.noclub': '첫 팀을 고를 차례입니다',
  'career.slot.time': '뛴 시간 {h}시간 {m}분',
  'career.slot.time0': '뛴 시간 {m}분',
  'career.slot.delete': '이 칸을 지울까요?',
  'career.slot.delete.body': '{name} 선수의 기록이 모두 사라집니다. 되돌릴 수 없습니다.',
  'career.slot.delete.yes': '지우기',
  'career.slot.delete.no': '그대로 두기',

  // 선수 만들기
  'career.make.title': '새 선수',
  'career.make.step': '{n} / {all}',
  'career.make.s1': '나라', 'career.make.s2': '이름과 등 번호', 'career.make.s3': '포지션과 주발',
  'career.make.s4': '키와 몸무게', 'career.make.s5': '외형', 'career.make.s6': '포인트 나누기', 'career.make.s7': '선수 카드',
  'career.make.nation.note': '어느 나라를 골라도 능력치는 같습니다. 첫 무대는 한국의 동네 리그입니다.',
  'career.make.name': '이름', 'career.make.back': '유니폼 이름', 'career.make.no': '등 번호', 'career.make.no.tip': '길게 누르면 10씩',
  'career.make.name.note': '한글 1~8자, 영문 2~12자',
  'career.make.random': '다른 이름', 'career.make.random.off': '이 나라의 이름 추천은 아직 없습니다',
  'career.make.quick': '빠른 시작', 'career.make.quick.note': '다 만들어진 선수로 바로 시작합니다',
  'career.make.free': '하나하나 직접 만들기',
  'career.make.height': '키', 'career.make.weight': '몸무게', 'career.make.body': '체격',
  'career.make.good': '이 몸의 장점', 'career.make.bad': '이 몸의 약점', 'career.make.even': '치우침 없는 몸입니다',
  'career.make.left': '남은 포인트 {n}', 'career.make.auto': '추천대로 나누기', 'career.make.clear': '처음부터',
  'career.make.left.note': '남긴 포인트는 나중에 쓸 수 있습니다',
  'career.make.max': '능력치 하나에 15점까지, 처음에는 60이 최고',
  'career.make.src.role': '포지션', 'career.make.src.height': '키', 'career.make.src.weight': '몸무게', 'career.make.src.foot': '주발',
  'career.make.done': '이 선수로 시작', 'career.make.edit': '더 고치기',
  'career.make.club': '첫 팀을 고르세요', 'career.make.club.note': '전국 여덟 동네 팀이 겨루는 조기축구 리그입니다', 'career.make.club.go': '이 팀으로 시작',
  'career.make.quit': '만들던 선수를 버릴까요?',

  'career.look.skin': '피부 톤', 'career.look.skin.n': '피부 톤 {n}', 'career.look.hair': '머리 모양', 'career.look.hairCol': '머리 색', 'career.look.boots': '축구화',
  'career.look.hair.0': '짧은 머리', 'career.look.hair.1': '빡빡머리', 'career.look.hair.2': '스포츠 머리', 'career.look.hair.3': '가운데 솟은 머리',
  'career.look.hair.4': '뾰족 세운 머리', 'career.look.hair.5': '바가지 머리',
  'career.look.hair.6': '묶은 머리', 'career.look.hair.7': '올림 머리', 'career.look.hair.8': '긴 머리', 'career.look.hair.9': '곱슬 둥근 머리',
  'career.look.hair.10': '땋은 머리', 'career.look.hair.11': '옆을 민 긴 머리',
  'career.look.col.0': '검정', 'career.look.col.1': '짙은 갈색', 'career.look.col.2': '갈색', 'career.look.col.3': '밝은 갈색',
  'career.look.col.4': '금발', 'career.look.col.5': '붉은 갈색', 'career.look.col.6': '회색', 'career.look.col.7': '흰색',
  'career.look.boots.0': '검정', 'career.look.boots.1': '하양', 'career.look.boots.2': '빨강', 'career.look.boots.3': '파랑', 'career.look.boots.4': '노랑', 'career.look.boots.5': '초록',

  'career.preset.striker': '스트라이커', 'career.preset.striker.d': '골문 앞에서 한 방을 노립니다',
  'career.preset.winger': '날쌘돌이 윙어', 'career.preset.winger.d': '빠른 발로 옆줄을 파고듭니다',
  'career.preset.passer': '패스 마스터', 'career.preset.passer.d': '동료의 발밑에 공을 배달합니다',
  'career.preset.allround': '만능 미드필더', 'career.preset.allround.d': '두 발을 다 쓰고 어디서나 뜁니다',
  'career.preset.stopper': '철벽 수비수', 'career.preset.stopper.d': '몸싸움에서 물러서지 않습니다',
  'career.preset.keeper': '거미손 골키퍼', 'career.preset.keeper.d': '긴 팔로 골문을 지킵니다',

  // 이름 검사
  'career.name.err.empty': '이름을 적어 주세요', 'career.name.err.chars': '쓸 수 없는 글자가 있습니다', 'career.name.err.mixed': '한글과 영문을 섞어 쓸 수 없습니다',
  'career.name.err.short': '영문 이름은 두 글자부터입니다', 'career.name.err.long': '이름이 너무 깁니다', 'career.name.err.word': '다른 말로 지어 주세요',
  'career.name.err.hero': '그 이름은 영웅의 이름입니다', 'career.name.err.real': '실제 선수와 같은 이름입니다. 다른 이름을 권합니다',
  'career.name.err.back': '유니폼 이름은 영문 대문자로 적습니다', 'career.name.err.backLong': '유니폼 이름은 10자까지입니다',
  'career.name.err.realBack': '유니폼 이름이 실제 선수와 같습니다. 성으로 바꿀까요?', 'career.name.err.realBack0': '유니폼 이름이 실제 선수와 같습니다. 다른 이름을 권합니다',
  'career.name.keep': '그래도 쓰기', 'career.name.family': '성으로 바꾸기',

  // 포지션 · 주발 · 체격
  'career.role.FW': '공격수', 'career.role.MF': '미드필더', 'career.role.DF': '수비수', 'career.role.GK': '골키퍼',
  'career.role.FW.d': '골을 넣어 경기를 끝냅니다', 'career.role.MF.d': '공을 나르고 기회를 만듭니다', 'career.role.DF.d': '상대의 공을 뺏고 길목을 막습니다',
  'career.role.GK.d': '온몸으로 골문을 지킵니다', 'career.later': '준비 중',
  'career.foot.R': '오른발잡이', 'career.foot.L': '왼발잡이', 'career.foot.B': '양발잡이',
  'career.foot.R.d': '오른발이 세고 정확합니다. 왼발은 약합니다', 'career.foot.L.d': '왼발이 세고 정확합니다. 오른발은 약합니다', 'career.foot.B.d': '두 발이 고릅니다. 한 발만큼 세지는 않습니다',
  'career.body.thin': '마른 편', 'career.body.slim': '날씬한 편', 'career.body.normal': '보통', 'career.body.solid': '다부진 편', 'career.body.big': '큰 편',

  // 능력치
  'career.attr.footR': '오른발', 'career.attr.footL': '왼발', 'career.attr.dribble': '드리블', 'career.attr.shotPower': '슛 강도', 'career.attr.shotAcc': '슛 정확도',
  'career.attr.heading': '헤딩', 'career.attr.pass': '패스', 'career.attr.speed': '속도', 'career.attr.stamina': '지구력', 'career.attr.tackle': '태클', 'career.attr.strength': '힘',
  'career.attr.keeper': '골키퍼', 'career.attr.touch': '볼 터치',
  'career.attr.soon': '체격대로', 'career.attr.soon.note': '포지션과 체격으로 정해지는 능력치입니다', 'career.attr.part.note': '지금은 경기에 조금만 반영됩니다',
  'career.attr.cap': '지금은 {n}까지',
  'career.ovr': '종합',

  // 허브
  'career.hub.round': '{n}라운드', 'career.hub.last': '마지막 경기',
  'career.hub.tab.home': '운동장', 'career.hub.tab.player': '선수', 'career.hub.tab.league': '리그',
  'career.hub.season': '{n}시즌', 'career.hub.lv': '레벨 {n}', 'career.hub.pop': '인기도', 'career.hub.coin': '{n} 코인', 'career.hub.ap': '포인트 {n}',
  'career.hub.toEnd': '시즌 마무리',

  // 경기 전
  'career.pre.mission': '이번 경기 미션', 'career.pre.reward': '경험치 +{xp}, {coin} 코인, 훈련 기회 1번',
  'career.pre.crowd': '예상 구경꾼 {n}명', 'career.pre.crowd0': '구경꾼 없음', 'career.pre.crowd2': '예상 관중 {n}명', 'career.pre.venue': '{city} 운동장',
  'career.pre.go': '킥오프', 'career.pre.rival': '맞수전',
  'career.bar.attack': '공격', 'career.bar.defense': '수비', 'career.bar.speed': '속도', 'career.bar.tech': '기술', 'career.bar.special': '필살',

  // 미션
  'career.mission.M01.FW': '내 선수로 슛 {n}번 하기', 'career.mission.M01.MF': '내 선수로 패스 {n}번 잇기', 'career.mission.M01.DF': '내 선수로 패스 {n}번 잇기', 'career.mission.M01.GK': '내 골키퍼로 선방 {n}번 하기',
  'career.mission.M02.FW': '내 선수로 골이나 도움 {n}개 올리기', 'career.mission.M02.MF': '내 선수로 골이나 도움 {n}개 올리기', 'career.mission.M02.DF': '내 선수로 공 {n}번 뺏기', 'career.mission.M02.GK': '골키퍼의 손이나 발로 패스 {n}번 잇기',
  'career.mission.M03.team': '{n}실점 이하로 이기기', 'career.mission.M10.team': '{n}골 차 이상으로 이기기', 'career.mission.M19.team': '우리 팀이 {n}골 이상 넣기',
  'career.mission.M20.FW': '내 선수로 공 {n}번 뺏기', 'career.mission.M20.MF': '내 선수로 공 {n}번 뺏기',
  'career.mission.M21.FW': '내 선수로 슛 {n}번 하기', 'career.mission.M21.MF': '내 선수로 슛 {n}번 하기', 'career.mission.M21.DF': '내 선수로 골이나 도움 {n}개 올리기',
  'career.mission.done': '미션 달성', 'career.mission.fail': '미션 실패',

  // 경기 뒤
  'career.post.title': '경기 기록', 'career.post.titleLast': '마지막 경기 기록', 'career.post.win': '승리', 'career.post.draw': '무승부', 'career.post.loss': '패배', 'career.post.forfeit': '경기 포기',
  'career.post.rate': '평점', 'career.post.mvp': '오늘의 선수', 'career.post.xp': '경험치 +{n}', 'career.post.bank': '더 큰 무대가 필요합니다. 남는 경험치는 쌓아 둡니다',
  'career.post.lv': '레벨 {n}!', 'career.post.ap': '포인트 {n}개를 얻었습니다', 'career.post.coin': '+{n} 코인', 'career.post.pop': '인기도 +{n}',
  'career.post.rank': '{n}위', 'career.post.up': '{n}계단 상승', 'career.post.down': '{n}계단 하락', 'career.post.same': '순위 그대로',
  'career.post.next': '다음 경기로', 'career.post.hub': '운동장으로',
  'career.post.g': '골', 'career.post.a': '도움', 'career.post.p': '패스', 'career.post.steal': '공 뺏기', 'career.post.sv': '선방', 'career.post.others': '다른 운동장',
  'career.pay.base': '경기 수당', 'career.pay.result': '승리 수당', 'career.pay.draw': '무승부 수당', 'career.pay.contrib': '활약 수당', 'career.pay.mvp': '오늘의 선수', 'career.pay.mission': '미션',

  // 알림 띠
  'career.note.lv': '레벨 {n}! 포인트를 {ap}개 얻었습니다', 'career.note.attr': '훈련으로 {attr} +1', 'career.note.easier': '감독님 말씀: 요즘 힘들지? 조금 쉽게 해도 괜찮아', 'career.note.harder': '감독님 말씀: 요즘 너무 쉽지? 난이도를 한 칸 올려 보자', 'career.tip.go': '난이도 바꾸기',
  'career.note.cap': '이 무대에서 오를 수 있는 끝까지 왔습니다', 'career.note.bank': '쌓아 둔 경험치로 레벨이 올랐습니다', 'career.note.news': '새 기사가 나왔습니다', 'career.note.first': '첫 승리입니다!',
  'career.note.free': '첫 경기 전에는 포인트를 무료로 되돌립니다',
  'career.tip.soft': '다음 경기는 조금 쉽게', 'career.tip.done': '다음 경기부터 조금 쉬워집니다. 보상은 같습니다.', 'career.tip.undo': '되돌리기', 'career.tip.hard': '다음 경기는 한 칸 어렵게', 'career.tip.hard.done': '다음 경기부터 상대가 더 강해집니다.', 'career.tip.stage': '새 무대의 상대는 더 빠릅니다.',

  // 선수 탭
  'career.me.spend': '포인트 쓰기', 'career.me.ok': '이대로 올리기',
  'career.me.drill': '자동 훈련',
  'career.drill.tr_run': '달리기', 'career.drill.tr_pass': '패스', 'career.drill.tr_shot': '슛', 'career.drill.tr_tackle': '태클',
  'career.me.extra.done': '특별 훈련은 경기 사이에 한 번입니다',
  'career.me.boots': '축구화 색 바꾸기, {n} 코인',
  'career.me.poor': '코인이 모자랍니다', 'career.me.total.line': '{m}경기 {g}골 도움 {a}개',

  // 리그 탭
  'career.league.table': '순위표', 'career.league.fixtures': '일정과 결과', 'career.league.goals': '득점 순위', 'career.league.assists': '도움 순위', 'career.league.scout': '스카우트 보고서', 'career.league.news': '지난 기사',
  'career.league.cols': '경기 승 무 패 득실 승점',
  'career.scout.lead': '한 단계 위 팀들이 보는 것', 'career.scout.rep': '평판', 'career.scout.pop': '인기도', 'career.scout.need': '{n} 필요', 'career.scout.ok': '충분합니다',
  'career.scout.early': '세 경기를 뛰면 평판이 보입니다', 'career.scout.skip': '두 단계를 한 번에 오르려면 평판 {n}과 리그 1위 또는 시즌 최우수 선수가 필요합니다',
  'career.scout.title': '우리 팀이 우승하면 팀과 함께 올라갑니다', 'career.scout.end': '지금은 핫케이크 리그가 가장 높은 무대입니다. 그 위의 리그는 준비하고 있습니다', 'career.scout.goal': '평판을 {n}까지 올리면 위 리그에서 제안이 옵니다', 'career.scout.fans': '인기도를 {n}까지 올리면 위 리그에서 제안이 옵니다', 'career.scout.soon': '이대로 마치면 위 리그에서 제안이 옵니다',
  'career.goal.head': '이번 시즌 목표', 'career.goal.wait': '다음 시즌의 제안이 기다리고 있습니다', 'career.goal.next': '다음 시즌 목표', 'career.goal.title': '{league} 우승', 'career.goal.again': '{n}년 연속 우승', 'career.goal.scorer': '득점왕', 'career.goal.mvp': '시즌 최우수 선수',

  // 윗리그의 초대장 (SHOP_SPEC 7.1): 새 리그가 열리기 전에 이미 자격을 보인 저장이 받는다. {place} 그 무대 · {from} 지금의 리그
  'career.open.new': '새 리그가 열렸습니다: 떡케이크 리그, 핫케이크 리그',
  'career.call.line': '{league}에서 초대장이 왔습니다', 'career.call.go': '초대장 보기', 'career.call.title': '{league}의 초대장',
  'career.call.body': '{from}에서 보여 준 활약을 보고 {place}의 구단이 자리를 비워 두었습니다. 남은 {n}경기는 어떻게 할까요?',
  'career.call.stay': '남은 경기를 다 뛰기', 'career.call.keep': '초대장은 그대로 남습니다. 시즌이 끝나면 {league}의 제안이 옵니다',
  'career.call.now': '지금 시즌을 마치고 가기', 'career.call.now.body': '남은 경기는 동료들이 대신 뛰고 수당은 그대로 받습니다. 내 선수의 기록은 늘지 않고, 팀 순위는 달라질 수 있습니다',
  'career.call.clubs': '{league}의 구단', 'career.call.ok': '이렇게 하기',
  'career.call.done': '동료들이 남은 {n}경기를 {w}승 {d}무 {l}패로 마쳤습니다. 수당 {c} 코인을 받았습니다',

  // 시즌 끝
  'career.end.title': '{n}시즌을 마쳤습니다', 'career.end.champ': '우승!', 'career.end.mvp': '시즌 최우수 선수',
  'career.end.rate': '평균 평점', 'career.end.rep': '평판', 'career.end.up': '승격', 'career.end.down': '강등',
  'career.end.offers': '들어온 제안', 'career.end.none': '이번에는 위에서 온 제안이 없습니다',
  'career.end.need.rep': '평판 {n}부터 위에서 제안이 옵니다. 지금은 {v}입니다', 'career.end.need.pop': '인기도 {n}부터 위에서 제안이 옵니다. 지금은 {v}입니다',
  'career.offer.up': '한 단계 위', 'career.offer.skip': '두 단계 위', 'career.offer.same': '같은 리그 팀', 'career.offer.stay': '팀에 남기', 'career.offer.promo': '승격, 재계약', 'career.offer.safe': '같은 리그에서 온 손길',
  'career.offer.wage': '연봉 {n} 코인', 'career.offer.sign': '계약금 {n} 코인', 'career.offer.rank': '지난 시즌 {n}위', 'career.offer.lv': '여기서는 레벨 {n}까지 성장', 'career.offer.pick': '추천', 'career.offer.go': '서명하러 가기',

  // 서명
  'career.sign.join': '입단 계약서', 'career.sign.book': '회원 가입서', 'career.sign.renew': '재계약서', 'career.sign.up': '승격 재계약서',
  'career.sign.wage': '연봉', 'career.sign.wage.v': '{n} 코인, 경기마다 {w}', 'career.sign.no': '등 번호', 'career.sign.no.v': '{n}번', 'career.sign.term': '기간', 'career.sign.term.v': '한 시즌',
  'career.sign.name': '서명', 'career.sign.hello': '환영합니다, {name} 선수', 'career.sign.again': '올해도 함께합니다, {name} 선수', 'career.sign.back': '아직 생각해 볼게요',

  // 선택지 · 저장
  'career.opt.title': '도전 모드 설정', 'career.opt.diff': '난이도', 'career.opt.diff.-1': '쉬움', 'career.opt.diff.0': '보통', 'career.opt.diff.1': '어려움', 'career.opt.diff.soft': '조금 쉽게',
  'career.opt.len': '경기 길이', 'career.opt.len.0.75': '짧게', 'career.opt.len.1': '보통', 'career.opt.len.1.5': '길게', 'career.opt.same': '무엇을 골라도 보상은 같습니다',
  'career.opt.autoAp': '포인트 자동으로 쓰기',
};

/** 새 화면(시험판 6)의 글자 */
export const TEXT_LOOK = {
  'career.look.lv': '레벨',
  'career.hub.season.now': '{season}시즌 {round}라운드', 'career.look.homeGame': '홈 경기', 'career.look.awayGame': '원정 경기',
  'career.look.wdl': '{w}승 {d}무 {l}패', 'career.look.opts': '설정', 'career.look.news': '지난 기사', 'career.look.mine': '내 기록',
  'career.look.rec.FW': '{m}경기 {g}골 도움 {a}개', 'career.look.rec.MF': '{m}경기 {g}골 도움 {a}개', 'career.look.rec.DF': '{m}경기 공 뺏기 {st}번 도움 {a}개', 'career.look.rec.GK': '{m}경기 선방 {sv}번 패스 {p}번',
  'career.look.rate': '평점 {n}', 'career.look.rec.none': '아직 뛴 경기가 없습니다', 'career.look.role': '{role}, 종합 {n}', 'career.look.final': '최종',
  'career.look.clear.d': '이 칸의 선수를 지웁니다',
  'career.look.copied': '복사했습니다',
  'career.look.ovr': '종합', 'career.look.rating': '평점', 'career.look.total': '통산', 'career.look.auto': '추천대로', 'career.look.train': '특별 훈련', 'career.look.done': '마쳤습니다',
  'career.look.coin': '{n} 코인', 'career.look.tag': '이름표', 'career.look.reset': '되돌려받기', 'career.look.free': '무료',
  'career.look.win': '{n}승', 'career.look.games': '{n}경기', 'career.look.prize': '상금 코인',
  'career.look.pay': '연봉', 'career.look.fee': '계약금', 'career.look.nofee': '없음', 'career.look.last': '지난 시즌', 'career.look.cap': '성장 한도',
  'career.look.each': '경기마다',
  'career.keys.case': '대소문자', 'career.look.mix': '무작위', 'career.look.part': '조금 반영',
};
