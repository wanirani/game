// src/ui/text_modes.js — 컵 · 드림팀 · 수련 · 설정 · 조작법에서 새로 쓰는 글. 담당 ui. 화면 모듈이 맨 위에서 import '../text_modes.js' 하면 들어간다 (docs/UI_KIT.md 7장).
//# allFunctionsCalledOnLoad
// 이미 있는 열쇠의 글을 바꾸려면 그 열쇠가 있는 표를 고친다 (같은 열쇠를 두 곳에 두지 않는다).

import { addText } from './text.js';

const NEW = {
  // ── 조작법 ──
  'help.dev.touch': '터치',
  'help.dev.kb': '키보드',
  'help.dev.pad': '패드',
  // ── 컵 대회 ──
  'cup.halfMin': '{m}분',
  'cup.halfSec': '{s}초',
  'cup.hazards': '위험 요소',
  'cup.champ': '우승!',
  'cup.mvpLabel': '결승 최우수 선수',
  'cup.cupsLabel': '{team} 통산 우승',
  'cup.cupsN': '{n}회',
  // ── 수련 ──
  'practice.sec': '{s}초',
  'practice.meter': '{n} m',
  'practice.timeLimit': '제한 시간',
  'practice.timeTaken': '걸린 시간',
  'practice.skipShort': '건너뜀',
  'practice.kind.shot': '슛',
  'practice.kind.dribble': '돌파',
  'practice.kind.defense': '수비',
  'practice.kind.save': '세이브',
  'practice.kind.ultimate': '궁극기',
  // ── 드림팀 ──
  'dream.slotEmpty': '빈 칸',
  'dream.captainUlt': '주장 궁극기',
  'dream.captainHelp': '자기 나라의 주장인 영웅만 궁극기를 씁니다.',
  'dream.perkShort': '없음, 시작 기력 보너스',
  'dream.put': '넣기',
  'dream.swap': '교체',
  'dream.nameUse': '이 이름으로',
  'dream.unsaved': '아직 저장하지 않았습니다',
  // ── 설정 ──
  'set.crowdVoice': '응원 목소리',
  'set.desc.crowdVoice': '관중석에서 외치는 말과 구호를 들려줍니다. 끄면 함성과 박수, 북소리만 남습니다',
  'set.voiceSubtitle': '영웅 대사 자막',
  'set.desc.voiceSubtitle': '영웅이 외치는 말을 화면 아래에 글로 보여 줍니다',
  'set.fullscreen': '전체 화면',
  'set.desc.fullscreen': '위아래의 띠를 감추고 게임을 화면 가득 채웁니다',
  'set.about': '게임 정보',
  'set.desc.about': '이름, 그림과 소리, 저장, 사용 허락을 알려 드립니다',
  // ── [P] 끊김 기록 (ui/screens/perf.js) ──
  'set.perf': '끊김 기록',
  'set.desc.perf': '최근 여섯 경기가 얼마나 매끄러웠는지 보고 글로 복사합니다',
  'perf.title': '끊김 기록',
  'perf.none': '아직 기록이 없습니다. 경기를 한 번 끝까지 하면 여기에 나옵니다.',
  'perf.wait': '기록을 읽는 중입니다.',
  'perf.what': '게임이 끊겼다면 아래 단추로 기록을 복사해서 보내 주세요. 기기 종류와 화면 크기가 함께 복사됩니다. 이름과 점수는 들어 있지 않고, 게임이 스스로 보내는 일도 없습니다.',
  'perf.mode.quick': '영웅 경기', 'perf.mode.cup': '컵 경기', 'perf.mode.practice': '수련', 'perf.mode.career': '도전 모드 경기', 'perf.mode.demo': '구경한 경기',
  'perf.time': '{m}분 {s}초',
  'perf.good': '매끄러웠습니다.', 'perf.some': '가끔 멈칫했습니다.', 'perf.bad': '자주 멈칫했습니다.',
  'perf.fps': '화면이 1초에 평균 {n}번 바뀌었습니다.',
  'perf.late': '늦게 나온 장면은 {n}번이고, 가장 오래 멈춘 시간은 {s}초입니다.',
  'perf.late.none': '늦게 나온 장면이 없습니다.',
  'perf.safe.on': '예전 방식으로 그리기: 켜짐', 'perf.safe.off': '예전 방식으로 그리기: 꺼짐', 'perf.safe.what': '경기 화면이 깨져 보이면 예전 방식으로 그리기를 켜 주세요. 화질은 같습니다.',
  'perf.copy': '기록 복사하기', 'perf.copied': '복사했습니다', 'perf.hand': '복사가 막혀 있습니다. 글을 길게 눌러 복사해 주세요.',
  // ── 게임 정보 ──
  'about.title': '게임 정보',
  'about.ver': '버전 8, 2026년 12월',
  'about.names': '이름과 인물',
  'about.names.1': '구단, 선수, 대회 이름은 모두 지어낸 것입니다. 실제와 관계가 없습니다.',
  'about.names.2': '영웅은 역사 속 인물에서 따왔지만, 모습과 기술과 대사는 게임에 맞게 지어냈습니다.',
  'about.made': '그림과 소리',
  'about.made.1': '그림, 3D 모델, 음악, 목소리는 생성형 인공지능으로 만들었습니다.',
  'about.save': '저장',
  'about.save.1': '기록과 선수 이름은 이 기기나 내 계정에만 저장됩니다.',
  'about.save.2': '메인 메뉴의 설정에서 저장하기와 불러오기를 할 수 있습니다.',
  'about.save.3': '선수 이름에 진짜 이름을 쓰지 않아도 됩니다.',
  'about.flash': '번쩍임',
  'about.flash.1': '빛이 번쩍이면 어지러운 분은 설정에서 번쩍임 줄이기를 켜 주세요.',
  'about.free': '빌려 쓴 것',
  'about.free.1': 'three.js: MIT 사용 허락',
  'about.free.2': 'Wanted Sans 글꼴: SIL OFL 1.1',
  'about.free.3': 'East Sea Dokdo 글꼴: SIL OFL 1.1',
  'help.r.spin.touch': '{SPIN}',
  'help.d.lob.touch': '골문 옆에서는 크로스. 공이 오면 {B}을 눌러 헤딩',
  'help.r.clash.touch': '{MASH} 빠르게 누르기',
  'help.d.clash.touch': '쏜 쪽은 패스 자리, 막는 쪽은 필살기 자리에 뜹니다',
};

addText(NEW);
