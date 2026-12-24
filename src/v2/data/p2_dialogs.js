// Chapter 2 of the 3D edition (piece 2, 「장미 수녀원」): every spoken line. Shape: docs/v2/DATA_FORMAT.md 15.
// WRITTEN BY tools/v2/piece2_tables.mjs FROM docs/v2/PIECE2.md - never edit this file: change the sheet and run the tool again.

export const P2_DIALOGS = {
  'p2.open.1': [
    {
      pages: [
        ['elise', '아저씨! 종 편지 왔어요!\n로테 언니가 그러는데요,'],
        ['elise', '수녀원 언덕 다리 앞에 길종이 있대요.\n그 밤에도, 오늘 밤에도요.'],
        ['elise', '그리고 그 밤의 대장간 아저씨는요,\n쇠를 백 년도 묵힌대요!'],
      ],
    },
  ],
  'p2.open.2': [{ pages: [['sera', '저는 안개 낀 순례길로 갈게요.\n등불 든 사람 하나만 들여보내 주는 길이에요.'], ['sera', '사냥꾼님은 다리로 오세요.\n건너편에서 만나요.']] }],
  'p2.talk_elise': [{ pages: [['elise', '다리 앞 길종이요, 아저씨!\n두 밤에 다 걸려 있대요.']] }],
  'p2.talk_hadwin': [{ pages: [['hadwin', '…좋은 쇠는 묵혀야 하오.\n내게는 묵힐 세월이 없소.']] }],
  'p2.talk_alberto': [{ pages: [['alberto', '장미 수녀원이라….\n백 년 동안 아무도 오르지 않은 언덕일세.']] }],
  'p2.deep_street': [{ pages: [['lotte', '아저씨, 밤이 깊어졌어요.\n큰길에 주검이 또 일어났어요!']] }],
  'p2.talk_edmund': [{ pages: [['edmund', '아그네스 수녀는 수녀원에 올라갔다.\n자매들을 데려온다더군.']] }],
  'p2.order': [
    {
      pages: [
        ['hadwin1', '허, 길손 아니시오.\n이번엔 무얼 맡기시려오?'],
        ['kael', '채찍 손잡이가 닳았습니다.\n새로 감을 쇠를 백 년만 묵혀 주십시오.'],
        ['hadwin1', '허, 또 백 년이오?\n쇠는 그냥 두면 녹만 스오.'],
        ['hadwin1', '기름에 재워 궤짝에 넣겠소.\n해마다 기름을 갈라고 적어 두리다.'],
        ['hadwin1', '이번엔 이름을 적겠소.\n뭐라고 적으면 되오?'],
        ['kael', '카엘입니다. 선불입니다.'],
      ],
    },
  ],
  'p2.temper_home': [
    {
      pages: [
        ['hadwin', '…궤짝째 들고 왔소. 당신 거요.'],
        ['hadwin', '할아버지 때부터 해마다\n기름을 갈았소. 까닭도 모르고.'],
        ['hadwin', '…어릴 때부터 이 이름을 봤소.\n당신인 줄은 몰랐소.'],
        ['kael', '잘 쓰겠습니다.'],
      ],
    },
  ],
  'p2.hill_ghosts': [{ pages: [['kael', '(울음소리. 묘지의 것과는 다르다.)']] }],
  'p2.gorge': [{ pages: [['kael', '(이 다리, 그 밤엔 성했다고 했지.)']] }],
  'p2.ring_line': [{ pages: [['kael', '(고리가 있다. 돌아갈 때는 저것이다.)']] }],
  'p2.hill_past': [
    {
      pages: [
        ['sister_watch', '거기 서십시오! …사람이군요.\n채찍 든 길손. 말씀은 들었습니다.'],
        ['sister_watch', '다리 건너 종 기둥이 비었습니다.\n저는 이 자리를 뜰 수 없습니다.'],
        ['sister_watch', '이 길종을 걸어 주시겠습니까.\n누가 울면 누가 듣고 달려오도록.'],
      ],
    },
  ],
  'p2.gate_held': [{ pages: [['agnes', '주막에서 인사드렸지요.\n카엘 씨, 라고 하셨습니까.'], ['agnes', '문을 지켜 주셔서 고맙습니다.\n들어오십시오. 채비가 한창입니다.', 'warm']] }],
  'p2.court_past': [
    {
      pages: [
        ['agnes', '달이 지기 전에 성에 오릅니다.\n자매 여섯과 함께입니다.'],
        ['kael', '…돌아오십시오.'],
        ['agnes', '에드문트 씨께도 그 다짐을 받아 두었습니다.\n저도 그리하겠습니다.', 'warm'],
        ['agnes', '집은 둘러보셔도 좋습니다.\n복도 문만 밤이라 잠갔습니다.'],
      ],
    },
  ],
  'p2.sera_wall': [{ pages: [['sera', '사냥꾼님! 순례길로 왔어요.\n안개가 어찌나 짙던지요.'], ['sera', '여기가 선배님들 집이에요.\n백 년 동안 아무도 안 왔대요.']] }],
  'p2.hedge_open': [{ pages: [['sera', '보세요, 물러나요!\n등불이 무서운가 봐요.', 'brave']] }],
  'p2.cloister': [{ pages: [['sera', '여기 잠드셨던 선배님들이에요.\n…누가 깨웠을까요.']] }],
  'p2.cloister_clear': [{ pages: [['sera', '편히 주무세요, 선배님들.\n이제 아무도 안 깨울 거예요.']] }],
  'p2.corridor_gap': [{ pages: [['sera', '거울 좀 보세요!\n저쪽은 바닥이 그대로예요.'], ['kael', '(그 밤이군.)']] }],
  'p2.cloister_past': [{ pages: [['sister', '길손이시군요. 고양이가 앉은 짐은\n놔두십시오. 제일 나중에 쌉니다.']] }],
  'p2.ward_burst': [{ pages: [['sister_ward', '길손! 문에서 물러나십시오!\n오늘 저녁 숨이 멎은 이들입니다.'], ['sister_ward', '달빛에 일어났습니다.\n…저희 손으로는 차마 못 합니다.'], ['kael', '제가 하겠습니다.']] }],
  'p2.ward_clear': [{ pages: [['sister_ward', '마지막 네 분이었습니다.\n이제 이 방에는 돌볼 사람이 없습니다.'], ['sister_ward', '이름은 저희가 적어 두겠습니다.\n한 사람도 빠짐없이.']] }],
  'p2.ward_names': [{ pages: [['narrator', '문틀 돌에 이름 넷이 새겨져 있다.\n한 사람도 빠지지 않았다.']] }],
  'p2.grille': [{ pages: [['kael', '(나무 문이다. 잠겼군.)']] }],
  'p2.grille_look': [{ pages: [['kael', '(거울 속에는 문이 없다.)']] }],
  'p2.corridor_east': [{ pages: [['sera', '거울 속에 누가 있어요.\n…이쪽을 봐요. 비춰 볼까요?']] }],
  'p2.maid_refused': [{ pages: [['sera', '됐어요!\n저 거울로는 이제 못 들어가요!', 'brave']] }],
  'p2.chapel_wind': [{ pages: [['sera', '기도초가 일곱 자루예요.\n자매 한 분에 하나씩이래요.'], ['sera', '안쪽 문이 가시에 감겼어요.\n초를 다 켜면 물러날 거예요.']] }],
  'p2.case_empty': [{ pages: [['kael', '(비어 있다. 먼지뿐이다.)']] }],
  'p2.blown.1': [{ pages: [['sera', '…꺼졌어요.\n저 덧문으로 바람이 다 들어와요.'], ['kael', '(쇠 덧문이다. 녹슬어 꿈쩍도 않는다.)']] }],
  'p2.blown.2': [{ pages: [['sera', '저 안쪽 덧문은 또 닫혀 있어요.\n빛이 하나도 안 들어요.']] }],
  'p2.chapel_bats': [{ pages: [['agnes', '카엘 씨! 덧문을 닫아 주십시오!\n박쥐가 초를 노립니다!']] }],
  'p2.shutters_done': [{ pages: [['agnes', '고맙습니다. 박쥐 때문에\n창가에 갈 수가 없었습니다.', 'warm'], ['agnes', '하나 더 도와주시겠습니까.\n두고 갈 것이 있습니다.']] }],
  'p2.case_past.1': [
    {
      pages: [
        ['agnes', '이 속에서는 꽃도 시들지 않습니다.\n여름에 넣은 장미가 아직 이렇습니다.'],
        ['agnes', '꽃은 꺼내겠습니다.\n등불이 들어갈 자리니까요.'],
        ['kael', '성에는 들고 가지 않으십니까.'],
        ['agnes', '자매들의 등불이 여섯입니다.\n이 집에도 하나는 남아야지요.'],
        ['agnes', '뒤에 올 수녀에게 남깁니다.\n넣어 주시겠습니까.', 'warm'],
      ],
    },
  ],
  'p2.case_past.2': [{ pages: [['agnes', '기도문도 함께 넣겠습니다.\n앞 절만 적었습니다.'], ['kael', '뒷줄은요.'], ['agnes', '돌아와서 적겠습니다.\n…에드문트 씨 말버릇이 옮았군요.', 'warm']] }],
  'p2.table_past': [
    {
      pages: [
        ['agnes', '앉으십시오. 한 그릇 더 있습니다.', 'warm'],
        ['sister_young', '저희 수프는 심심합니다.\n미리 말씀드립니다.'],
        ['kael', '…잘 먹겠습니다.'],
        ['sister_young', '이 매듭이 자꾸 풀립니다.'],
        ['kael', '이리 주십시오. 발크레인 매듭입니다.\n안 풀립니다.'],
        ['kael', '이름을 여쭤도 되겠습니까.'],
        ['sister_young', '돌아와서 알려 드리겠습니다.\n그래야 꼭 돌아오지요.'],
      ],
    },
  ],
  'p2.prop.1': [
    {
      pages: [['agnes', '무거워서 저절로 닫히고 맙니다.\n받칠 것이 있으면 좋겠습니다.']],
      choice: {
        options: [
          { label: '받침돌', icon: 'stone_block', line: '무겁고 차갑다', then: [['setFlag', 'prop_stone'], ['toast', '받침돌로 덧문을 받쳤습니다.', 'info']] },
          { label: '받침목', icon: 'wood_block', line: '가볍고 단단하다', then: [['setFlag', 'prop_wood'], ['toast', '받침목으로 덧문을 받쳤습니다.', 'info']] },
        ],
      },
    },
  ],
  'p2.prop.2': [{ pages: [['glass_voice', '…어머. 손님이네.\n그 집 거울은 닫아 두는 게 좋을 텐데.']] }],
  'p2.maid_past_clear': [{ pages: [['agnes', '그래서 덧문을 닫아 둡니다.\n오늘 밤만 엽니다. 닻종을 쳐야 하니까요.'], ['agnes', '배의 닻처럼, 이 골짜기를\n오늘에 붙들어 두는 종입니다.']] }],
  'p2.prop_again': [{ pages: [['agnes', '돌로 바꾸시렵니까.\n…더 무거울 텐데요. 고맙습니다.']] }],
  'p2.chapel_changed': [{ pages: [['sera', '사냥꾼님, 저기 보세요!\n유리함에 등불이 있어요. 켜져 있어요!'], ['kael', '(아까는 비어 있었다.)']] }],
  'p2.case_now.1': [{ pages: [['sera', '「뒤에 올 수녀에게.」\n…백 년 동안 아무도 안 왔는데.'], ['kael', '수녀님이 오셨습니다.'], ['sera', '…그럼 저네요.']] }],
  'p2.case_now.2': [
    {
      pages: [
        ['sera', '「주여, 저희가 돌아오지 못하거든.」\n…여기서 끝나요. 뒷줄이 없어요.'],
        ['sera', '초는 제가 켜겠어요.\n사냥꾼님은 문을 맡아 주세요.', 'brave'],
        ['kael', '맡겠습니다.'],
        ['sera', '(선배님, 불 빌려 갈게요.\n빛이 함께하기를.)'],
      ],
    },
  ],
  'p2.candles_lit': [{ pages: [['sera', '일곱 자루 다 켰어요!\n안쪽 문이 열려요, 사냥꾼님!', 'brave']] }],
  'p2.stilled_enter': [
    {
      pages: [['sera', '…선배님들?'], ['kael', '유령이 아닙니다.\n수프에서 김이 납니다.'], ['sera', '그날 저녁이에요.\n여기는 아직도 안 끝났어요.'], ['sera', '선배님들은 여기 안 계세요.\n성으로 가셨으니까요.']],
    },
  ],
  'p2.stilled_free': [{ pages: [['sera', '짐을 들고 나가셨어요.\n…그날처럼요.']] }],
  'p2.door_rest': [{ pages: [['sera', '수도원 빵이에요. 백 년 된 건 아니고요.\n제가 싸 왔어요. 드세요.']] }],
  'p2.door_wood': [{ pages: [['kael', '(나무는 백 년을 못 버틴다. 돌이다.)']] }],
  'p2.bride_intro': [
    {
      pages: [
        ['elsebeth', '어머. 그 손님이네.\n덧문을 받쳐 놓고 간.'],
        ['elsebeth', '백 년을 밀어도 안 닫히더구나.\n…작은 수녀까지 데려왔네.'],
        ['elsebeth', '그분이 이 밤을 지키라 하셨어.\n왜 하필 이 밤인지는 말씀 안 하시더라.'],
        ['elsebeth', '보렴, 나는 아직 스무 살이야.\n거울이 그렇다잖니.'],
        ['sera', '이 집 등불이에요.\n이 집 거울은 이 불 앞에서 거짓말 못 해요.', 'brave'],
      ],
    },
  ],
  'p2.bride_face': [{ pages: [['elsebeth', '…비추지 마.\n그 얼굴은 내 것이 아니야!', 'old']] }],
  'p2.bride_bind': [{ pages: [['elsebeth', '사냥꾼은 거기 있으렴.\n작은 수녀, 그 등불 이리 주렴.', 'old'], ['sera', '싫어요.\n이건 저한테 남기신 거예요!', 'brave']] }],
  'p2.retry_bride': [{ if: ['mirrors_lit'], pages: [['sera', '왈츠가 끝날 때예요!']] }, { pages: [['sera', '거울부터예요, 사냥꾼님!']] }],
  'p2.bride_sent.1': [{ pages: [['camilla', '언니. 시들지 않는 장미는\n장미가 아니야. 조화지.'], ['elsebeth', '…막내구나. 언니가 스무 살이던 아침\n생각나니? 나는 생각이 안 나.', 'old'], ['kael', '잘 가십시오.']] }],
  'p2.bride_sent.2': [{ pages: [['narrator', '장미 향만 남았다.']] }],
  'p2.anchor_cross': [{ pages: [['sera', '닻종은 두 번 울려야 해요.\n그 밤에서 한 번, 오늘 밤에서 한 번.']] }],
  'p2.anchor_past.1': [{ pages: [['agnes', '닻종을 치고 떠납니다.\n보러 오셨습니까, 카엘 씨.'], ['kael', '수녀님. 성에 오르시면—']] }],
  'p2.anchor_past.2': [{ pages: [['agnes', '…방금 뭐라고 하셨습니까?\n종이 울려서 듣지 못했습니다.'], ['kael', '…아닙니다. 등불은 잘 전하겠습니다.'], ['agnes', '뒤에 올 수녀에게, 입니다.\n꼭 그리하십시오.', 'warm']] }],
  'p2.anchor_home.1': [{ pages: [['sera', '줄이 없어요….'], ['kael', '이걸 잡으십시오.'], ['sera', '「주여, 저희가 돌아오지 못하거든.」']] }],
  'p2.anchor_home.2': [{ pages: [['sera', '들리세요, 선배님?\n뒤에 온 수녀예요.']] }],
  'p2.anchor_home.3': [{ pages: [['sera', '이제 어디서든 부르세요.\n달려갈게요.', 'brave']] }],
  'p2.home': [{ pages: [['marta', '하하! 오늘은 수저가 네 벌이야.\n수녀님 자리도 놨어!']] }],
  'p2.inn.again': [{ pages: [['marta', '앉아, 앉아!\n수프는 늘 있어, 하하!']] }],
  'p2.inn.night1': [
    {
      pages: [
        ['marta', '수프 네 그릇! 식기 전에 먹어.\n엘리제는 벌써 잔다, 하하!'],
        ['sera', '잘 먹겠습니다. …따뜻해요.'],
        ['sera', '사냥꾼님. 아그네스 수녀님은\n어떤 분이셨어요?'],
        ['kael', '말을 고쳐 주시는 분이었습니다.'],
        ['kael', '등불을 잘 전하겠다고 했더니\n「뒤에 올 수녀에게, 입니다.」 하셨습니다.'],
        ['sera', '…그거, 저네요.'],
        ['kael', '그 집 수프도 얻어먹었습니다.\n…맛이 심심했습니다.'],
        ['sera', '저희 수도원 수프도 심심해요!\n왜 그런지 아무도 몰랐는데.'],
        ['kael', '성에 가지 말라고 하려 했습니다.\n종이 울려서 못 했습니다.'],
        ['sera', '들으셨어도 가셨을 거예요.\n저라도 갔을 거예요.', 'brave'],
        ['kael', '뒷줄은 돌아와서 적겠다고 하셨습니다.'],
        ['sera', '그럼 기다릴래요.\n…너무 늦으시면 제가 가고요.'],
        ['elise', '…으음. 약속….'],
        ['marta', '얘기하다 수프 다 식겠네!\n심심하면 소금 쳐!'],
      ],
    },
  ],
  'sister.watch': [
    { if: ['bridge_bell'], pages: [['sister_watch', '종소리를 들었습니다.\n이제 저 문이 혼자가 아닙니다.']] },
    { pages: [['sister_watch', '이 길종을 걸어 주시겠습니까.\n누가 울면 누가 듣고 달려오도록.']] },
  ],
  'agnes.gate': [{ pages: [['agnes', '들어오십시오. 채비가 한창입니다.']] }],
  'sera.wall': [{ pages: [['sera', '먼저 가세요, 사냥꾼님!\n등불은 제가 들게요.']] }],
  'agnes.court': [
    { if: ['lantern_left'], pages: [['agnes', '오르는 길은 여섯 등불이면 됩니다.\n하나는 이 집에 남겼으니까요.']] },
    { pages: [['agnes', '달이 지기 전에 떠나야 합니다.\n카엘 씨는 집을 둘러보십시오.']] },
  ],
  'sister.cart': [{ pages: [['sister', '담요부터 싣습니다.\n성은 여름에도 춥다고 들었습니다.']] }],
  'sister.cat': [{ pages: [['sister', '고양이는 집을 지킬 겁니다.\n먹을 것은 넉넉히 두었습니다.']] }],
  'sister.ward': [
    { if: ['done:ev4_ward_clear'], pages: [['sister_ward', '네 분의 이름을 문틀 돌에 새기겠습니다.\n자리가 아직 남았습니다.']] },
    { pages: [['sister_ward', '조용히 지나가 주십시오.\n오늘 저녁 네 분을 보냈습니다.']] },
  ],
  'sister.young': [
    { if: ['done:ev4_table_past'], pages: [['sister_young', '매듭이 이번엔 안 풀립니다.\n성에 가서도 안 풀릴 겁니다.']] },
    { pages: [['sister_young', '곧 저녁입니다.\n앉아서 기다리셔도 됩니다.']] },
  ],
  'sister.table': [{ pages: [['sister', '그릇은 깨끗이 씻어 두고 갑니다.\n돌아오면 바로 써야 하니까요.']] }],
  'sera.court': [{ pages: [['sera', '가시는 불빛을 싫어해요!\n막힌 곳이 있으면 부르세요.']] }],
  'p2.maids_clear': [{ pages: [['kael', '(거울에 은빛 갑옷이 스쳤다.\n돌아보니 없다.)']] }],
};
