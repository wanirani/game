// Chapter 5 of the 3D edition (piece 4, 「새벽의 서약」): every spoken line. Shape: docs/v2/DATA_FORMAT.md 15.
// WRITTEN BY tools/v2/piece2_tables.mjs --piece 4 FROM docs/v2/PIECE4.md - never edit this file: change the sheet and run the tool again.

export const P4_DIALOGS = {
  'p4.open': [
    {
      pages: [
        ['alberto', '들리는가. 모루 소리일세.\n일곱 번 치고 한 번 쉬네.'],
        ['alberto', '십 년 전에 불탄 요새일세.\n새벽 서약 기사단이 지키던 곳이지.'],
        ['alberto', '여기 한 줄이 있네.\n백 년 전 오늘 밤 일이야.'],
        ['alberto', '「대장장이 하드윈, 요새에서\n불타는 사슬에 끌려감.」'],
        ['kael', '(선불이라던 그 대장장이다.)'],
        ['alberto', '적힌 줄은 누구도 못 지우네.\n비어 있는 건 까닭뿐일세.'],
      ],
    },
  ],
  'p4.pot': [
    {
      pages: [
        ['kael', '요새로 갑니다.'],
        ['hadwin', '…가신 날은 다들 아오.\n어디로 가셨는지를 모를 뿐이오.'],
        ['hadwin', '이걸 가져가시오. 불씨통이오.\n할아버지 때부터 안 꺼뜨렸소.'],
        ['kael', '왜 지키십니까.'],
        ['hadwin', '까닭은 나도 모르오.\n꺼뜨리지 말라는 것만 아오.'],
      ],
    },
  ],
  'p4.smithy_wait': [{ pages: [['hadwin', '…불은 보고 있소. 다녀오시오.']] }],
  'p4.talk_elise': [{ pages: [['elise', '종 편지요, 아저씨!\n로테 언니가 그러는데요,'], ['elise', '요새는 그 밤에도 탄 자리래요.\n돌만 남아 있대요.']] }],
  'p4.talk_alberto': [{ pages: [['alberto', '십 년 전 그들이 무너졌을 때,\n나는… 아무것도 하지 못했네.']] }],
  'p4.son_order': [{ pages: [['smith_son', '아버지는 요새에 불려 가셨습니다.'], ['smith_son', '채찍 손잡이에 감을 쇠라고요?\n기름에 재워 두겠습니다.']] }],
  'p4.road': [{ pages: [['kael', '(안개가 길을 먹었다.\n등불 없이는 못 지나간다.)']] }],
  'p4.fog': [{ pages: [['sera', '안개는 제가 걷을게요.\n빛이 닿는 데까지는 길이에요!', 'brave']] }],
  'p4.greta': [
    {
      pages: [
        ['greta', '거기 서. 산 사람이야?'],
        ['kael', '살아 있습니다.'],
        ['greta', '그럼 됐어. 그레타야, 여기 주인.\n저녁까지는 지붕도 있었어.'],
        ['greta', '수염 난 덩치 하나가 요새로 갔어.\n방패 하나 메고.'],
        ['greta', '십 년 전엔 울면서 나왔는데,\n오늘은 제 발로 들어가데.'],
      ],
    },
  ],
  'p4.chain_clear': [{ pages: [['greta', '백작네 대장장이야.\n한 놈이면 둘도 온다. 조심해.']] }],
  'p4.ditch': [{ pages: [['kael', '(나무다리가 탔다. 뛰기엔 넓다.\n걸 고리도 없다.)']] }],
  'p4.osvin': [
    {
      pages: [
        ['osvin', '성에서 왔으면 돌아가게.\n벽 쌓는 중일세.'],
        ['kael', '성에서 온 사람이 아닙니다.\n…혼자 쌓으십니까.'],
        ['osvin', '혼자 남았으니까. 오스빈일세.'],
        ['osvin', '십 년 전에 다 탔네.\n사람도, 나무다리도.'],
        ['osvin', '다릿돌 실은 수레가 목장에 섰네.\n죽은 것들이 에워쌌네.'],
      ],
    },
  ],
  'p4.cart': [{ pages: [['carter', '여기요! 말이 겁을 먹었습니다!']] }],
  'p4.cart_clear': [{ pages: [['carter', '살았습니다. 돌은 올려다 두지요.\n영감님이 기다리십니다.']] }],
  'p4.slab_ready': [{ pages: [['osvin', '나무로 놓은 건 다 탔네.\n이번엔 돌로 하세.'], ['osvin', '등을 대게.\n버티는 건 등이 하는 걸세.']] }],
  'p4.slab': [{ pages: [['osvin', '됐네. 이건 백 년도 가겠어.'], ['osvin', '새벽이 오지 않는 밤은 없다.'], ['kael', '….'], ['osvin', '…됐네. 답하는 사람 없은 지\n십 년일세.']] }],
  'p4.wall_letter': [
    {
      pages: [
        ['sign', '사신이 온다. 요새는 불탔고\n단장님은 끌려가셨다.'],
        ['sign', '살아남은 종자 브란을 샛길로 보냈다.\n녀석은 울면서 싫다고 했다.'],
        ['sign', '부디 녀석이 자라서 새벽을 보기를.\n로렌, 마커스, 그리고 형제들.'],
      ],
    },
  ],
  'p4.rolf': [{ pages: [['kael', '(안에 아무도 없다.\n불씨만 갑옷을 입고 서 있다.)']] }],
  'p4.rolf_up': [{ pages: [['kael', '(다시 일어나 제자리로 간다.\n막는 게 아니다. 지키는 거다.)']] }],
  'p4.roster': [
    {
      pages: [['sign', '당번. 당번방에 롤프,\n저울방에 이안과 디트.'], ['sign', '난간에 베른,\n불길 회랑에 로렌과 마커스.'], ['sign', '샛문에 브란.'], ['kael', '(일곱 자리다.\n…모루도 일곱 번 친다.)']],
    },
  ],
  'p4.roster_again': [
    {
      pages: [
        ['sign', '롤프. 졸면 노래를 부른다.'],
        ['sign', '이안. 동생보다 일각 먼저 온다.\n디트. 형보다 늦게 간 적이 없다.'],
        ['sign', '베른. 불을 재우는 법을 안다.\n로렌. 늘 먼저 뛴다.'],
        ['sign', '마커스. 꼬마를 업고 다닌다.\n브란. 가장 어리다.'],
      ],
    },
  ],
  'p4.still_near': [{ pages: [['kael', '(불이 멈춰 있다. 수녀원의\n그 식탁과 같은 빛이다.)']] }],
  'p4.hub': [{ pages: [['kael', '(저 사람이 치는 소리였다.)']] }],
  'p4.gate': [
    {
      pages: [
        ['bran', '지나가시오. 오래는 못 버티오.', 'grim'],
        ['kael', '함께 나가십시오.'],
        ['bran', '놓으면 또 밖이오.\n십 년 전에도 밖이었소.', 'grim'],
        ['bran', '새벽 서약의 마지막 기사,\n브란이오.'],
        ['kael', '카엘 발크레인입니다.\n…뒤에서 옵니다.'],
      ],
    },
  ],
  'p4.gate_clear': [{ pages: [['bran', '새벽이 오지 않는 밤은 없다.'], ['bran', '오지 않는다면, 우리가 가져간다.'], ['kael', '(뒷줄이 있었다.)'], ['bran', '받칠 돌 하나만 있으면….\n여긴 맨바닥이오.']] }],
  'p4.side_past': [{ pages: [['osvin', '자네로군. 이 문이 자꾸 내려앉네.\n돌은 다듬어 뒀는데,'], ['osvin', '오늘 밤은 죽은 것들이\n쉴 틈을 안 주는군.']] }],
  'p4.seat': [{ pages: [['osvin', '이만하면 앉아도 되겠네.\n버티는 놈도 앉을 데는 있어야지.'], ['kael', '…누가 앉아도 편하겠습니다.'], ['osvin', '그럼 됐네. 아래로 가 보세.\n대장장이가 와 있네.']] }],
  'p4.smith': [
    {
      pages: [
        ['hadwin1', '허, 여기까지 오셨소?\n열쇠는 아들놈이 마저 식히오.'],
        ['osvin', '단장들이 물려 입는 갑옷일세.\n안에서는 못 여는 물건이지.'],
        ['osvin', '십 년 전 형제가 그 안에서 탔네.\n나는 밖에서도 못 열었고.'],
        ['hadwin1', '앞에서 세게 치면 열리게 하겠소.'],
        ['hadwin1', '쇠는 달았을 때 치는 거요.\n자, 힘껏 치시오.'],
      ],
    },
  ],
  'p4.heat_1': [{ pages: [['hadwin1', '하나! 허, 제법이시오.']] }],
  'p4.clasp': [{ pages: [['hadwin1', '셋! 이제 다시는\n안에 갇히지 않소.'], ['osvin', '기름은 내가 치겠네.\n단장마다 물려주라고 적어 두지.'], ['hadwin1', '손이 좋소. 대장장이 하시겠소?\n선불이오, 허!']] }],
  'p4.bran_seat': [
    {
      pages: [
        ['bran', '누구시오. …처음 뵙겠소. 브란이오.'],
        ['kael', '카엘 발크레인입니다.'],
        ['kael', '(두 번째 인사다.)'],
        ['bran', '종자 때부터 여기가 내 자리였소.\n이 돌 덕에 문이 안 내려앉소.'],
        ['bran', '누가 놓았는지, 고마운 양반이오.'],
        ['kael', '아래에 단장님이 계십니다.'],
        ['bran', '…아오. 혼자라 자리를 못 비웠소.\n이제 둘이니 교대부터 하겠소.'],
      ],
    },
  ],
  'p4.relief_rolf.1': [{ pages: [['bran', '….'], ['bran', '롤프. …교대요.']] }],
  'p4.relief_rolf.2': [{ pages: [['bran', '…여섯 번. 단장님이 세고 계시오.'], ['bran', '저울방 열쇠요.\n롤프가 늘 챙겼소.']] }],
  'p4.scale': [{ pages: [['bran', '이안과 디트의 자리요.\n둘은 늘 등을 맞대고 섰소.']] }],
  'p4.relief_ian': [{ pages: [['bran', '이안. 저울은 내가 보겠소. 교대요.']] }],
  'p4.relief_dit': [{ pages: [['bran', '디트. 형을 따라가시오. 교대요.']] }],
  'p4.scale_door': [{ pages: [['bran', '혼자서는 못 여는 문이오.\n…오랜만에 여는구려.']] }],
  'p4.rail': [{ pages: [['kael', '(불이 숨을 쉬지 않는다.\n지나갈 틈이 없다.)']] }],
  'p4.relief_bern.1': [{ pages: [['bran', '베른. 불은 이제 내가 보오. 교대요.']] }],
  'p4.relief_bern.2': [{ pages: [['bran', '저 붉은 사슬이 풀무를 붙들었소.\n오늘 밤에는 아무도 못 끊소.'], ['kael', '(그 밤에는 끊을 사람이 있다.)']] }],
  'p4.chain_talk': [
    {
      pages: [
        ['hadwin1', '성에서 이으라는 사슬이 이거요.\n종을 묶어 둔 사슬이더구려.'],
        ['hadwin1', '쇠를 이런 데 쓰라고\n배우진 않았소. 끊을 거요.'],
        ['kael', '그 사슬을 치시면….'],
        ['hadwin1', '…뭐라고 했소? 종이 울려서.'],
        ['hadwin1', '얼굴에 다 쓰여 있소.\n그래도 쇠는 식기 전에 치는 거요.'],
        ['hadwin1', '세 번이면 되오.\n세 번만 막아 주시오.'],
      ],
    },
  ],
  'p4.stroke_1': [{ pages: [['hadwin1', '하나!']] }],
  'p4.stroke_2': [{ pages: [['hadwin1', '둘! 하나 남았소!']] }],
  'p4.chain': [{ pages: [['hadwin1', '놓으시오. 셋 다 가오!'], ['hadwin1', '손자가 생기거든 전해 주시오.\n불 꺼뜨리지 말라고.'], ['kael', '그 불은….']] }],
  'p4.let_go': [{ pages: [['hadwin1', '허. …농이 아니었구려.', 'laugh'], ['osvin', '…망치만 남았군.'], ['kael', '제가 전하겠습니다.']] }],
  'p4.loan': [
    {
      pages: [
        ['bran', '칼은 두고 왔소.\n형제를 벨 수는 없었소.'],
        ['kael', '이걸 쓰십시오. 빌려드리는 겁니다.\n임자가 있습니다.'],
        ['bran', '그럼 살아서 돌려줘야겠소.', 'moved'],
        ['bran', '십 년 전에 달아난 길이오.\n이번엔 앞으로 가겠소.'],
      ],
    },
  ],
  'p4.voice_1': [{ pages: [['fire_voice', '뒤돌아보지 마라, 꼬마야!']] }],
  'p4.loren': [{ pages: [['bran', '로렌. 뛰어드는 버릇은 여전하구려.', 'grim']] }],
  'p4.relief_loren': [{ pages: [['bran', '로렌. 이번엔 내가 남겠소. 교대요.']] }],
  'p4.markus': [{ pages: [['bran_young', '싫습니다! 저도 남겠습니다!']] }],
  'p4.relief_markus': [{ pages: [['fire_voice', '교대다. 가서 자라.'], ['bran', '….'], ['bran', '마커스. 푹 자고 왔소. …교대요.', 'moved']] }],
  'p4.corridor_end': [{ pages: [['kael', '…저도 들었습니다. 그 목소리.'], ['bran', '마커스요. 늘 나를 먼저 재웠소.'], ['kael', '…이제 한 번만 칩니다.'], ['bran', '그건 내 몫이오.']] }],
  'p4.cool': [{ pages: [['rook', '헤헤. 불난 집이라 자리가 났습죠.\n은화는 안 탑니다요, 나리.'], ['kael', '목가리개는 밖에서 열립니다.\n앞에서 받아야 합니다.'], ['bran', '받는 건 내가 하겠소.']] }],
  'p4.captain': [{ pages: [['gareth', '일곱을 셌다.\n하나가 늘 비더군.'], ['gareth', '브란… 종자 꼬마로군. 새벽 서약은\n죽었다. 나는 이제 백작의 창이다.'], ['bran', '교대하러 왔습니다, 단장님.']] }],
  'p4.clasp_open': [{ pages: [['bran', '열렸소! 지금이오!']] }],
  'p4.captain_2': [{ pages: [['gareth', '물러서지 않는구나.\n…누구에게 배웠느냐.']] }],
  'p4.handover': [{ pages: [['bran', '카엘 공, 물러나 쉬시오.\n여긴 내 근무요.', 'grim']] }],
  'p4.handover_cut': [{ pages: [['bran', '카엘 공, 내 뒤에 서시오.\n돌진은 내가 받겠소.', 'grim']] }],
  'p4.gareth_kneel': [
    {
      pages: [
        ['gareth', '…샛길로 보내라 했더니.\n왜 돌아왔느냐.', 'bare'],
        ['bran', '교대하러 왔다고 했습니다.'],
        ['gareth', '울보 종자가… 많이 컸구나.', 'bare'],
        ['gareth', '무릎을 꿇으면 다 산다기에 꿇었다.\n…백작은 약속을 어겼다.', 'bare'],
        ['bran', '새벽이 오지 않는 밤은 없다.', 'moved'],
        ['gareth', '오지 않는다면… 우리가….', 'bare'],
      ],
    },
  ],
  'p4.gareth_sent.1': [{ pages: [['bran', '단장님. …교대입니다.', 'moved'], ['gareth', '크윽… 서약을… 새벽의 서약을…\n잊지 마라…', 'bare']] }],
  'p4.gareth_sent.2': [{ pages: [['bran', '잊지 않겠습니다, 단장님.'], ['bran', '이번엔… 제가\n새벽을 가져오겠습니다.', 'moved']] }],
  'p4.retry': [{ pages: [['bran', '일어나시오. 문은 열려 있소.']] }],
  'p4.anchor_past': [{ pages: [['osvin', '대장장이가 풀어 준 종일세.\n헌데 죽은 것들이 문 앞까지 왔네.'], ['kael', '종을 잡으십시오.\n문은 제가 맡겠습니다.']] }],
  'p4.answer': [{ pages: [['osvin', '새벽이 오지 않는 밤은 없다.']] }],
  'p4.oath.1': [{ pages: [['kael', '오지 않는다면, 우리가 가져간다.'], ['osvin', '….', 'moved'], ['osvin', '…다시 한 번 해 주겠나.', 'moved']] }],
  'p4.oath.2': [{ pages: [['kael', '오지 않는다면, 우리가 가져간다.'], ['osvin', '화덕의 불씨통은\n대장장이 아들에게 보내겠네.'], ['osvin', '…고맙네.', 'moved']] }],
  'p4.anchor_home.1': [{ pages: [['bran', '오스빈 어른. 교대가 늦었습니다.'], ['bran', '오지 않는다면, 우리가 가져간다.']] }],
  'p4.anchor_home.2': [{ pages: [['kael', '함께 가시겠습니까.'], ['bran', '등은 내가 맡겠소.']] }],
  'p4.osvin_stone': [{ pages: [['sign', '오스빈. 교대가 올 때까지.']] }],
  'p4.road_dead': [{ pages: [['sera', '사냥꾼님! 죽은 사람들이\n마을로 내려와요!', 'brave'], ['bran', '문은 내가 막겠소.']] }],
  'p4.road_clear': [{ pages: [['sera', '처음 인사드려요. 세라예요.'], ['bran', '브란이오, 수녀님.\n등불 덕에 길이 보였소.']] }],
  'p4.hammer.1': [{ pages: [['kael', '할아버님의 망치입니다.'], ['bran', '빌려 썼소. 임자가 있다기에.'], ['hadwin', '…백 년 된 쇠에 녹이 없구려.']] }],
  'p4.hammer.2': [{ pages: [['kael', '불 꺼뜨리지 말라고 하셨습니다.'], ['hadwin', '…안 꺼뜨렸소.\n그걸 아셨으면 좋았을 텐데.'], ['kael', '보고 가셨습니다.']] }],
  'p4.inn_night.1': [
    {
      pages: [
        ['marta', '수프 다섯 그릇!\n큰 그릇은 저 양반 거야.'],
        ['bran', '고맙소. …서서 먹겠소.'],
        ['marta', '서서 먹는 손님은 처음 보네, 하하!'],
        ['bran', '(롤프. 이안. 디트….)'],
        ['sera', '누구 이름을 부르고 계세요?'],
        ['bran', '형제들이오.\n부르다 보면 날이 새오.'],
        ['sera', '그럼 오늘은 제가 반을 맡을게요.'],
        ['bran', '베른, 로렌, 마커스….\n고맙소, 수녀님.'],
      ],
    },
  ],
  'p4.inn_night.2': [
    {
      pages: [
        ['bran', '카엘 공, 그대 가문은\n몇 대째 백작과 싸웠소?'],
        ['kael', '이번이 다섯 번째 붉은 달입니다.\n비석은 넷입니다.'],
        ['bran', '우리 기사단도\n백 년마다 무너졌소.'],
        ['kael', '이번에는 둘 다 버티면 됩니다.\n비석은 지겹습니다.'],
      ],
    },
  ],
  'p4.post': [{ pages: [['kael', '교대다. 가서 자라.'], ['bran', '….', 'moved'], ['bran', '…고맙소.', 'moved']] }],
  'p4.inn_again': [{ pages: [['marta', '그 양반 아직 자! 깨우지 마, 하하!']] }],
  'greta.ranch': [{ pages: [['greta', '불씨 조심해. 울타리는 새로 치면 돼.']] }],
  'carter.ranch': [{ pages: [['carter', '말이 겨우 가라앉았습니다.\n고맙습니다, 나리.']] }],
  'osvin.yard': [{ pages: [['osvin', '돌은 서두르면 깨지네.\n사람도 그렇고.']] }],
  'osvin.gate': [{ pages: [['osvin', '문은 이제 됐네.\n아래로 내려가 보게.']] }],
  'osvin.forge': [{ pages: [['osvin', '기름은 사흘에 한 번일세.\n내 뒤에 올 사람도 그래야 하네.']] }],
  'hadwin1.forge': [{ pages: [['hadwin1', '쇠가 식소.\n말은 치면서 합시다.']] }],
  'bran.gate': [{ pages: [['bran', '먼저 가시오. 뒤는 내가 보겠소.']] }],
  'bran.cooling': [{ pages: [['bran', '단장님 갑옷은 쳐서는 안 열리오.\n돌진하실 때만 틈이 보이오.']] }],
  'bran.sun': [{ pages: [['bran', '해 무늬요! 거기 세워 주시오!']] }],
  'bran.village': [{ pages: [['bran', '마을이 조용하오.\n…좋은 소리요.']] }],
  'bran.inn': [{ pages: [['bran', '앉으면 잠이 올 것 같소.\n그래서 서 있소.']] }],
  'smith_son.smithy': [
    { if: ['p4_chain_cut', '!p4_osvin_rung'], pages: [['smith_son', '요새 쪽 소리가 멎었습니다.\n…아버지가 늦으십니다.']] },
    { if: ['p4_osvin_rung'], pages: [['smith_son', '요새에서 불씨통만 왔습니다.\n…꺼뜨리지 않겠습니다.']] },
    { pages: [['smith_son', '불은 제가 보고 있습니다.\n아버지는 내일이면 오십니다.']] },
  ],
  'sera.road': [{ pages: [['sera', '안개는 제가 걷을게요!\n발밑만 조심하세요.']] }],
};

// put in front of the lists that older pieces have (data/index.js)
export const P4_FRONT = {
  'door.inn': [{ if: ['era:past', 'p4_open'], pages: [['narrator', '작은 주막. 불이 꺼져 있다.\n남은 수프가 아직 미지근하다.']] }],
  'alberto.church': [{ if: ['p4_inn_night_2'], pages: [['alberto', '그 종자가 살아 있었군.\n…아직 인사도 못 했네.']] }],
  'elise.promise': [{ if: ['p4_inn_night_2'], pages: [['elise', '브란 아저씨 방패에 올라가 봤어요!\n하나도 안 움직여요!']] }],
  'hadwin.smithy.now': [
    { if: ['p4_pot_given', '!p4_bran_joined'], pages: [['hadwin', '…불은 보고 있소. 다녀오시오.']] },
    { if: ['p4_hammer_home', '!whip_left'], pages: [['hadwin', '…좋은 쇠는 묵혀야 하오.\n내게는 묵힐 세월이 없소.']] },
  ],
};
