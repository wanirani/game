// src/data/career/text_cup.js — 골이야컵 · 결과만 보기 · 걸린 것 · 계약 카드와 약속 · 시상식 · 정상의 목표 · 오늘의 한 줄의 글자 (docs/TOP_SPEC.md 14.2 · 14.3). 담당 마.
//# allFunctionsCalledOnLoad
// 규칙은 열쇠를 돌려주고 화면이 여기의 글을 읽는다. 타이틀은 이 파일을 받지 않는다 (ui/career.js 의 open 이 addText 로 넣는다).
// 조사가 붙는 자리({club|이})가 있는 글은 career/news.js 의 fill(t(key), vars) 으로 채운다. 오늘의 한 줄은 text.js 의 clean 을 거친다.

export const TEXT_CUP = {
  // 골이야컵
  'career.cup.name': '골이야컵', 'career.cup.r.0': '8강', 'career.cup.r.1': '4강', 'career.cup.r.2': '결승', 'career.cup.r.3': '우승', 'career.cup.day': '골이야컵 {round}',
  'career.cup.locked': '골이야컵은 떡케이크 리그부터 나갑니다.', 'career.cup.open': '골이야컵에 나갑니다!', 'career.cup.nextyear': '다음 시즌부터 골이야컵에 나갑니다.',
  'career.cup.about': '여덟 구단이 세 번의 단판으로 겨룹니다.', 'career.cup.prize': '우승하면 {n} 코인을 받습니다.', 'career.cup.ko': '지면 끝납니다', 'career.cup.draw': '비기면 골든골로 가립니다.', 'career.cup.say.0': '큰 구단은 주전 몇 명을 쉬게 했습니다.',
  'career.cup.say.1': '컵에는 쉬운 상대가 없습니다.', 'career.cup.say.2': '두 구단 모두 가장 좋은 다섯이 나옵니다.', 'career.cup.say.3': '상대도 가장 좋은 다섯이 나와 리그에서보다 강합니다.', 'career.cup.home': '우리 홈에서 합니다.', 'career.cup.away': '{club} 홈에서 합니다.',
  'career.cup.rank': '{league} {n}위', 'career.cup.board': '대진표', 'career.cup.board.wait': '{n}라운드가 끝나면 열립니다.', 'career.cup.rest': '이번 컵은 쉬기',
  'career.cup.rest.q': '이번 시즌의 골이야컵에는 나가지 않습니다. 벌은 없고 상도 없습니다.', 'career.cup.rest.yes': '쉬겠습니다', 'career.cup.rest.no': '돌아가기', 'career.cup.sp': '오늘의 컵 스페셜',
  'career.cup.go': '{round}에 올라갔습니다!', 'career.cup.in': '{round} 진출!', 'career.cup.foe': '{round}에서 {club|과} 만납니다.', 'career.cup.out': '이번 컵은 여기까지입니다.', 'career.cup.win': '골이야컵 우승!', 'career.cup.win.sub': '{club|이} 우승컵을 들어 올렸습니다.',
  'career.cup.second': '한 걸음이 모자랐습니다. 준우승입니다.', 'career.cup.up': '윗리그 구단을 이겨 인기도가 두 배입니다.', 'career.cup.how.g.w': '골든골로 이겼습니다.', 'career.cup.how.g.l': '골든골로 졌습니다.',
  'career.cup.how.on.w': '유효 슈팅이 더 많아 이겼습니다.', 'career.cup.how.on.l': '상대의 유효 슈팅이 더 많아 졌습니다.', 'career.cup.how.sh.w': '슈팅이 더 많아 이겼습니다.', 'career.cup.how.sh.l': '상대의 슈팅이 더 많아 졌습니다.',
  'career.cup.how.po.w': '공을 더 오래 가져서 이겼습니다.', 'career.cup.how.po.l': '상대가 공을 더 오래 가져서 졌습니다.', 'career.cup.early': '남은 골이야컵도 함께 끝납니다.', 'career.cup.end.win': '골이야컵에서 우승했습니다.',
  'career.cup.end.second': '골이야컵에서 준우승했습니다.', 'career.cup.end.semi': '골이야컵 4강까지 올랐습니다.', 'career.cup.end.quarter': '골이야컵 8강에서 멈췄습니다.', 'career.cup.end.rest': '이번 골이야컵은 쉬었습니다.',
  'career.cup.book': '골이야컵: 우승 {w}번, 준우승 {f}번, 4강 {s}번',
  // 수당의 갈래
  'career.pay.cup': '컵 상금', 'career.pay.golden': '골든골', 'career.pay.card': '연봉형 계약', 'career.pay.wish': '약속',
  // 경기 뒤의 다음 날
  'career.post.next.cup': '다음은 골이야컵 {round}입니다.', 'career.post.next.club': '다음에는 {club|과} 만납니다.', 'career.post.next.league': '다음은 리그 {n}라운드입니다. {club|과} 만납니다.',
  // 결과만 보기
  'career.skip': '결과만 보기 (이번 시즌 {n}번 남음)', 'career.skip.q': '이 경기는 동료들이 대신 뜁니다. 기본 수당 {n} 코인만 받습니다.', 'career.skip.no': '돌아가기', 'career.skip.yes': '결과 보기', 'career.skip.title': '동료들이 뛴 경기',
  'career.skip.got': '기본 수당 {n} 코인과 경험치 {x}', 'career.skip.book': '결과만 본 경기 {n}',
  // 지금 걸린 것
  'career.stake.cup': '골이야컵 {round}입니다. 이기면 {next}에 올라갑니다.', 'career.stake.cup.final': '골이야컵 결승입니다. 이기면 우승컵을 듭니다.', 'career.stake.title.win': '이기면 우승입니다.',
  'career.stake.title.draw': '비겨도 우승입니다.', 'career.stake.title.need': '우리가 이기고 {club|이} 이기지 못하면 우승입니다.', 'career.stake.up.win': '이기면 케이크 리그에 올라갑니다.', 'career.stake.safe': '이기면 내려가는 자리에서 벗어납니다.',
  'career.stake.safe.near': '내려가는 자리와 승점 {n}점 차이입니다.', 'career.stake.safe.tie': '내려가는 자리와 승점이 같습니다.', 'career.stake.lead': '이기면 선두를 지킵니다.', 'career.stake.lead.tie': '2위와 승점이 같습니다.', 'career.stake.rise': '이기면 {n}위까지 올라갈 수 있습니다.', 'career.stake.rival': '맞수 {club|과} 만나는 날입니다.',
  'career.stake.wish': '약속까지 {what} 남았습니다.', 'career.stake.scorer': '득점 1위까지 {n}골 남았습니다.', 'career.stake.scorer.top': '득점 1위입니다. 끝까지 자리를 지키세요.',
  // 다른 구장의 소식 (하프 타임)
  'career.other.half': '다른 구장 소식: {club|이} 전반까지 {gf} 대 {ga}입니다.',
  // 계약 카드
  'career.card.title': '계약 조건을 하나 고르세요', 'career.card.pay': '연봉형: 뛴 경기의 기본 수당이 15% 늘어납니다.', 'career.card.grow': '성장형: 뛴 경기의 경험치가 10% 늘어납니다.',
  'career.card.fame': '인기형: 뛴 경기의 인기도가 20% 늘어납니다.', 'career.card.on': '선택',
  // 이번 시즌의 약속
  'career.wish.title': '이번 시즌의 약속을 하나 고르세요', 'career.wish.note': '지키지 못해도 잃는 것은 없습니다.', 'career.wish.lv.1': '쉬움', 'career.wish.lv.2': '보통', 'career.wish.lv.3': '도전',
  'career.wish.prize': '지키면 {n} 코인', 'career.wish.V01': '순위표의 {n}위 안으로 마치기', 'career.wish.V02': '홈에서 {n}번 이기기',
  'career.wish.V03.FW': '한 시즌에 {n}골 넣기', 'career.wish.V08.FW': '한 시즌에 {n}골 넣기', 'career.wish.V03.MF': '골과 도움을 {n}개 만들기', 'career.wish.V08.MF': '골과 도움을 {n}개 만들기',
  'career.wish.V03.DF': '공을 {n}번 뺏기', 'career.wish.V08.DF': '공을 {n}번 뺏기', 'career.wish.V03.GK': '한 골까지만 내준 경기 {n}번 만들기', 'career.wish.V08.GK': '무실점 경기 {n}번 만들기',
  'career.wish.V04': '골이야컵에서 한 번 이기기', 'career.wish.V05': '3위 안으로 마치기', 'career.wish.V06': '맞수 {club|을} 이기고 더 높은 자리로 마치기', 'career.wish.V07': '{n}경기 연속으로 지지 않기',
  'career.wish.V09': '골이야컵 결승에 오르기', 'career.wish.V10': '리그 우승', 'career.wish.V11': '골이야컵 우승', 'career.wish.V12': '지난 시즌 상위 세 구단을 모두 이기기', 'career.wish.V13': '{award} 받기', 'career.wish.V13.any': '시즌 상 받기', 'career.card.tab': '계약 조건', 'career.wish.tab': '약속',
  'career.wish.what.win': '{n}승', 'career.wish.what.goal': '{n}골', 'career.wish.what.point': '골이나 도움 {n}개', 'career.wish.what.steal': '공 뺏기 {n}번', 'career.wish.what.clean': '무실점 {n}경기', 'career.wish.what.match': '{n}경기',
  'career.wish.what.place': '{n}계단', 'career.wish.done': '지켰습니다! 시즌이 끝나면 상을 받습니다.', 'career.wish.lost': '지키지 못했습니다.', 'career.wish.ok': '약속을 지켰습니다! {n} 코인을 받았습니다.',
  // 시즌 시상식
  'career.award.title': '시즌 시상식', 'career.award.got': '{name} 선수가 {award|을} 받았습니다!', 'career.award.other': '{award}: {name} ({club})', 'career.award.why.top_scorer': '{n}골로 득점 1위',
  'career.award.why.best_assist': '도움 {n}개로 도움 1위', 'career.award.why.best_defender': '수비수 가운데 가장 높은 평점', 'career.award.why.best_keeper': '리그에서 골을 가장 적게 내준 골키퍼',
  'career.award.why.best_player': '시즌에서 가장 빛난 선수', 'career.award.why.young_player': '이 리그의 첫 시즌을 훌륭하게 보낸 선수', 'career.award.why.best_goal': '한 시즌에 세 가지 멋진 골을 넣은 선수',
  'career.award.next': '두드려서 넘기기',
  // 별 잡기 · 강한 곳과 빈 곳
  'career.star.catch': '별 잡기 {n} / 11', 'career.foe.strong': '강한 곳', 'career.foe.weak': '빈 곳', 'career.foe.strong.press': '가운데에서 둘이 함께 달려듭니다.',
  'career.foe.weak.press': '측면이 비어 있습니다. 공을 빨리 내주고 옆으로 도세요.', 'career.foe.strong.counter': '앞의 한 명이 빠르고 강합니다.', 'career.foe.weak.counter': '가운데가 얇습니다. 뒤를 비우지 말고 천천히 올라가세요.',
  'career.foe.strong.short': '다섯 명의 실력이 고르고 공을 오래 가집니다.', 'career.foe.weak.short': '힘으로 버티는 선수가 없습니다. 받는 순간에 붙으세요.', 'career.foe.strong.long': '앞의 두 명이 멀리서도 찹니다.',
  'career.foe.weak.long': '가운데가 비어 있습니다. 그 자리에서 공을 받으세요.', 'career.foe.strong.body': '뒷문이 단단하고 몸싸움이 강합니다.', 'career.foe.weak.body': '앞이 약합니다. 정면을 피하고 멀리서 차 보세요.',
  'career.foe.strong.trick': '앞의 세 명이 화려합니다.', 'career.foe.weak.trick': '뒷문이 열려 있습니다. 공을 뺏으면 바로 앞으로 보내세요.',
  // 정상의 목표
  'career.top.head': '정상의 목표', 'career.top.run': '연속 우승 {n}번', 'career.top.double': '한 시즌에 리그와 컵을 모두 우승하기', 'career.top.unbeaten': '진 경기 없이 우승하기',
  'career.top.stars': '케이크 리그의 별 열한 명을 모두 이기기 ({n} / 11)', 'career.top.clubs': '케이크 리그의 열두 구단을 모두 이기기 ({n} / 12)', 'career.top.best': '케이크 리그 최다 기록: 골 {g}, 도움 {a}, 선방 {v}',
  'career.top.best.new': '케이크 리그의 내 기록을 새로 썼습니다!', 'career.top.sky': '지금은 케이크 리그가 가장 높은 무대입니다. 바다 건너의 리그는 준비하고 있습니다.', 'career.top.full': '레벨이 끝까지 올랐습니다. 남은 경험치는 다음 무대를 위해 쌓아 두었습니다.',
  // 칭호
  'career.title.cup': '컵의 주인', 'career.title.stars': '별 사냥꾼', 'career.title.unbeaten': '지지 않는 사람', 'career.title.double': '두 개의 컵',
  // 연습 메달의 코인
  'career.medal.got': '연습장 메달 {n}개를 확인했습니다. {m} 코인을 받았습니다.', 'career.medal.one': '연습 메달 값으로 {m} 코인을 받았습니다.',
  // 일정 띠
  'career.cal.more': '+{n}',

  // 오늘의 한 줄: 갈래마다 넷 (고르는 차례 10.5, 자리의 뜻 14.3)
  'career.daily.cup.w.0': '{us}, 골이야컵 {round} 통과', 'career.daily.cup.w.1': '단판 승부, 웃은 쪽은 {us}', 'career.daily.cup.w.2': '{foe|을} 넘고 {next|으로}',
  'career.daily.cup.w.3': '{us} 팬들, 우승컵 꿈을 하루 더 꾸다', 'career.daily.cup.l.0': '{us}, 골이야컵은 내년에', 'career.daily.cup.l.1': '한 번의 승부가 갈랐다… {us} 탈락',
  'career.daily.cup.l.2': '{foe}에 막힌 {us}, 리그에 힘 모은다', 'career.daily.cup.l.3': '컵은 끝났어도 시즌은 길다, {us}', 'career.daily.lead.0': '{lead}, 선두로 올라섰다',
  'career.daily.lead.1': '순위표의 맨 위가 바뀌었다, 이제 {lead}', 'career.daily.lead.2': '{lead|이} 1위를 빼앗았다', 'career.daily.lead.3': '새 선두 {lead}, 얼마나 버틸까',
  'career.daily.rout.0': '{us}의 골 잔치, {foe|을} {a} 대 {b|으로}', 'career.daily.rout.1': '{us}, {a}골 폭발', 'career.daily.rout.2': '{foe} 골키퍼, 바쁜 하루',
  'career.daily.rout.3': '{us|이} 뜨겁다! {a} 대 {b} 대승', 'career.daily.turn.0': '끝까지 뛴 {us}, 경기를 뒤집었다', 'career.daily.turn.1': '{us}, 지고 있던 경기를 이겼다',
  'career.daily.turn.2': '포기를 모르는 {us}, {foe|을} 역전', 'career.daily.turn.3': '마지막에 웃은 {us}', 'career.daily.me.0': '{name}의 날', 'career.daily.me.1': '{name}, 오늘의 주인공',
  'career.daily.me.2': '{us}의 {name|이} 경기를 이끌었다', 'career.daily.me.3': '관중석이 {name|을} 불렀다', 'career.daily.run.0': '{us}, {n}연승. 다음은 {foe}', 'career.daily.run.1': '멈추지 않는 {us}, 벌써 {n}연승',
  'career.daily.run.2': '{n}경기를 내리 이긴 {us}', 'career.daily.run.3': '{us|을} 누가 막나', 'career.daily.rival.0': '맞수 {riv|은} {result}. 차이는 {n}점',
  'career.daily.rival.1': '{riv} 소식에 {us} 팬들도 귀를 세웠다', 'career.daily.rival.2': '{us|과} {riv}, 승점 {n}점 사이', 'career.daily.rival.3': '맞수 {riv}, 오늘은 {result}',
  'career.daily.upset.0': '이변! {low|이} {high|을} 잡았다', 'career.daily.upset.1': '{high}, {low}에 덜미', 'career.daily.upset.2': '순위표는 숫자일 뿐, {low|이} 웃었다',
  'career.daily.upset.3': '{low} 감독 \'우리는 늘 준비되어 있었다\'', 'career.daily.top.0': '득점 1위는 {who}, {n}골', 'career.daily.top.1': '{who}, {n}골로 맨 위에', 'career.daily.top.2': '골든붓 경쟁의 새 얼굴 {who}',
  'career.daily.top.3': '{who}의 발끝이 가장 뜨겁다', 'career.daily.gap.0': '{n}라운드 마감, 1위 {lead|과} {us}의 차이는 {m}점', 'career.daily.gap.1': '{n}라운드가 끝났다. {us|은} {rank}위',
  'career.daily.gap.2': '{us} 감독 \'한 경기씩 간다\'', 'career.daily.gap.3': '순위표가 촘촘하다, {us|은} {rank}위',
  'career.daily.res.w': '승리', 'career.daily.res.d': '무승부', 'career.daily.res.l': '패배',
};
