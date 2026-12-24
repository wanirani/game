// src/ui/text_modes.js — 컵 · 드림팀 · 수련 · 설정 · 조작법에서 새로 쓰는 글. 담당 ui. 화면 모듈이 맨 위에서 import '../text_modes.js' 하면 들어간다 (docs/UI_KIT.md 7장).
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
  'set.desc.crowdVoice': '관중석에서 외치는 말과 응원가를 들려줍니다. 끄면 함성과 박수, 북소리만 남습니다',
  'set.voiceSubtitle': '영웅 대사 자막',
  'set.desc.voiceSubtitle': '영웅이 외치는 말을 화면 아래에 글로 보여 줍니다',
  'help.r.spin.touch': '{SPIN}',
  'help.d.lob.touch': '골문 옆에서는 크로스. 공이 오면 {B}을 눌러 헤딩',
  'help.r.clash.touch': '{MASH} 빠르게 누르기',
  'help.d.clash.touch': '쏜 쪽은 패스 자리, 막는 쪽은 필살기 자리에 뜹니다',
};

addText(NEW);
