// src/ui/text.js — 화면에 나오는 모든 한국어 글자 (ARCHITECTURE 2.4 · 12.6절). 담당 ui.
//# allFunctionsCalledOnLoad
// 열쇠는 점으로 나눈 영어 이름. {name} 자리는 t(key, vars) 가 채운다. 없는 열쇠는 열쇠를 그대로 돌려준다(빠진 글자가 눈에 띄게).
// 글꼴의 한글 부분 집합에 없는 기호(가운뎃점 · 화살표 · 별 등)는 쓰지 않는다. 말줄임은 마침표 셋으로 쓴다.

export const TEXT = Object.freeze({
  // ── core 가 쓰는 것 (main.js · match.js) ──
  'system.rotate': '기기를 가로로 돌려 주세요',
  'system.rotate.tap': '화면을 한 번 눌러 보세요. 그대로면 화면 회전 잠금을 풀어 주세요.',
  'system.rotate.lock': '화면이 돌아가지 않으면 화면 회전 잠금을 풀어 주세요.',
  'system.contextLost': '화면을 다시 준비하는 중입니다',
  'system.error': '화면을 되살리지 못했습니다',
  'system.reload': '다시 불러오기',
  'system.quit': '게임을 끝낼까요?',
  'system.quit.yes': '끝내기',
  'system.quit.no': '계속하기',
  'loading.match': '경기장을 준비하는 중',
  'loading.boot': '불러오는 중',

  'error.title': '문제가 생겼습니다',
  'error.body': '다시 불러오면 처음 화면부터 시작합니다.',
  'error.reload': '다시 불러오기',
  'error.lost.title': '불러오지 못했습니다',
  'error.lost.body': '인터넷 연결을 확인하고 다시 불러와 주세요.',

  // ── 첫 화면 ──
  'title.name': '풍운축구',
  'title.sub': '영웅 격투 리그',
  'title.start': '시작하기',
  // 타이틀 등장 연출 (screens/title.js · intro.js): 시작 문 · 깜빡이는 안내 · 네 귀퉁이 · 시연 띠
  'title.gate.kb': '아무 키나 누르면 막이 오릅니다',
  'title.gate.touch': '화면을 누르면 막이 오릅니다',
  'title.gate.pad': '아무 단추나 누르면 막이 오릅니다',
  'title.gate.sound': '소리를 켜려면 화면을 한 번 눌러 주세요',
  'title.go.kb': '아무 키나 눌러 출전!',
  'title.go.touch': '화면을 눌러 출전!',
  'title.go.pad': '아무 단추나 눌러 출전!',
  'title.tag': 'HERO KICK LEAGUE',
  'title.p1': '1P 준비 완료',
  'title.roster': '{n}개국 영웅 {h}명 출전',
  'title.ver': '2026 개막전',
  'title.coin': '무료 출전',
  'title.demo': '시연 중',

  'common.back': '돌아가기',
  'common.start': '경기 시작',
  'common.ok': '확인',
  'common.on': '켬',
  'common.off': '끔',

  // ── 경기 설정 ──
  'opt.half': '경기 시간',
  'opt.diff': '난이도',
  'opt.halfValue': '전후반 각 {m}분',
  'opt.halfSec': '전후반 각 {s}초',
  'opt.ball': '경기 공',
  'opt.desc.ball': '시대마다 느낌이 다른 공입니다. 무게와 휘는 정도가 조금씩 다릅니다.',

  // ── 설정 ──
  'set.title': '설정',
  'set.cutin': '컷인',
  'set.cutin.full': '전체',
  'set.cutin.short': '짧게',
  'set.cutin.off': '끔',
  'set.shake': '화면 흔들림',
  'set.shake.0': '끔',
  'set.shake.0.5': '약하게',
  'set.shake.1': '보통',
  'set.quality': '그래픽',
  'set.quality.auto': '자동',
  'set.quality.low': '낮음',
  'set.quality.mid': '중간',
  'set.quality.high': '높음',
  'set.quality.ultra': '최고',
  'set.music': '음악',
  'set.sfx': '효과음',
  'set.crowd': '관중',
  'set.voice': '목소리',
  'set.autoSwitch': '선수 전환',
  'set.autoSwitch.always': '자동',
  'set.autoSwitch.assist': '반자동',
  'set.autoSwitch.off': '수동',
  'set.stickFrame': '스틱 기준',
  'set.stickFrame.camera': '화면',
  'set.stickFrame.world': '경기장',
  'set.radar': '레이더',
  'set.haptics': '진동',
  'set.introVideo': '인트로 영상',
  'set.reduceFlash': '번쩍임 줄이기',
  'set.replay': '다시 보기',
  'set.replay.off': '끔',
  'set.replay.goal': '골만',
  'set.replay.goalSave': '골과 선방',

  // ── 조작법 ──
  'help.title': '조작법',

  // ── 팀 · 경기장 고르기 ──
  'pick.step': '{n} / {total}',
  'pick.select': '결정',
  'team.titleHome': '내 팀 고르기',
  'team.titleAway': '상대 팀 고르기',
  'team.titleWatchHome': '홈 팀 고르기',
  'team.titleWatchAway': '원정 팀 고르기',
  'team.you': '나',
  'team.cpu': 'CPU',
  'team.home': '홈',
  'team.away': '원정',
  'team.captain': '주장',
  'team.taken': '이미 고른 팀입니다. 다른 팀을 고르세요.',
  'pitch.title': '경기장 고르기',
  'pitch.random': '무작위',
  'pitch.randomDesc': '여덟 경기장 가운데 하나를 무작위로 고릅니다.',

  // ── 경기 중 (HUD) ──
  'hud.period.1': '전반',
  'hud.period.2': '후반',
  'hud.period.3': '골든골',
  'hud.captain': '주장',
  'hud.pause': '일시정지',
  'hud.watch': '관전 중',
  'hud.ult': '궁극기',
  'hud.switch': '전환',
  'hud.mash': '연타!',
  'hud.surge': '기세 x{n}',
  'hud.halftime': '하프타임',

  'hint.pass': '패스',
  'hint.strike': '타격', 'hint.counter': '반격!',
  'hint.barge': '어깨치기',
  'hint.headerPass': '헤딩 패스',
  'hint.gkThrow': '던지기',
  'hint.mash': '연타',
  'hint.shoot': '슛',
  'hint.tackle': '태클',
  'hint.volley': '발리',
  'hint.header': '헤딩',
  'hint.gkPunt': '킥',
  'hint.spin': '스핀',
  'hint.dodge': '회피',
  'hint.tech': '낙법',
  'hint.spShot': '필살 슛',
  'hint.spDribble': '필살 돌파',
  'hint.spDefense': '필살 수비',
  'hint.gkSave': '필살 세이브',
  'hint.gkBare': '막기',
  'hint.none': '',
  'hint.chip': '칩슛',
  'hint.curl': '감아차기',
  'hint.overhead': '오버헤드',
  'hint.spTurn': '밀면 돌파', 'hint.spTurn.k': '{CURL} 돌파', 'hint.gkDive': '몸 던지기', 'hint.gkOut': '나가기',
  'tip.gauge': '금색에서 떼면 퍼펙트 슛',
  'help.tips': '처음 안내 다시 보기',
  'help.tips.done': '다음 경기에서 안내를 다시 보여 줍니다',
  'help.viewScheme': '보기',

  // ── 알림 띠 (12.6절의 표) ──
  'banner.kickoff': '킥오프!',
  'banner.steal': '탈취!',
  'banner.perfectDodge': '절묘한 회피!',
  'banner.combo': '{n}연타!',
  'banner.clash': '격돌!',
  'banner.catch': '막았다!',
  'banner.parry': '쳐냈다!',
  'banner.reflect': '반사!',
  'banner.perfectReflect': '완벽 반사!',
  'banner.deadDrop': '힘이 꺾였다!',
  'banner.goal': '골!!',
  'banner.ownGoal': '자책골...',
  'banner.scorer': '{name} 득점',
  'banner.ownScorer': '{name} 자책',
  'banner.golden.0': '골든골!',
  'banner.golden.1': '기력 폭주!',
  'banner.golden.2': '골키퍼가 지쳤다!',
  'banner.golden.3': '골문이 비었다!',
  'banner.golden.4': '판정으로 결판!',
  'banner.buzzer': '버저비터!',
  'banner.prompt': '{key} 막아라!',
  'banner.prompt.bare': '{key} 맨손으로 막아라!',
  'banner.bare': '맨손으로 막았다!',
  'banner.grade.perfect': '완벽!',
  'banner.grade.good': '좋아!',
  'banner.grade.ok': '보통',
  'banner.grade.early': '조금 빨랐다!',
  'banner.grade.slow': '조금 늦었다!',
  'banner.grade.bare': '딱 맞췄다!',
  'banner.gk.turn': '골문!', 'banner.gk.perfect': '완벽한 선방!', 'banner.gk.early': '조금 빨랐다!', 'banner.gk.late': '조금 늦었다!', 'banner.gk.start': '내 손에서 시작된 골!',
  'banner.hazard.meteor': '운석 주의!',
  'banner.hazard.vent': '분출 주의!',
  'banner.hazard.tide': '밀물이 든다!',
  'banner.hazard.gust': '모래바람!',
  'banner.denied.ki': '기력 부족',
  'banner.denied.zone': '쓸 수 없는 자리',
  'banner.half': '전반 종료',
  'banner.full': '경기 종료',
  'banner.duel': '맞대결!',
  'banner.curl': '감아차기!',
  'banner.knuckle': '무회전!',
  'banner.chip': '칩슛!',
  'banner.perfectShot': '강슛!',
  'banner.beat': '제쳤다!',
  'banner.oneTwo': '원투 패스!',
  // 칭찬 팝업 · 연계 · 기록 (FEEL F-17 — ui/notices.js)

  // ── 붓글씨 의성어 (feel.popupFrom 부터) ──
  'ono.light': '탁!',
  'ono.medium': '퍽!',
  'ono.heavy': '쾅!',
  'ono.counter': '반격!',
  'ono.kick_perfect': '뻥!',
  'ono.post': '깡!',
  'ono.special_hit': '콰앙!',
  'ono.special_release': '파앗!',
  'ono.clash': '쿠구궁!',
  'ono.dribble_hit': '휙!',
  'ono.def_stun': '휘청!',
  'ono.steal_strike': '퍽!',
  'ono.tackle_clean': '촤악!',
  'ono.slide_body': '쿵!',
  'ono.body_block': '퍽!',
  'ono.kick_full': '뻥!',
  'ono.header_shot': '퉁!',
  // 큰 순간의 말 (FEEL F-08 · F-09 · F-13 — gfx/fx/feel.js)
  'ono.gk_catch': '선방!',
  'ono.gk_block': '선방!',
  'ono.gk_parry': '쳐냈다!',
  'ono.near_miss': '아깝다!',
  'ono.shot_through': '뚫었다!',
  'ono.overhead': '오버헤드!',
  'ono.diving': '다이빙 헤딩!',
  'ono.scissor': '가위차기!',
  // 다시 보기 · 점수 꼬리표 (FEEL F-12 — gfx/replay.js)
  'replay.label': '다시 보기',
  'replay.skip': '아무 단추나 눌러 넘기기',
  'replay.skipTouch': '화면을 눌러 넘기기',
  'replay.kmh': '{v} km/h',
  'replay.type.normal': '슛',
  'replay.type.perfect': '퍼펙트 슛',
  'replay.type.header': '헤딩슛',
  'replay.type.diving': '다이빙 헤딩',
  'replay.type.overhead': '오버헤드킥',
  'replay.type.volley': '발리슛',
  'replay.type.scissor': '가위차기',
  'replay.type.curl': '감아차기',
  'replay.type.knuckle': '무회전 슛',
  'replay.type.chip': '칩슛',
  'replay.type.low': '깔아차기',
  'replay.type.special': '필살 슛',
  'replay.type.own': '자책골',
  'notice.equal': '동점!',
  'notice.lead': '역전!',
  'notice.rebound': '리바운드 골!',

  // ── 컷인 (기본판의 이름 띠) ──
  'cutin.ultimate': '궁극기',
  'cutin.kind.shot': '필살 슛',
  'cutin.kind.dribble': '필살 돌파',
  'cutin.kind.defense': '필살 수비',
  'cutin.kind.save': '필살 세이브',
  'cutin.kind.ultimate': '궁극기',

  // ── 일시정지 ──
  'pause.title': '일시정지',
  'pause.resume': '계속',
  'pause.restart': '처음부터',
  'pause.help': '조작법',
  'pause.quit': '메뉴로',
  'pause.forfeit': '기권하고 메뉴로',
  'pause.forfeitAsk': '기권할까요?',
  'pause.forfeitBody': '이 경기는 0 : 3 기권패로 기록되고 대회에서 탈락합니다.',
  'pause.forfeitBodyCareer': '이 경기는 0 : 3 기권패로 기록됩니다. 경험치와 수당은 없습니다.',
  'pause.forfeitYes': '기권하기',
  'pause.forfeitNo': '계속하기',

  // ── 결과 ──
  'result.win': '승리!',
  'result.lose': '패배',
  'result.draw': '무승부',
  'result.end': '경기 종료',
  'result.golden': '골든골 승부',
  'result.judgedWin': '판정승 (유효 슛, 슛, 점유율 순)',
  'result.judgedLose': '판정패 (유효 슛, 슛, 점유율 순)',
  'result.judgedBy': '판정으로 결정 (유효 슛, 슛, 점유율 순)',
  'result.teamWin': '{team} 승리',
  'result.teamJudged': '{team} 판정승',
  'result.mvp': '최우수 선수',
  'result.again': '다시 하기',
  'result.menu': '메뉴로',
  'result.again.lose': '한 판 더!',
  'set.popupSize': '알림 크기',
  'set.popupSize.small': '작게',
  'set.popupSize.normal': '보통',
  'set.popupSize.big': '크게',
  'set.commentary': '해설 자막',
  'stat.shots': '슛',
  'stat.onTarget': '유효 슛',
  'stat.passes': '패스 성공',
  'stat.steals': '공 뺏기',
  'stat.hits': '타격',
  'stat.specials': '필살기',
  'stat.saves': '선방',
  'stat.possession': '점유율',

  // ── 드림팀 (dreamteam.js) ──
  'dream.defaultName': '드림팀 {n}',
  'dream.err.empty': '{slot} 칸이 비었습니다',
  'dream.err.unknown': '알 수 없는 영웅이 있습니다',
  'dream.err.duplicate': '같은 영웅을 두 번 넣을 수 없습니다',
  'dream.err.gkSlot': 'GK 칸에는 골키퍼만 설 수 있습니다',
  'dream.err.twoGk': '골키퍼는 한 명만 넣을 수 있습니다',
  'dream.err.gkField': '골키퍼는 GK 칸에만 설 수 있습니다',
  'dream.err.noCaptain': '주장을 정해 주세요',
  'dream.err.captain': '주장은 편성 안의 영웅이어야 합니다',
  'dream.err.name': '팀 이름은 한글, 영문, 숫자로 10자까지 씁니다',
  'dream.err.colors': '유니폼 색을 골라 주세요',

  // 수련 과제의 이름 · 설명 · 목표는 data/text_practice.js (수련 화면이 들여올 때 더한다)

  // ── 메인 메뉴 ──
  'menu.quick': '빠른 대전',
  'menu.cup': '컵 대회',
  'menu.career': '도전 모드',
  'menu.dream': '드림팀',
  'menu.practice': '수련',
  'menu.watch': '관전',
  'menu.settings': '설정',
  'menu.help': '조작법',
  'menu.toTitle': '타이틀로',
  'menu.desc.cup': '여덟 나라가 겨루는 단판 승부. 8강, 4강, 결승을 이겨 컵을 들어 올리세요. 진행은 저장되어 이어 할 수 있습니다.',
  'menu.desc.watch': '두 팀을 골라 경기를 구경합니다.',
  'menu.rec.wl': '전적 {w}승 {l}패',
  'menu.rec.cups': '우승 {n}회',

  // ── 빠른 대전 ──
  'team.random': '무작위',
  'team.dreamTag': '드림팀',
  'team.cupTitle': '컵에 나갈 팀 고르기',
  'opt.headline': '경기 설정',
  'opt.hazards': '위험 요소',
  'opt.kiSpeed': '기력 속도',
  'opt.kiSpeed.normal': '보통',
  'opt.kiSpeed.fast': '빠름',
  'opt.kiFull': '기력 가득 시작',
  'opt.desc.half': '전반과 후반의 길이입니다. 동점이면 골든골 연장으로 이어집니다.',
  'opt.desc.diff': '상대 CPU의 반응과 판단, 필살기를 쓰는 솜씨가 달라집니다.',
  'opt.desc.hazards': '운석, 분출구, 밀물, 모래바람 같은 경기장의 위험 요소를 켜거나 끕니다.',
  'opt.desc.kiSpeed': '빠름을 고르면 기력이 1.5배 빨리 차서 필살기를 자주 씁니다.',
  'opt.desc.kiFull': '모든 선수가 기력 3칸을 채운 채 시작합니다.',
  'common.next': '다음',
  'common.yes': '예',
  'common.no': '아니요',

  // ── VS ──
  'vs.sameHero': '양 팀에 같은 영웅이 있습니다. 발밑 고리 색으로 팀을 구분하세요.',
  'vs.diff': '난이도 {name}',
  'vs.you': '나',
  'vs.cpu': 'CPU',
  'vs.go': '경기 시작',

  // ── 로딩 ──
  'loading.tip.0': '공을 가진 상대에게 붙어 {HIT}를 누르면 공을 빼앗고, 세 번 이으면 3연타가 됩니다.',
  'loading.tip.1': '맞기 바로 전에 {C}로 피하면 절묘한 회피가 됩니다. 곧바로 {HIT}로 반격할 수 있습니다.',
  'loading.tip.2': '슛을 누르고 있다가 게이지의 금색 칸에서 떼면 퍼펙트 슛이 됩니다.',
  'loading.tip.3': '상대 필살 슛에는 고리가 맞을 때 {S}를 눌러 골키퍼 필살 세이브로 맞섭니다.',
  'loading.tip.4': '주장의 기력이 3칸이면 {ULT}로 궁극기를 씁니다.',
  'loading.tip.5': '경기장마다 공이 구르고 튀는 모습이 다릅니다. 달에서는 공이 높이, 오래 뜹니다.',

  // ── 하프타임 ──
  'half.title': '전반 종료',
  'half.hint': '아무 단추나 누르면 후반을 시작합니다',
  'half.wait': '잠시 뒤 후반이 시작됩니다',

  // ── 컵 대회 ──
  'cup.title': '컵 대회',
  'cup.setupTitle': '대회 설정',
  'cup.start': '대회 시작',
  'cup.play': '경기 시작',
  'cup.sim': '다른 경기 진행',
  'cup.simming': '다른 경기를 진행하는 중',
  'cup.rest': '남은 경기 진행',
  'cup.abandon': '대회 그만두기',
  'cup.toMenu': '저장하고 메뉴로',
  'cup.toMenuTemp': '메뉴로 (이번 실행에만 남음)',
  'cup.goneTitle': '대회가 바뀌었습니다',
  'cup.goneBody': '다른 창에서 이 대회를 그만두었거나 새 대회를 시작했습니다. 메뉴로 돌아갑니다.',
  'cup.confirmTitle': '대회를 그만둘까요?',
  'cup.confirmBody': '지금까지의 대진과 결과가 모두 사라집니다.',
  'cup.confirmYes': '그만두기',
  'cup.confirmNo': '계속하기',
  'cup.pitch': '{name}',
  'cup.diff': '난이도 {name}',
  'cup.tbd': '미정',
  'cup.status.human': '{round}, 상대는 {opp}',
  'cup.status.sim': '이번 라운드의 다른 경기를 진행하세요.',
  'cup.status.lost': '탈락했습니다. 남은 경기를 진행해 우승 팀을 가립니다.',
  'cup.status.won': '우승했습니다!',
  'cup.championTitle': '{team} 우승!',
  'cup.youWin': '축하합니다! 컵을 들어 올렸습니다.',
  'cup.youLose': '이번 대회의 우승 팀입니다. 다음에는 정상에 서 보세요.',
  'cup.golden': '골든골',
  'cup.judged': '판정',
  'cup.forfeit': '기권',

  // ── 드림팀 화면 ──
  'dream.slotLabel': '저장 칸',
  'dream.slot': '{n}번',
  'dream.name': '팀 이름',
  'dream.nameEdit': '이름 직접 입력',
  'dream.namePreset.0': '청룡',
  'dream.namePreset.1': '백호',
  'dream.namePreset.2': '주작',
  'dream.namePreset.3': '현무',
  'dream.namePreset.4': '풍운',
  'dream.namePreset.5': '천하무적',
  'dream.namePreset.6': '번개',
  'dream.namePreset.7': '불사조',
  'dream.kit': '유니폼',
  'dream.kit.0': '황금',
  'dream.kit.1': '초록',
  'dream.kit.2': '진홍',
  'dream.kit.3': '먹색',
  'dream.kit.4': '백색',
  'dream.kit.5': '하늘',
  'dream.kit.6': '보라',
  'dream.kit.7': '주황',
  'dream.captain': '주장',
  'dream.save': '저장',
  'dream.saved': '{n}번 칸에 저장했습니다',
  'dream.savedTemp': '저장소를 쓸 수 없어 이번 실행에만 남습니다',
  'dream.play': '이 팀으로 경기',
  'dream.delete': '지우기',
  'dream.deleted': '{n}번 칸을 비웠습니다',
  'dream.deleteAsk': '{n}번 칸의 드림팀을 지울까요?',
  'dream.deleteBody': '지운 편성은 되살릴 수 없습니다.',
  'dream.empty': '비어 있음',
  'dream.ready': '편성 완료',
  'dream.leaveAsk': '저장하지 않고 나갈까요?',
  'dream.leaveBody': '바꾼 편성은 저장하지 않으면 사라집니다.',
  'dream.leaveYes': '나가기',
  'dream.leaveNo': '계속 고치기',
  'dream.change': '바꾸기',
  'hero.stat.speed': '속도',
  'hero.stat.power': '힘',
  'hero.stat.shot': '슛',
  'hero.stat.pass': '패스',
  'hero.stat.defense': '수비',
  'hero.stat.tech': '기술',

  // ── 수련 화면 ──
  'practice.title': '수련',
  'practice.free': '자유 연습',
  'practice.freeDesc': '시계 없이 마음껏 연습합니다. 허수아비의 움직임을 고르세요. 공을 빼앗기면 곧 되돌려 받습니다.',
  'practice.team': '수련 팀',
  'practice.dummy': '허수아비',
  'practice.dummy.still': '정지',
  'practice.dummy.defend': '수비',
  'practice.dummy.attack': '공격',
  'practice.infiniteKi': '기력 무한',
  'practice.start': '시작',
  'practice.demo': '시범 보기',
  'practice.best': '최고 기록 {s}초, 통과 {n}회',
  'practice.bestNoTime': '통과 {n}회',
  'practice.noRecord': '아직 통과하지 못했습니다',
  'practice.moves': '{name}의 필살기',
  'practice.doneTag': '통과',
  'practice.passed': '과제 통과!',
  'practice.failed': '시간 초과',
  'practice.demoDone': '시범 끝',
  'practice.newBest': '새 최고 기록!',
  'practice.retry': '다시 하기',
  'practice.tryIt': '직접 해 보기',
  'practice.demoAgain': '시범 다시 보기',
  'practice.demoNone': '자유 연습에는 시범이 없습니다. 시작을 눌러 바로 연습하세요.',
  'practice.next': '다음 과제',
  'practice.list': '과제 목록',
  'practice.hudDemo': '시범',
  'practice.count': '{n} / {need}',
  'practice.countM': '{n} / {need} m',
  'practice.skip': '이 팀에는 없는 기술이라 건너뜁니다',
  'practice.doneCount': '{done} / {total} 통과',

  // ── 설정 · 일시정지 더하기 ──
  'set.view': '시점',
  'set.view.diagonal': '대각',
  'set.view.broadcast': '중계',
  'set.view.close': '근접',
  'view.toast': '시점: {name}',
  'set.scheme': '조작 방식',
  'set.scheme.football': '축구게임식',
  'set.scheme.classic': 'WASD 이동식', 'set.scheme.classic.hand': '격투게임식',      // 손가락 · 패드에는 WASD 가 없다
  'touch.run': '달리기',
  'touch.holdLob': '길게 로빙',
  'touch.holdCross': '길게 크로스',
  'touch.swipeThrough': '스루',
  'set.camera': '카메라 거리',
  'set.camera.near': '가까이',
  'set.camera.normal': '기본',
  'set.camera.far': '멀리',
  'set.shake.1.5': '강하게',
  'set.touchSize': '화면 단추 크기',
  'set.touchOpacity': '화면 단추 진하기',
  'set.controls': '조작법 보기',
  'pause.view': '시점',

  // ── 결과 더하기 ──
  'result.toBracket': '대진표로',
  'result.round': '컵 대회 {round}',

  'role.GK': 'GK',
  'role.DF': 'DF',
  'role.MF': 'MF',
  'role.FW': 'FW',
});

