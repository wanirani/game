// src/data/career/people.js — 시험판 11 의 사람 표: 다른 나라의 이름 묶음 · 외형의 무게 · 머무는 시즌 (docs/GROW_SPEC.md 6장). 담당 마.
//# allFunctionsCalledOnLoad
// WHY qfjy

const deepFreeze = (o) => { for (const v of Object.values(o)) if (v && typeof v === 'object') deepFreeze(v); return Object.freeze(o); };
/** 백 가운데 몇: 피부 톤 1 ~ 5 | 머리 모양 0 ~ 11 | 머리 … (WHY wcqj) */
const look = (text) => { const [skin, hair, hairCol, beard] = text.split('|').map((x) => x.trim().split(' ').map(Number)); return { skin, hair, hairCol, beard }; };
const FAR = '56 19 9 16'; // 세 묶음의 수염은 같다: 나라로 얼굴을 짐작하게 하지 않는다

export const PEOPLE = deepFreeze({
  v: 1, // 1 = 한국 이름 · 새 얼굴 · 남는 동료, 2 = 다른 나라의 이름까지 (문 G15 를 넘은 뒤 합치는 사람이 올린다)
  stay: [4, 3, 3, 2, 3], // 칸(GK · DF · MF · FW · FW)마다 머무는 시즌 (6.4)
  max: 7, // 성과 이름을 더한 글자 수의 위끝 (6.5 의 2)
  names: { // 묶음 id → { order: 'family' | 'given', family, given }      'ROMAJI:한글' 을 빈칸으로 잇는다 (6.5)
    ja: { order: 'family',
      family: 'AOKI:아오키 ISHIDA:이시다 IWASE:이와세 UCHIYAMA:우치야마 EGAWA:에가와 OGAWA:오가와 OKUMURA:오쿠무라 KATAYAMA:가타야마 KAWANO:가와노 KITAGAWA:기타가와 KUROKI:구로키 KOJIMA:고지마 SASAHARA:사사하라 SAKUMA:사쿠마 SHIBATA:시바타 SHIMOMURA:시모무라 SUGIMOTO:스기모토 SEKINE:세키네 TAKEUCHI:다케우치 TANABE:다나베 TSUCHIYA:쓰치야 TERADA:데라다 TOYAMA:도야마 NAKAGAWA:나카가와 NISHINO:니시노 NOGUCHI:노구치 HARADA:하라다 HIGUCHI:히구치 HIRANO:히라노 FUJISAKI:후지사키 HOSOKAWA:호소카와 MAEKAWA:마에카와 MIYABE:미야베 MURASE:무라세 MOCHIDA:모치다 YOKOTA:요코타 YASUI:야스이 WAKABA:와카바 KUBOTA:구보타',
      given: 'HARUTO:하루토 SOTA:소타 RIKU:리쿠 REN:렌 HAYATO:하야토 DAICHI:다이치 SHOTA:쇼타 KENTA:겐타 RYOTA:료타 KOHEI:고헤이 SHUHEI:슈헤이 NAOKI:나오키 HIROKI:히로키 YUMA:유마 ITSUKI:이쓰키 KAITO:가이토 KEIGO:게이고 MASATO:마사토 TOMOYA:도모야 TAKUYA:다쿠야 KEITA:게이타 SEIYA:세이야 MINATO:미나토 YUSEI:유세이 HARUKI:하루키 SHOMA:쇼마 AKIRA:아키라 ISAMU:이사무 YOSUKE:요스케 MAKOTO:마코토 RYUNOSKE:류노스케 SATORU:사토루 TETSUYA:데쓰야 NAOTO:나오토 EITA:에이타 KOSUKE:고스케 TSUBASA:쓰바사 MANABU:마나부 RYUJI:류지 FUTA:후타' },
    en: { order: 'given',
      family: 'ASHBY:애슈비 BARRETT:배럿 BIRCH:버치 BLYTHE:블라이드 CALDER:콜더 CARVER:카버 CROSBY:크로스비 DALTON:돌턴 DUNMORE:던모어 ELLERY:엘러리 FAIRLEY:페얼리 FENWICK:펜윅 HALE:헤일 HARLOW:할로 HAYES:헤이스 HOLT:홀트 KEMP:켐프 LOWELL:로웰 MILTON:밀턴 MERCER:머서 NOLAN:놀런 NORWOOD:노우드 OSBORNE:오즈번 PAYTON:페이턴 PRYCE:프라이스 REDFERN:레드펀 RADLEY:래들리 ROWLEY:롤리 SADLER:새들러 STROUD:스트라우드 TANNER:태너 THORPE:소프 TILNEY:틸니 WADE:웨이드 WEBB:웨브 WHITLOCK:휘틀록 WINSLOW:윈슬로 WYNN:윈 YORK:요크 LANGLEY:랭글리',
      given: 'AIDAN:에이든 ALFIE:앨피 ARCHIE:아치 BEN:벤 BLAKE:블레이크 CALEB:케일럽 CALLUM:캘럼 CONNOR:코너 DALE:데일 DYLAN:딜런 ELLIOT:엘리엇 EVAN:에번 FELIX:필릭스 FINN:핀 GLEN:글렌 HENRY:헨리 IAN:이언 ISAAC:아이작 JAKE:제이크 JASPER:재스퍼 JOEL:조엘 KEITH:키스 LEWIS:루이스 LIAM:리엄 LOGAN:로건 MILES:마일스 NATHAN:네이선 NEIL:닐 NOAH:노아 OLIVER:올리버 OSCAR:오스카 REECE:리스 ROSS:로스 ROWAN:로언 SCOTT:스콧 SETH:세스 SPENCER:스펜서 TOBY:토비 ZACH:잭 GRANT:그랜트' },
    pt: { order: 'given',
      family: 'ALENCAR:알렝카르 BARROS:바호스 BASTOS:바스투스 BORGES:보르지스 BUENO:부에누 BRITO:브리투 CABRAL:카브랄 CAMARGO:카마르구 CAMPOS:캄푸스 CARDOSO:카르도주 CHAVES:샤베스 CALDAS:카우다스 CORREIA:코헤이아 DANTAS:단타스 DUARTE:두아르치 ESTEVES:에스테베스 FONTES:폰치스 FREIRE:프레이리 FURTADO:푸르타두 GUEDES:게지스 LACERDA:라세르다 LEITE:레이치 MACEDO:마세두 MACHADO:마샤두 MENEZES:메네지스 MORAES:모라이스 MOURA:모라 NOGUEIRA:노게이라 PACHECO:파셰쿠 PAIVA:파이바 PEIXOTO:페이쇼투 PRADO:프라두 QUADROS:쿠아드루스 REZENDE:헤젠지 SAMPAIO:삼파이우 VARGAS:바르가스 VILELA:빌렐라',
      given: 'ALAN:알란 ABEL:아벨 BRENO:브레누 BRUNO:브루누 CAIO:카이우 CASSIO:카시우 DAVI:다비 DIEGO:지에구 ELTON:엘톤 ENZO:엔조 FABIO:파비우 GUSTAVO:구스타부 HEITOR:에이토르 HUGO:우고 IGOR:이고르 ITALO:이탈루 JONAS:조나스 LEANDRO:레안드루 LUAN:루안 LEVI:레비 MATEUS:마테우스 MIGUEL:미게우 MURILO:무릴루 NICOLAS:니콜라스 NILTON:니우톤 OTAVIO:오타비우 RAFAEL:하파엘 RAUL:하울 RENAN:헤낭 RODRIGO:호드리구 SAMUEL:사무엘 DENIS:데니스 TOMAS:토마스 VALTER:바우테르 VITOR:비토르 WESLEY:웨슬리 YAGO:이아구 YURI:유리 DOUGLAS:도글라스' },
    ar: { order: 'given',
      family: 'NASSER:나세르 HADDAD:하다드 JABER:자베르 HALABI:할라비 KATTAN:카탄 NAJJAR:나자르 SABBAGH:사바그 KHALIL:칼릴 AZMI:아즈미 BARAKAT:바라카트 DARWISH:다르위시 FAKHRI:파크리 GHANEM:가넴 HAMDAN:함단 IBRAHIM:이브라힘 KHOURI:쿠리 LUTFI:루트피 MASRI:마스리 NOURI:누리 OBEID:오베이드 QADRI:카드리 RAFI:라피 SALEH:살레흐 SHAHIN:샤힌 TAHIR:타히르 TAWFIQ:타우피크 WAHBA:와흐바 YAZBEK:야즈베크 ZAKI:자키 BISHARA:비샤라 FAWZI:파우지 HARB:하르브 KANAAN:카나안 MADANI:마다니 NAHAS:나하스 RIZQ:리즈크 SHARIF:샤리프 TURKI:투르키 ZOGHBI:조그비 SAFADI:사파디',
      given: 'ADEL:아델 ANAS:아나스 AYMAN:아이만 BASEL:바셀 BILAL:빌랄 FAISAL:파이살 FARES:파레스 HADI:하디 HAMAD:하마드 HISHAM:히샴 IDRIS:이드리스 ILYAS:일리야스 IMAD:이마드 JAMAL:자말 KARIM:카림 KHALED:칼레드 LUAY:루아이 MAJED:마제드 MARWAN:마르완 MUNIR:무니르 NABIL:나빌 OMAR:오마르 QASIM:카심 RAED:라에드 RAMI:라미 RASHID:라시드 SAAD:사아드 SALEM:살렘 SAMI:사미 SAMIR:사미르 TALAL:탈랄 TAMER:타메르 TAREK:타레크 WAEL:와엘 WALID:왈리드 YAZAN:야잔 YOUSEF:유세프 ZAYN:자인 ZIAD:지아드 NADER:나데르' },
  },
  look: { // 묶음 id → { skin, hair, hairCol, beard }. senior 는 단계 0 ~ 1 의 한국 (6.7)
    ko: look('24 48 18 6 4 | 16 8 12 6 8 8 7 6 8 8 6 7 | 58 20 9 4 2 3 2 2 | 82 6 4 8'),
    senior: look('20 48 22 6 4 | 22 14 16 4 5 8 4 3 6 11 4 3 | 50 18 8 4 2 2 12 4 | 60 12 12 16'),
    ja: look('28 44 18 6 4 | 15 7 12 7 9 8 7 7 9 7 4 8 | 52 22 10 7 3 2 2 2 | 82 5 4 9'),
    en: look('34 28 14 12 12 | 15 10 12 8 8 6 5 6 8 9 6 7 | 22 22 20 14 12 6 2 2 | ' + FAR),
    pt: look('14 24 26 22 14 | 13 14 12 8 8 4 5 6 6 11 7 6 | 44 24 14 8 4 2 2 2 | ' + FAR),
    ar: look('12 30 34 16 8 | 18 12 14 7 8 5 4 4 6 12 4 6 | 58 20 8 4 3 3 2 2 | ' + FAR),
  },
  all: { face: [13, 11, 10, 10, 9, 10, 10, 9, 10, 8], acc: [72, 10, 10, 8], brow: [60, 22, 18], sock: [62, 24, 14] }, // 모든 묶음이 함께 쓰는 무게
  foreign: { by: { pt: 40, ja: 25, en: 20, ar: 15 }, share: [0, 0, 0, 0.08, 0.15, 0.2], most: [0, 0, 0, 1, 1, 2] }, // 묶음의 비율 · 단계마다 칸 하나의 확률 · 한 팀에서 가장 많이 (6.6)
  mark: [ // 눈에 띄는 한 명의 여섯 모습 (6.8)
    { hair: 6, acc: 1 }, // 머리띠와 묶은 머리
    { hair: 0, hairCol: 4, acc: 0 }, // 금발의 짧은 머리
    { hair: 1, beard: 1, acc: 0 }, // 덥수룩한 수염과 빡빡머리
    { hair: 10, acc: 2 }, // 땋은 머리와 손목 밴드
    { hair: 11, acc: 0 }, // 옆을 민 긴 머리
    { hair: 9, acc: 3 }, // 곱슬 둥근 머리와 긴 소매
  ],
});

export default PEOPLE;
