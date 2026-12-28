// src/data/career/text_top.js — 컵케이크와 케이크 리그의 화면 글 (docs/TOP_SPEC.md 14.1). 담당 마(신문, 서명, 글).
//# allFunctionsCalledOnLoad
// 구장의 이름과 관중 수(career.stage.*)는 골이야컵에서도 쓴다. 타이틀은 이 파일을 받지 않는다 (ui/career.js 의 open 이 addText 로 넣는다).

export const TEXT_TOP = {
  // 구장과 하늘
  'career.pre.at': '{venue}, {sky}', 'career.sky.day': '낮 경기', 'career.sky.dusk': '노을 경기', 'career.sky.lit': '저녁 경기',
  'career.air.petals': '꽃잎이 날립니다', 'career.air.leaves': '낙엽이 날립니다', 'career.air.snow': '첫눈이 내립니다', 'career.air.drizzle': '보슬비가 내립니다',
  'career.stage.crowd': '관중 {n}명', 'career.stage.neutral': '골이야 주경기장',
  // 별 (케이크 리그)과 간판 선수 (컵케이크 리그)
  'career.star.tag': '별', 'career.star.foe': '{club}의 별 {name} 선수입니다.', 'career.star.face': '{club}의 간판 {name} 선수입니다.', 'career.star.sp': '필살기는 {sp}입니다.',
  'career.star.none': '{club}에는 별이 없습니다. 다섯 명의 실력이 고릅니다.',
  'career.star.tip.fast.0': '공을 받기 전에 붙으세요.', 'career.star.tip.fast.1': '뒷공간을 먼저 막으세요.',
  'career.star.tip.finish.0': '골문 앞에서 등을 돌리게 하세요.', 'career.star.tip.finish.1': '차는 쪽에 먼저 서세요.',
  'career.star.tip.pass.0': '공을 잡으면 바로 붙으세요.', 'career.star.tip.pass.1': '패스가 가는 길목에 서세요.',
  'career.star.tip.wall.0': '정면으로 가지 말고 옆으로 돌리세요.', 'career.star.tip.wall.1': '멀리서 차 보세요.',
  'career.star.tip.keep.0': '낮게, 구석으로 차세요.', 'career.star.tip.keep.1': '한 번 접고 차세요.',
  'career.star.mate': '우리 팀의 별 {name} 선수와 함께 뜁니다.', 'career.star.me': '우리 팀의 별은 {name} 선수입니다.',
  'career.star.won': '별 잡은 날! {name} 선수를 막아 냈습니다.',
  // 제안 카드와 서명
  'career.offer.ground': '{ground}', 'career.offer.fans': '서포터스 {fans}', 'career.offer.star': '별 {name} 선수가 있는 구단', 'career.offer.nostar': '우리의 별이 되어 주십시오',
  'career.sign.hello.big': '{name} 선수, {club}에 오신 것을 환영합니다!', 'career.sign.again.big': '{name} 선수, 다시 함께합니다!',
  'career.press.wall': '별마루 전자, 마루 항공, 별무리 은행, 다온 자동차, 솔찬 음료, 아라 해운',      // 회견장 벽의 상표 여섯. 실제 상표가 아니다
  'career.press.join': '입단 기자 회견', 'career.press.up': '승격 기자 회견', 'career.press.renew': '재계약 기자 회견',
  'career.press.ask.join': '{league}에서 가장 먼저 하고 싶은 일은 무엇입니까?', 'career.press.ask.again': '새 시즌에는 무엇을 보여 주겠습니까?',
  'career.press.say.0.FW': '첫 골을 홈 팬들 앞에서 넣고 싶습니다.', 'career.press.say.0.MF': '첫 도움을 홈 팬들 앞에서 만들고 싶습니다.',
  'career.press.say.0.DF': '첫 경기를 실점 없이 마치고 싶습니다.', 'career.press.say.0.GK': '첫 슛부터 꼭 막아 내고 싶습니다.',
  'career.press.say.1': '이 리그의 별들과 겨루어 보고 싶습니다.', 'career.press.say.2': '팬들에게 먼저 인사하고 싶습니다.',
  'career.press.sub.0.FW': '"첫 골은 홈 팬들 앞에서"', 'career.press.sub.0.MF': '"첫 도움은 홈 팬들 앞에서"', 'career.press.sub.0.DF': '"첫 경기는 실점 없이"', 'career.press.sub.0.GK': '"첫 슛부터 막겠다"',
  'career.press.sub.1': '"별들과 겨루어 보고 싶다"', 'career.press.sub.2': '"팬들에게 먼저 인사하겠다"', 'career.press.next': '대답하기', 'career.press.who': '기자',
  // 신문 1면
  'career.news.solo': '단독', 'career.news.front': '1면', 'career.news.by3': '글과 사진, 특별 취재반', 'career.news.box': '숫자로 보는 {name}', 'career.news.f.last': '지난 시즌', 'career.wish.prize.gold': '지키면 {n} 코인과 인기도, 기록실의 금색 별 하나', 'career.wish.V12.who': '{a}, {b}, {c|을} 모두 이기기', 'career.book.wish': '지킨 도전 약속', 'career.news.f.now': '이번 시즌', 'career.news.f.league': '리그', 'career.news.f.cup': '골이야컵', 'career.news.come3': '첫 홈경기는 {ground}에서 열립니다',
  // 구단 화면
  'career.hub.home': '{ground}', 'career.hub.fans': '서포터스 {fans}', 'career.hub.next.home': '{n}라운드 홈경기, {sky}', 'career.hub.next.away': '{n}라운드 원정, {ground}',
  'career.hub.league.4': '구단마다 버릇이 다른 리그입니다. 상대의 색깔을 먼저 보세요.', 'career.hub.league.5': '이름난 별들이 모인 리그입니다. 상대의 별을 먼저 보세요.',
};