/**
 * 장치별 단추 이름 (core/input.js 의 defaultBindings 첫 키 · 게임패드 배치 · 터치 패드의 글자). 안내 글의 {A} {B} {C} {S} {ULT} {SW}
 * {PAUSE} {RUN} 자리에 들어간다 — 키보드 사람에게는 J · U, 게임패드에는 A · Y, 터치에는 화면의 단추 이름. 뒤의 조사는 셋 모두에 맞게 썼다.
 */
const KEYS_CLASSIC = Object.freeze({
  kb: Object.freeze({ A: 'J', B: 'K', C: 'L', S: 'U', ULT: 'O', SW: 'E', PAUSE: 'Esc', RUN: 'Shift를 누르고', LOB: 'H', THR: 'I', MOVE: 'WASD', VIEW: 'V' }),
  pad: Object.freeze({ A: 'A', B: 'X', C: 'B', S: 'Y', ULT: 'RB', SW: 'LB', PAUSE: 'Start', RUN: 'RT를 누르고', LOB: '', THR: '', MOVE: '왼쪽 스틱', VIEW: 'Back' }),
});
// 축구게임식 (FOOTBALL2 부록 B.5 — core/input.js defaultBindings('football'))
const KEYS_FOOTBALL = Object.freeze({
  kb: Object.freeze({ A: 'S', B: 'D', C: 'C', S: 'Space', ULT: 'R', SW: 'Q', PAUSE: 'Esc', RUN: 'E를 누르고', LOB: 'A', THR: 'W', MOVE: '방향키', VIEW: 'V' }),
  pad: Object.freeze({ A: 'A', B: 'B', C: 'LT', S: 'RB', ULT: 'LB+RB', SW: 'LB', PAUSE: 'Start', RUN: 'RT를 누르고', LOB: 'X', THR: 'Y', MOVE: '왼쪽 스틱', VIEW: 'Back' }),
});
let keyScheme = 'classic';     // keyDevice(ctx) 가 ctx.input.scheme 으로 맞춘다

