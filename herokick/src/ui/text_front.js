// src/ui/text_front.js — 팀 고르기 · 경기장 · 경기 설정 · VS · 로딩 · 일시정지 · 하프타임 · 결과에서 새로 쓰는 글. 담당 ui. 화면 모듈이 맨 위에서 import '../text_front.js' 하면 들어간다 (docs/UI_KIT.md 7장).
//# allFunctionsCalledOnLoad
// 이미 있는 열쇠의 글을 바꾸려면 그 열쇠가 있는 표를 고친다 (같은 열쇠를 두 곳에 두지 않는다).

import { addText } from './text.js';

const NEW = {
  // 팀 고르기
  'team.next.away': '상대 팀',
  'team.next.awayWatch': '원정 팀',
  'team.next.later': '다음에 고릅니다',
  'team.next.cup': '대진표에서 정해집니다',
  'team.random.sub': '여덟 나라 가운데 하나',
  'team.beat': '{n} / 7',                       // 그 나라로 이긴 나라의 수 (POLISH_SPEC 7.4)
  // 경기장 고르기
  'pitch.s.grass': '잔디',
  'pitch.s.dirt': '흙',
  'pitch.s.beach': '바닷가',
  'pitch.s.moon': '달',
  'pitch.s.ice': '얼음',
  'pitch.s.volcano': '화산',
  'pitch.s.palace': '돌마당',
  'pitch.s.desert': '사막',
  'pitch.f.roll': '공 구르기',
  'pitch.f.roll.0': '길게',
  'pitch.f.roll.1': '보통',
  'pitch.f.roll.2': '짧게',
  'pitch.f.bounce': '공 튀기',
  'pitch.f.bounce.0': '낮게',
  'pitch.f.bounce.1': '보통',
  'pitch.f.bounce.2': '높게',
  'pitch.f.grip': '발밑',
  'pitch.f.grip.0': '미끄러움',
  'pitch.f.grip.1': '조금 무름',
  'pitch.f.grip.2': '단단함',
  'pitch.f.hazard': '위험 요소',
  'pitch.f.none': '없음',
  'pitch.h.tide': '밀물',
  'pitch.h.meteor': '운석',
  'pitch.h.vent': '불기둥',
  'pitch.h.gust': '모래바람',
  'pitch.h.bumper': '석등',
  'pitch.h.bumpy': '울퉁불퉁한 땅',
  'pitch.h.softSand': '푹신한 모래',
  'pitch.h.lowGravity': '낮은 중력',
  'pitch.h.slide': '미끄러운 바닥',
  // 경기 설정
  'opt.half.m': '{m}분',
  'opt.half.s': '{s}초',
  // VS
  'vs.captain': '{name}, {title}',
  'vs.info': '{half}, {diff}',
  'vs.chip.team': '내 팀',
  'vs.chip.foe': '상대',
  'vs.chip.pitch': '경기장',
  'vs.chip.opts': '설정',
  // 하프타임
  'half.hint.touch': '화면을 누르면 후반을 시작합니다',
  // 결과
  'result.goals': '{n}골',
  'result.assists': '도움 {n}개',
  'result.saves': '선방 {n}개',
  'result.steals': '공 뺏기 {n}개',
  'result.hits': '타격 {n}개',
  'result.next': '다음 상대',
  'result.easier': '한 칸 쉽게 다시',
  'result.harder': '한 칸 어렵게',
};

addText(NEW);
