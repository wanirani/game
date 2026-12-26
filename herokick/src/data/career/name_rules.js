// src/data/career/name_rules.js — 이름 검사의 금칙어 (CAREER_SPEC 3.2 의 2번). 담당 career.
//# allFunctionsCalledOnLoad
// 부분 일치로 거른다. 멀쩡한 이름의 일부가 되는 낱말(노예림 · 장애리 · 홍어진 처럼)은 일부러 넣지 않았다.
export const BAD_KO = ('시발 씨발 씨팔 시팔 쓰발 씨바 병신 븅신 등신 지랄 좆 존나 졸라 씹 새끼 쌔끼 색기 개놈 개년 개새 썅 쌍놈 쌍년 '
  + '니미 니애미 느금 엠창 창녀 걸레 화냥 갈보 보지 자지 불알 섹스 섹시 야동 포르노 강간 변태 엿먹 꺼져 닥쳐 죽어 뒈져 '
  + '똥꼬 쪽발 짱깨 짱개 깜둥 흑형 급식충 한남충 맘충 틀딱 김치녀 일베 메갈 자살 살인마 테러범').split(' ');
export const BAD_EN = ('fuck shit bitch cunt dick cock pussy nigg fag whore slut rape porn penis vagina bastard asshole sex nazi hitler jap chink suicide').split(' ');