/** kb · pad 이름은 지금 조작 방식의 것 (keyDevice(ctx) 가 맞춘다) */
export const KEY_NAMES = Object.freeze({
  get kb() { return (keyScheme === 'football' ? KEYS_FOOTBALL : KEYS_CLASSIC).kb; },
  get pad() { return (keyScheme === 'football' ? KEYS_FOOTBALL : KEYS_CLASSIC).pad; },
  touch: Object.freeze({ A: '패스 단추', B: '슛 단추', C: '회피 단추', S: '필살기 단추', ULT: '궁극기 단추', HIT: '타격 단추', SLIDE: '슬라이딩 단추', SW: '전환 단추', PAUSE: '오른쪽 위 단추', RUN: '스틱을 끝까지 밀고', LOB: '패스 단추 길게', THR: '패스 단추 위로 밀기', MOVE: '왼쪽 스틱', VIEW: '' }),   // 화면 단추에는 글자(A · B)가 없고 하는 일의 이름만 있다 (ui/touch.js)
});

/** 그 조작 방식 · 장치의 이름표 */
export function keyNamesOf(scheme, device) {
  if (device === 'touch') return KEY_NAMES.touch;
  const set = scheme === 'football' ? KEYS_FOOTBALL : KEYS_CLASSIC;
  return device === 'pad' ? set.pad : set.kb;
}

