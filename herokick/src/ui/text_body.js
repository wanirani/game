// src/ui/text_body.js — 시험판 11 의 몸 · 필살기 셋 · 골키퍼 · 몸 다시 정하기 · 새 외형 · 업데이트 소식의 글 (docs/GROW_SPEC.md 8.2 ~ 8.7). 담당 ui.
//# allFunctionsCalledOnLoad
// 도전 모드를 열 때 받는다: ui/career.js 의 open() 이 addText 로 더한다. 글은 명세의 마지막 문장 그대로다. 고치면 명세도 함께 고친다.
// {n} 뒤에 숫자에 따라 달라지는 조사(이 · 가 · 을 · 를)를 붙이지 않는다. '마디' 라는 말은 화면에 쓰지 않는다.

export const TEXT_BODY = Object.freeze({
  // ── 선수 탭의 훈련장 단추 (8.1): 훈련장의 나머지 글은 훈련장을 누를 때 오므로 이 둘만 여기에 있다 ──
  'drill.yard': '훈련장', 'drill.yard.say': '여러 가지 훈련을 직접 합니다', 'career.hub.yard': '훈련장 가기',

  // ── 능력치 화면 (8.2) ──
  'career.body.mean.footR': '오른발로 찬 슛과 패스가 빨라지고 덜 빗나갑니다.', 'career.body.mean.footL': '왼발로 찬 슛과 패스가 빨라지고 덜 빗나갑니다.',
  'career.body.mean.dribble': '공을 몰며 더 날쌔게 돌고, 공을 덜 빼앗깁니다.', 'career.body.mean.shotPower': '슛이 더 빠르게 날아갑니다.',
  'career.body.mean.shotAcc': '슛이 노린 곳에 더 가깝게 갑니다.', 'career.body.mean.heading': '공중볼을 더 자주 따내고, 헤딩이 세고 정확해집니다.',
  'career.body.mean.pass': '패스가 빨라지고 덜 빗나갑니다.', 'career.body.mean.speed': '더 빨리 달립니다.',
  'career.body.mean.stamina': '더 오래 달리고, 숨을 더 빨리 고릅니다.', 'career.body.mean.tackle': '발이 더 멀리 닿고, 빗나가도 금방 일어납니다.',
  'career.body.mean.strength': '부딪쳐도 덜 휘청이고, 상대를 더 멀리 밀어냅니다.', 'career.body.mean.keeper': '골키퍼로 뛸 때만 쓰는 능력입니다.',
  'career.body.mean.keeper.GK': '더 빠른 공을 잡고, 몸을 더 빨리 날립니다.', 'career.body.mean.touch': '빠른 공도 한 번에 잡고, 감아 찬 공이 더 휩니다.',
  'career.body.num.footR': '오른발 슛 {n} km/h', 'career.body.num.footL': '왼발 슛 {n} km/h', 'career.body.num.dribble': '달리면서 1초에 {n}도까지 돌 수 있습니다',
  'career.body.num.shotPower': '가득 채운 슛 {n} km/h', 'career.body.num.shotAcc': '20 m 슛이 빗나가는 폭 {n} cm', 'career.body.num.heading': '비슷한 상대와 공중볼을 열 번 다투면 {n}번 따냅니다',
  'career.body.num.pass': '20 m 패스가 빗나가는 폭 {n} cm', 'career.body.num.speed': '잔디에서 전력 질주 {n} km/h', 'career.body.num.stamina': '쉬지 않고 질주 {n}초',
  'career.body.num.tackle': '빗나간 뒤 다시 태클까지 {n}초', 'career.body.num.strength': '어깨로 밀어내는 거리 {n} cm', 'career.body.num.keeper': '잡을 수 있는 공 {n} km/h',
  'career.body.num.touch': '한 번에 잡는 공 {n} km/h',
  // 단위와 짧은 이름. 숫자 하나를 문장 밖에서 따로 보일 때 쓴다: '왼발 슛 100 km/h, 올리면 102 km/h' 의 뒤쪽, 올린 뒤의 판
  'career.body.unit.footR': ' km/h', 'career.body.unit.footL': ' km/h', 'career.body.unit.dribble': '도', 'career.body.unit.shotPower': ' km/h', 'career.body.unit.shotAcc': ' cm', 'career.body.unit.heading': '번',
  'career.body.unit.pass': ' cm', 'career.body.unit.speed': ' km/h', 'career.body.unit.stamina': '초', 'career.body.unit.tackle': '초', 'career.body.unit.strength': ' cm', 'career.body.unit.keeper': ' km/h', 'career.body.unit.touch': ' km/h',
  'career.body.short.footR': '오른발 슛', 'career.body.short.footL': '왼발 슛', 'career.body.short.dribble': '1초에 도는 각도', 'career.body.short.shotPower': '가득 채운 슛', 'career.body.short.shotAcc': '슛이 빗나가는 폭', 'career.body.short.heading': '열 번에 따내는 공중볼',
  'career.body.short.pass': '패스가 빗나가는 폭', 'career.body.short.speed': '전력 질주', 'career.body.short.stamina': '쉬지 않고 질주', 'career.body.short.tackle': '다시 태클까지', 'career.body.short.strength': '밀어내는 거리', 'career.body.short.keeper': '잡을 수 있는 공', 'career.body.short.touch': '한 번에 잡는 공',
  'career.body.if': '{now}, 올리면 {then}', 'career.body.if.s': '{now}. 올리면 {then}입니다', 'career.body.cap': '지금은 {n}까지 올릴 수 있습니다.', 'career.body.full': '이번 레벨에서 올릴 수 있는 만큼 올렸습니다.',
  'career.body.told': '이렇게 좋아졌습니다', 'career.body.try': '써 보기', 'career.body.try.was': '올리기 전', 'career.body.try.now': '지금',
  // 다음 경기에서 볼 것 (올린 뒤의 판 아래 한 줄. 가장 많이 올린 능력치의 것)
  'career.body.next.footR': '다음 경기에서 오른발로 차 보세요.', 'career.body.next.footL': '다음 경기에서 왼발로 차 보세요.', 'career.body.next.dribble': '다음 경기에서 달리다가 휙 꺾어 보세요.',
  'career.body.next.shotPower': '다음 경기에서 막대를 가득 채워 차 보세요.', 'career.body.next.shotAcc': '다음 경기에서 달리면서 구석을 노려 보세요.', 'career.body.next.heading': '다음 경기에서 크로스에 뛰어들어 보세요.',
  'career.body.next.pass': '다음 경기에서 먼 동료에게 패스해 보세요.', 'career.body.next.speed': '다음 경기에서 빈 곳으로 끝까지 달려 보세요.', 'career.body.next.stamina': '다음 경기에서 평소보다 길게 달려 보세요.',
  'career.body.next.tackle': '다음 경기에서 과감하게 태클해 보세요.', 'career.body.next.strength': '다음 경기에서 어깨로 부딪쳐 보세요.', 'career.body.next.keeper': '다음 경기에서 센 슛을 잡아 보세요.',
  'career.body.next.touch': '다음 경기에서 센 패스를 받아 보세요.',
  // 약한 발로 차는 법: 그 발의 줄의 뜻 앞과, 올린 뒤의 판. 센 발은 앞으로 찰 때도 나간다 (sim/acthelp.js 의 footFor)
  'career.body.foot.L': '골문을 보고 왼쪽으로 비켜 달리며 슛하면 왼발로 찹니다.', 'career.body.foot.R': '골문을 보고 오른쪽으로 비켜 달리며 슛하면 오른발로 찹니다.', 'career.body.foot.mean': '슛과 패스가 빨라지고 덜 빗나갑니다.',
  'career.body.by.L': '왼발', 'career.body.by.R': '오른발',      // 내 슛의 km/h 앞 (ui/notices.js)
  // 첫 장면의 꼬리표 (경기 안. 한 경기에 셋까지)
  'career.body.first.footR': '오른발 슛 {n} km/h, 더 세졌습니다', 'career.body.first.footL': '왼발 슛 {n} km/h, 더 세졌습니다', 'career.body.first.dribble': '더 날쌔게 꺾었습니다',
  'career.body.first.shotPower': '슛 {n} km/h, 더 빨라졌습니다', 'career.body.first.shotAcc': '슛이 더 곧게 갔습니다', 'career.body.first.heading': '공중볼을 따냈습니다',
  'career.body.first.pass': '패스가 더 곧게 갔습니다', 'career.body.first.speed': '전력 질주 {n} km/h, 더 빨라졌습니다', 'career.body.first.stamina': '한참 달려도 힘이 남았습니다',
  'career.body.first.tackle': '더 빨리 일어났습니다', 'career.body.first.tackle.win': '발이 더 멀리 닿았습니다', 'career.body.first.strength': '더 멀리 밀어냈습니다',
  'career.body.first.keeper': '더 센 공을 잡았습니다', 'career.body.first.touch': '빠른 공을 한 번에 잡았습니다',
  // 마디 (50 · 60 · 70 · 80 · 90 에 올라선 날, 올린 뒤의 판에서 그 줄 아래)
  'career.body.mark': '{name} 능력이 {n}에 올라섰습니다. 경기에서 모습이 달라집니다.',
  // 잠겼던 두 능력치가 열린 날 (업데이트한 뒤 선수 화면을 처음 열 때 한 번)
  'career.body.open': '이제 헤딩과 지구력도 올릴 수 있습니다.',

  // 특별 훈련이 더 올릴 것이 없을 때와, 포인트를 되돌리기 전의 물음
  'career.look.full': '가득 참', 'career.me.extra.full': '이 훈련으로 더 오를 능력치가 없습니다.', 'career.me.extra.other': '자동 훈련에서 다른 훈련을 골라 주세요.',
  'career.me.reset.ask': '포인트 {n}개를 모두 돌려받을까요?', 'career.me.reset.body': '나눈 포인트가 모두 돌아오고, 능력치는 그만큼 내려갑니다.', 'career.me.reset.free': '이번에는 무료입니다.', 'career.me.reset.coin': '{n}\u00a0코인이 듭니다.',

  // ── 필살기 화면 (8.3) ──
  'career.sp.kind.shot': '슛 필살기', 'career.sp.kind.dribble': '돌파 필살기', 'career.sp.kind.defense': '수비 필살기', 'career.sp.kind.save': '세이브 필살기',
  'career.sp.lock': '레벨 {n}부터 배울 수 있습니다.', 'career.sp.lock.up': '윗 리그로 올라가면 레벨 {n}부터 배울 수 있습니다.', 'career.sp.wait': '새 필살기 수업', 'career.sp.wait.pick': '필살기 고르기', 'career.sp.wait.post': '상점의 기술 화면에서 새 필살기 수업을 골라 주세요.', 'career.sp.lesson.two': '수업 둘 가운데 하나를 골라 주세요.', 'career.sp.lesson': '수업을 끝내면 셋 가운데 하나를 배웁니다.', 'career.sp.lesson.one': '필살기 수업 둘 가운데 먼저 끝낸 쪽만 배웁니다. 끝내면 셋 가운데 하나를 고릅니다.', 'career.sp.pick3': '수업을 마쳤습니다. 배울 필살기를 하나 골라 주세요.',
  'career.sp.buy': '{n} 코인에 배우기', 'career.sp.buy.ask': '{name} 필살기를 {n} 코인에 배울까요?', 'career.sp.swap': '배운 필살기는 경기 전에 언제든 바꿀 수 있습니다.',
  'career.sp.got': '새 필살기를 배웠습니다: {name}', 'career.sp.open2': '둘째 필살기 수업이 열렸습니다.', 'career.sp.open3': '셋째 필살기 수업이 열렸습니다.',
  'career.sp.where.shot.dribble': '상대 진영에서는 슛, 우리 진영에서는 돌파가 나갑니다.', 'career.sp.where.shot.defense': '공을 몰 때는 슛, 공이 없을 때는 수비가 나갑니다.', 'career.sp.where.dribble.defense': '공을 몰 때는 돌파, 공이 없을 때는 수비가 나갑니다.', 'career.sp.where.shot.dribble.defense': '상대 진영에서는 슛, 우리 진영에서는 돌파, 공이 없을 때는 수비가 나갑니다.', 'career.sp.where.zone': '돌파를 배우면 필살 슛은 상대 진영에서만 나갑니다.',
  'career.sp.share': '필살기 셋을 끼면 기력이 조금 천천히 찹니다.', 'career.sp.less': '첫째 필살기보다 힘이 조금 약합니다.',
  'career.sp.turn.h': '상대 진영에서 돌파하려면 필살기 단추를 누른 채 손가락을 옆으로 미세요.', 'career.sp.turn.k': '상대 진영에서 돌파하려면 {S} 단추를 누른 채 {CURL} 단추도 누르세요.',
  'career.sp.up': '{n}번 더 쓰면 {k}단계가 됩니다.', 'career.sp.up4': '힘은 이미 가장 셉니다. {n}번 더 쓰면 내 구호를 외칩니다.', 'career.sp.up5': '{n}번 더 쓰면 컷인에 금빛 테가 생깁니다.', 'career.sp.max': '이 필살기를 완전히 익혔습니다.',
  'career.sp.cry': '구호 고르기', 'career.sp.cry.new': '이제 이 필살기를 쓸 때 내 구호를 외칠 수 있습니다.', 'career.sp.first.use': '처음 쓰는 필살기', 'career.sp.chain': '이어서!',
  'career.sp.gk.more': '세이브를 하나 더 배울 수 있습니다. 경기 전에 하나를 골라 가세요.',
  'career.sp.do.c_shot_ground': '공이 땅을 가르며 낮게 달려 앞을 막는 상대를 띄웁니다.', 'career.sp.do.c_shot_split': '공이 셋으로 갈라져 골키퍼가 진짜를 찾아야 합니다.',
  'career.sp.do.c_dribble_blink': '공과 함께 사라졌다가 몇 걸음 앞에 나타납니다.', 'career.sp.do.c_dribble_clone': '분신 둘과 함께 달려 상대를 헷갈리게 합니다.',
  'career.sp.do.c_defense_pull': '멀리 있는 공을 내 쪽으로 끌어옵니다.', 'career.sp.do.c_defense_shock': '바닥을 울려 둘레의 상대를 넘어뜨립니다.',
  'career.sp.how.shot2.h': '기력이 한 칸 차면 상대 진영에서 공을 몰다가 필살기 단추를 누르세요.', 'career.sp.how.shot2.k': '기력이 한 칸 차면 상대 진영에서 공을 몰다가 {S} 단추를 누르세요.',
  'career.sp.how.dribble2.h': '기력이 한 칸 차면 우리 진영에서 공을 몰다가 필살기 단추를 누르세요.', 'career.sp.how.dribble2.k': '기력이 한 칸 차면 우리 진영에서 공을 몰다가 {S} 단추를 누르세요.',
  'career.sp.cry.list': '받아라!|간다!|비켜라!|이거다!|막아 봐!|끝이다!|어딜 가!|못 간다!|내 공이야!|지금이야!|한 방이다!|날아라!',
  'career.sp.post.up': '{name} 필살기가 더 익숙해졌습니다. 이제 {n}단계입니다.', 'career.sp.post.cry': '{name} 필살기가 {n}단계가 되었습니다. 기술 화면에서 내 구호를 골라 보세요.',
  'career.sp.more': '다른 필살기 보기', 'career.sp.off': '이 칸 비우기', 'career.sp.stage': '{n}단계', 'career.sp.slot.1': '첫째', 'career.sp.slot.2': '둘째', 'career.sp.slot.3': '셋째',
  'career.sp.poor': '코인이 {n} 모자랍니다.', 'career.sp.same': '같은 종류의 필살기가 이미 있습니다. 다른 종류를 골라 주세요.', 'career.sp.cry.none': '구호 없음',

  // ── 골키퍼 (8.4) ──
  'career.role.GK.how': '평소에는 동료를 움직이고, 슛이 오면 골키퍼가 되어 막습니다.',
  'career.gk.first': '상대가 슛을 모으면 골키퍼를 잡습니다. 고리가 닫힐 때 {B}를 누르세요. 가만히 있어도 스스로 막습니다.',
  'career.rate.start': '공격의 시작',

  // ── 만들기의 체격 (8.5) ──
  'career.make.body.small': '작은 몸은 빠르게 돌고 오래 달립니다. 공중볼과 몸싸움은 불리합니다.', 'career.make.body.mid': '모자라는 것도 넘치는 것도 없는 몸입니다.',
  'career.make.body.tall': '큰 몸은 공중볼과 몸싸움에 강합니다. 달리기와 방향 바꾸기는 느립니다.',

  // ── 몸 다시 정하기 (8.6) ──
  'career.rebuild.open': '몸 다시 정하기',
  'career.rebuild.open.d': '한 번 무료',
  'career.rebuild.hub': '이제 키와 몸무게에 따른 장점이 더 뚜렷합니다. 선수 탭에서 몸을 한 번 무료로 다시 정할 수 있습니다.',
  'career.rebuild.s1': '키와 몸무게',
  'career.rebuild.s2': '점수 나누기',
  'career.rebuild.s3': '앞뒤 견주기',
  'career.rebuild.back': '돌려받은 점수 {n}점',
  'career.rebuild.keep': '능력치의 합은 그대로이고, 몸에 따라 조금씩 달라집니다. 돌려받은 점수는 직접 다시 나눌 수 있습니다.',
  'career.rebuild.was': '지금',
  'career.rebuild.now': '바꾼 뒤',
  'career.rebuild.ok': '이 몸으로 정하기',
  'career.rebuild.ask': '이 몸으로 정할까요? 한 번만 바꿀 수 있습니다.',
  'career.rebuild.done': '새 몸으로 다시 시작합니다.',
  'career.rebuild.stay': '나중에 하기',

  // 외형 방의 새 줄 (GROW_SPEC 8.5). 염색은 머리 색 줄의 여덟 색 뒤에 선다
  'career.look.tab.face': '얼굴', 'career.look.tab.wear': '차림', 'career.look.brow': '눈썹', 'career.look.brow.0': '보통', 'career.look.brow.1': '짙은 눈썹', 'career.look.brow.2': '가는 눈썹',
  'career.look.beard': '수염', 'career.look.beard.0': '없음', 'career.look.beard.1': '덥수룩한 수염', 'career.look.beard.2': '콧수염', 'career.look.beard.3': '까칠한 수염',
  'career.look.beard.4': '짧게 다듬은 수염', 'career.look.beard.5': '턱수염', 'career.look.beard.6': '콧수염과 턱수염', 'career.look.beard.7': '얇게 이은 수염', 'career.look.beard.8': '길고 꽉 찬 수염',
  'career.look.tint.1': '파랑 염색', 'career.look.tint.2': '분홍 염색', 'career.look.tint.3': '초록 염색',
  'career.look.acc': '꾸밈', 'career.look.acc.0': '없음', 'career.look.acc.1': '머리띠', 'career.look.acc.2': '손목 밴드', 'career.look.acc.3': '긴 소매', 'career.look.acc.braid': '땋은 머리와 드레드에는 머리띠를 쓸 수 없습니다.',
  'career.look.sock': '양말', 'career.look.sock.0': '보통', 'career.look.sock.1': '길게', 'career.look.sock.2': '짧게',

  // 업데이트 소식과 새 이름 (GROW_SPEC 8.7): gear.fresh 의 up.110 · up.111 · up.sp2 · up.sp3 이 남아 있는 동안 구단 화면이 한 장씩 보인다 (up.rebuild 는 career.rebuild.hub)
  'career.names.note': '새 시즌입니다. 떠난 동료의 자리에 새 선수가 왔습니다.', 'career.up.title': '새 소식', 'career.up.110': '선수 탭에 훈련장이 생겼습니다. 하고 싶을 때 가세요.',
  'career.up.110.look': '외형에 새 얼굴과 눈썹, 염색, 양말이 늘었습니다. 다음 시즌부터는 선수들의 생김새가 저마다 다릅니다. 그때 새로 오는 동료 가운데 여럿은 그다음 시즌에도 함께 뜁니다.',
  'career.up.110.cut': '새 필살기를 처음 쓸 때는 내 컷인에 특별한 표시가 붙습니다.', 'career.up.110.top': '핫케이크 리그 위에 컵케이크 리그와 케이크 리그가 열렸습니다. 좋은 활약을 하면 초대장이 옵니다.',
  'career.up.111': '이제 열세 가지 능력이 저마다 경기에서 힘을 냅니다. 지금까지 키운 선수는 그대로이고, 앞으로 올리는 포인트부터 더 뚜렷하게 달라집니다.',
  'career.up.111.sp': '필살기도 둘까지 낄 수 있습니다. 둘째 필살기 수업은 레벨 {a}부터 열리고, 레벨은 윗 리그로 갈수록 더 높이 오릅니다.',
  'career.up.111.sp3': '필살기도 셋까지 배울 수 있습니다. 둘째는 레벨 {a}부터, 셋째는 레벨 {b}부터이고, 레벨은 윗 리그로 갈수록 더 높이 오릅니다.',
  'career.up.111.top': '컵케이크 리그 위에 가장 높은 리그인 케이크 리그가 열렸습니다.',
  'career.up.111.drill': '훈련장에 새 훈련 두 가지가 생겼습니다. 크로스에 쾅, 그리고 골키퍼 반사 신경입니다.',      // 11.0 에서 온 사람만: 10.0 에서 온 사람에게는 훈련장이 통째로 새것이다
  'career.up.sp2': '둘째 필살기 수업이 열렸습니다. 수업 둘 가운데 먼저 끝낸 쪽만 배우니, 기술 화면에서 골라 주세요.', 'career.up.sp3': '필살기 수업 둘이 열렸습니다. 기술 화면에서 먼저 들을 수업을 골라 주세요.',

  // ── 시험판 10 까지의 글 가운데 도전 모드를 연 뒤에만 읽는 것 (text_career.js 에서 옮김. 저장 화면은 설정에서도 열리므로 그 글은 거기에 남는다) ──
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
  // 머리 12 … 25 와 얼굴 스물여섯의 이름은 한 줄씩이다: career_parts.js 가 | 로 나눈다 (얼굴의 앞 열은 옛 번호 그대로)
  'career.look.hairs': '짧은 크롭 페이드|투블럭 가르마|옆 가르마|곱슬 페이드|드레드|콘로우|맨번|길게 뒤로 묶은 머리|멀릿|탈색한 윗머리|물결 커튼 머리|앞을 세워 넘긴 머리|짧은 트위스트|민머리',
  'career.look.faces': '순한|듬직한|날렵한|소년 같은|날카로운|시원한|둥근|긴|각진|순박한|또렷한|든든한|선이 굵은|묵직한|부드러운|콧대 높은|환한|강인한|매끈한|푸근한|서글서글한|매서운|싱그러운|눈이 깊은|굳센|말쑥한',
  'career.look.col.0': '검정', 'career.look.col.1': '짙은 갈색', 'career.look.col.2': '갈색', 'career.look.col.3': '밝은 갈색',
  'career.look.col.4': '금발', 'career.look.col.5': '붉은 갈색', 'career.look.col.6': '회색', 'career.look.col.7': '흰색',
  'career.look.boots.0': '검정', 'career.look.boots.1': '하양', 'career.look.boots.2': '빨강', 'career.look.boots.3': '파랑', 'career.look.boots.4': '노랑', 'career.look.boots.5': '초록',
  // 시즌 끝
  'career.end.title': '{n}시즌을 마쳤습니다', 'career.end.champ': '우승!', 'career.end.mvp': '시즌 최우수 선수',
  'career.end.rate': '평균 평점', 'career.end.rep': '평판', 'career.end.up': '승격', 'career.end.down': '강등',
  'career.end.offers': '들어온 제안', 'career.end.none': '이번에는 위에서 온 제안이 없습니다',
  'career.end.need.rep': '평판 {n}부터 위에서 제안이 옵니다. 지금은 {v}입니다', 'career.end.need.pop': '인기도 {n}부터 위에서 제안이 옵니다. 지금은 {v}입니다',
  // 윗리그의 초대장 (SHOP_SPEC 7.1): {league} 그 리그 · {place} 그 무대 · {from} 지금의 리그
  'career.call.body': '{from}에서 보여 준 활약을 보고 {place}의 구단이 자리를 비워 두었습니다. 남은 {n}경기는 어떻게 할까요?',
  'career.call.stay': '남은 경기를 다 뛰기', 'career.call.keep': '초대장은 그대로 남습니다. 시즌이 끝나면 {league}의 제안이 옵니다',
  'career.call.now': '지금 시즌을 마치고 가기', 'career.call.now.body': '남은 경기는 동료들이 대신 뛰고 수당은 그대로 받습니다. 내 선수의 기록은 늘지 않고, 팀 순위는 달라질 수 있습니다',
  'career.call.clubs': '{league}의 구단', 'career.call.ok': '이렇게 하기',
  'career.call.done': '동료들이 남은 {n}경기를 {w}승 {d}무 {l}패로 마쳤습니다. 수당 {c} 코인을 받았습니다',
});