/** 사람이 지금 쓰는 장치 → 'kb' | 'pad' | 'touch' (ctx.input.lastDevice, 모르면 키보드). 조작 방식(ctx.input.scheme)도 KEY_NAMES 에 맞춘다 */
export function keyDevice(ctx) {
  const inp = ctx && ctx.input;
  keyScheme = inp && inp.scheme === 'football' ? 'football' : 'classic';
  const d = inp && inp.lastDevice;
  return d === 'touch' || d === 'pad' ? d : 'kb';
}

/** t 와 같되 {A} {S} … 를 그 장치의 단추 이름으로 채운다. {HIT} = 공 없을 때의 타격 단추 (축구게임식 B 자리 · WASD 이동식 A 자리) */
export function tk(key, device, vars) {
  const n = KEY_NAMES[device] || KEY_NAMES.kb;
  return t(key, { HIT: keyScheme === 'football' ? n.B : n.A, ...n, ...vars }).replace(/(^|[^A-Za-z])L를/g, '$1L을');      // 옛 방식의 L(엘)만 받침이 있다
}

/** 데이터 글자(이름 · 설명)를 화면 글꼴이 가진 글자로: 가운뎃점 · 줄표 · 말줄임 · 낫표를 ASCII 로 바꾼다 */
export function clean(s) {
  return String(s ?? '')
    .replace(/\u2026/g, '...').replace(/\s*\u00B7\s*/g, ', ').replace(/[\u2013\u2014]/g, '-')
    .replace(/[\u300C\u300D\u300E\u300F\u201C\u201D]/g, '"').replace(/[\u2018\u2019]/g, "'")
    .replace(/[\u2190-\u21FF\u2605\u2606\u203B]/g, '');
}

/** 타이틀 뒤에 받는 글자 표 (src/data/text_hud.js · text_help.js · src/ui/text_*.js · src/data/career/text_*.js). 이미 있는 열쇠는 그대로 둔다 */
const EXTRA = Object.create(null);
export function addText(table) {
  for (const k of Object.keys(table)) if (!(k in EXTRA)) EXTRA[k] = table[k];
}

/** 설치하는 앱에서만 다른 말 (tools/android/host.js). 웹에는 없다 */
const HOST = (globalThis.HK_HOST && globalThis.HK_HOST.text) || {};

/** → 글자. vars 의 {이름} 을 채운다. 없는 열쇠는 열쇠 그대로 */
export function t(key, vars) {
  const s = HOST[key] ?? (Object.prototype.hasOwnProperty.call(TEXT, key) ? TEXT[key] : (EXTRA[key] ?? key));
  if (!vars) return s;
  return s.replace(/\{(\w+)\}/g, (all, name) => (vars[name] !== undefined && vars[name] !== null ? String(vars[name]) : all));
}
