// Screen text that is not dialogue: tutorial prompts, banners, area names of places not built yet, system lines.
// Shape: docs/v2/DATA_FORMAT.md sections 4 (prompt step) and 7.

export const TEXT = {
  // night labels (the HUD shows them in the corner; banner kind 'night')
  night: { now: '1797 · 오늘 밤', past: '1697 · 그 밤', changed: '오늘 밤이 달라졌다' },

  // chapter strips: banner('area', title, sub)
  chapters: {
    prologue: { title: '서막 — 금 간 종', sub: '붉은 달이 뜨는 밤' },
    ch1: { title: '1장 — 백 년 전의 식탁', sub: '그 밤의 사람들' },
    ch2: { title: '2장 — 안개의 묘지', sub: '열쇠와 이름과 길종' },
    ch3: { title: '3장 — 배웅하는 노래', sub: '배웅의 납골당' },
    end: { title: '달이 한 칸 기울었다', sub: '종소리가 한 겹 더 멀리 닿는다' },
  },

  // place names and one-line subtitles. Built areas already carry `name` (WORLD); the subtitle is ours.
  areas: {
    eshville_now: { name: '에슈빌', sub: '불타는 마을' },
    eshville_past: { name: '에슈빌', sub: '수확을 앞둔 마을' },
    graveyard_now: { name: '안개의 묘지', sub: '안개와 유령' },
    graveyard_past: { name: '안개의 묘지', sub: '묘지기가 사는 묘지' },
    belltower_now: { name: '종탑', sub: '박쥐 떼가 종을 노린다' },
    belltower_past: { name: '종탑', sub: '금 없는 종' },
    ossuary_now: { name: '배웅의 납골당', sub: '백 년 치 관이 쌓인 굴' },
    ossuary_past: { name: '배웅의 납골당', sub: '촛불 켠 예배실' },
  },
  // section labels for the areas WORLD has not built yet (ids are the ones STORY expects — DATA_FORMAT section 12)
  sections: {
    belltower: { stairs: '종탑 계단', top: '종 아래' },
    ossuary: {
      entry: '납골당 어귀', coffins: '관의 복도', wedge: '틈의 방', arena: '곡하는 방',
      lamp: '등불대의 방', riddle: '석관의 방', posts: '종 기둥의 회랑', rest: '문 앞', boss: '맨 안',
    },
  },

  // boss and elite name plates (HudState.boss)
  boss: {
    banshee_queen: { name: '밴시 여왕', sub: '배웅하는 노래' },
    gravekeeper_armor: { name: '무덤지기 갑주', sub: '문을 지키는 빈 갑옷' },
  },

  // ULT: the great blow - its name in the picture as it begins, the notice when the moon is not full yet
  ult: { name: '만월의 종', need: '달이 가득 차야 쓸 수 있습니다.' },

  // death and retry (banner kind 'dead'); the spoken retry lines are DIALOGS['retry.*']
  death: { title: '촛불이 꺼졌다', sub: '종이 울린다. 다시 일어선다', retry: '화면을 누르면 촛불 앞에서 다시 일어선다' },

  // system lines: {name} / {title} are filled by the runner
  system: {
    got: '얻었다 — {name}',
    chronicle: '연대기 — {title}',
    entrusted: '맡겼다 — 묘지 문 열쇠',
    carved: '새겼다 — {name}',
    hung: '걸었다 — 길종',
    dull: '종이 둔하게 울린다',
    notBuilt: '아직 갈 수 없다',
  },

  // SCREENS (11-19): the chronicle book, the bag, the item and chronicle cards, the choice cards and the shop (src/v2/ui/screens.js, cards.js, choice.js)
  screens: {
    close: '닫기',
    pause: { chronicle: '연대기', map: '지도', bag: '가방', moves: '기술' },
    // the page of the buttons (pause panel, 「기술」): what each button does, for the one who is played now. icon = a picture of the pad (atlas); name = the button; say = one or two whole sentences
    moves: {
      title: '조작과 기술',
      kael: {
        left: '채찍과 몸', right: '종과 솜씨',
        L: [
          { icon: 'attack', name: '공격', say: '채찍으로 칩니다. 세 번 이어 누르면 마지막에 넓게 휩쓸고, 공중에서 누르면 아래로 내리칩니다.' },
          { icon: 'attack', name: '공격을 길게', say: '힘을 모았다가 놓으면 멀리 있는 적을 휘감아 끌어옵니다. 큰 적에게는 카엘이 끌려갑니다.' },
          { icon: 'roll', name: '구르기', say: '스틱을 밀면서 누르면 구릅니다. 구르는 동안에는 맞지 않습니다.' },
          { icon: 'guard', name: '구르기를 길게', say: '스틱을 놓고 누르고 있으면 공격을 막습니다. 맞는 순간에 맞추어 누르면 튕겨냅니다.' },
          { icon: 'jump', name: '점프', say: '오래 누를수록 높이 뛰어오릅니다. 높은 턱은 저절로 잡고 오릅니다.' },
          { icon: 'next', name: '다음 적', say: '가까운 적을 저절로 겨눕니다. 누르면 다른 적을 겨눕니다.' },
        ],
        R: [
          { icon: 'bell', name: '종을 짧게', say: '종소리가 둘레의 적을 때리고 밀어냅니다. 숨은 유령이 드러나고 마법사의 주문이 끊깁니다.' },
          { icon: 'bell_long', name: '종을 길게', say: '종 앞에서 누르고 있으면 그 밤과 오늘 밤을 오갑니다. 무릎 꿇은 보스 앞에서는 조종을 울립니다.' },
          { icon: 'burst', name: '필살기 「만월의 종」', say: '적을 때리면 울림이 쌓여 달이 차오릅니다. 가득 찼을 때 누르면 종을 세 번 울려 둘레의 적을 모두 칩니다.' },
          { icon: 'call', name: '솜씨: 세라의 등불', say: '세라를 불러 앞을 비춥니다. 빛 속의 유령은 굳고 다른 적은 비틀거립니다. 쓸 때마다 울림이 한 칸 줄어듭니다.' },
          { icon: 'hook', name: '솜씨: 채찍 걸기', say: '빛나는 고리 가까이에서 누르면 채찍을 걸고 날아갑니다.' },
        ],
      },
      sera: {
        left: '지팡이와 몸', right: '등불',
        L: [
          { icon: 'i_staff', name: '공격', say: '지팡이로 칩니다. 세 번 이어 누르면 넓게 휘두르고, 맞은 유령이 잠시 굳습니다.' },
          { icon: 'roll', name: '구르기', say: '누르면 구릅니다. 구르는 동안에는 맞지 않습니다. 세라는 공격을 막을 수 없습니다.' },
          { icon: 'jump', name: '점프', say: '오래 누를수록 높이 뛰어오릅니다. 높은 턱은 저절로 잡고 오릅니다.' },
          { icon: 'next', name: '다음 적', say: '가까운 적을 저절로 겨눕니다. 누르면 다른 적을 겨눕니다.' },
        ],
        R: [
          { icon: 'i_lantern', name: '솜씨: 등불', say: '발밑에 등불이 켜집니다. 빛 속의 초에 불이 붙고 유령이 굳습니다.' },
          { icon: 'bell', name: '종', say: '종과 필살기는 카엘만 쓸 수 있습니다.' },
        ],
      },
    },
    chronicle: {
      title: '연대기', sub: '알베르토 신부의 연대기', past: '그 밤 · 1697', now: '오늘 밤 · 1797',
      blank: '빈칸', unseen: '오늘 밤에 가 보면 안다', empty: '아직 적힌 것이 없다',
      card: '연대기에 적혔다 — {title}',
    },
    bag: {
      title: '가방', story: '이야기의 물건', use: '쓸 수 있는 물건', empty: '가방이 비어 있다', noUse: '지금은 쓸 물건이 없다', silver: '은화',
      got: '얻었다 — {name}', draught: '성수가 쓰였다 — 촛불 한 자루로 버틴다',
    },
    shop: {
      silver: '가진 은화', again: '한 번 더 누르면 산다', have: '가진 것', lit: '켜져 있다',
      poor: '은화가 모자라다', full: '더 들 수 없다', fullReso: '울림이 이미 가득하다', noBell: '종 조각이 있어야 쓴다', noBlank: '지금은 일러 줄 빈칸이 없다',
      bought: '샀다 — {name}', old: '가게는 새 단추에서 열린다',
    },
    choice: { again: '한 번 더 누르면 정한다' },
    guide: '채울 빈칸: {at}',
    map: {
      title: '지도', sub: '발라키르 골짜기', reach: '종소리가 닿는 곳', here: '지금 여기', goal: '가야 할 곳', bells: '종', mine: '내가 건 종',
      state: { awake: '깨어 있다', asleep: '잠들어 있다', post: '빈 종 기둥' },
      far: '아직 갈 수 없다', unseen: '아직 가 보지 못한 밤이다',
      hint: {
        none: '종을 울려 건너면 그 종이 지도에 깨어난다', nobell: '깨운 종 앞에 서면 다른 종으로 종소리를 타고 간다', pick: '갈 종을 누른다', again: '한 번 더 누르면 종소리를 타고 간다',
        here: '지금 서 있는 종이다', asleep: '아직 깨우지 않은 종이다', post: '종 기둥이 비어 있다. 그 밤에 종을 걸면 깨어난다', shut: '그 길은 아직 닫혀 있다',
        fight: '가까이에 적이 있다', busy: '지금은 갈 수 없다', night: '같은 밤 안에서만 간다. 밤을 건너려면 종을 길게 울린다',
      },
    },
    letters: { title: '종 편지', from: '그 밤의 로테 → 오늘 밤의 엘리제', card: '종 편지가 왔다 — {title}' },
  },

  // tutorial prompts: prompt step → api.prompt({action, label}) + the tip as a small notice.
  // action = an input action of the touch pad (UI_API section 3) or null (no pill, tip only). Button names as on the screen.
  prompts: {
    move: { action: null, label: '이동', tip: '화면 왼쪽을 누른 채 밀면 움직인다' },
    attack: { action: 'attack', label: '공격', tip: '「공격」 — 채찍. 세 번 이으면 넓게 친다' },
    lock: { action: 'lock', label: '다음 적', tip: '가까운 적은 저절로 겨눈다. 「다음 적」으로 바꾼다' },
    roll: { action: 'dash', label: '구르기', tip: '밀면서 「구르기」 — 구르는 동안은 맞지 않는다' },
    guard: { action: 'dash', label: '막기', tip: '서서 「구르기」를 누르고 있으면 막는다' },
    coil: { action: 'attack', label: '휘감기', tip: '「공격」을 길게 — 휘감아 당긴다' },
    jump: { action: 'jump', label: '점프', tip: '「점프」 — 턱은 저절로 잡고 오른다' },
    rest: { action: 'confirm', label: '쉰다', tip: '촛불 앞에서 쉬면 촛불이 모두 다시 켜진다' },
    mark: { action: null, label: '종 무늬', tip: '종 무늬가 있는 것은 그 밤에 바꿀 수 있다' },
    entrust: { action: 'confirm', label: '맡긴다', tip: '그 밤에 맡긴 것은 오늘 밤에 남는다' },
    cross: { action: 'ult', label: '건넘', tip: '종 앞에서 「종」을 길게 — 다른 밤으로 건넌다' },
    wide: { action: 'attack', label: '공격', tip: '셋째 공격은 넓다. 떼를 한 번에 친다' },
    parry: { action: 'dash', label: '튕겨내기', tip: '서서, 맞는 순간 「구르기」 — 튕겨낸다' },
    echo: { action: 'ult', label: '메아리', tip: '「종」을 짧게 누르면 종소리가 적을 밀어내고 숨은 것을 드러냅니다.' },
    burst: { action: 'skill2', label: '필살기', tip: '달이 가득 찼습니다. 「필살기」를 누르면 주위의 적을 모두 칩니다.' },   // ULT: once in a game, the first time the moon is full in a fight (storyhost.js _burstTick)
    carve: { action: 'confirm', label: '새긴다', tip: '종 무늬가 있는 비석에 이름을 새긴다' },
    hook: { action: 'skill1', label: '채찍 걸기', tip: '빛나는 고리 가까이에서 「솜씨」 — 채찍 걸기' },
    roomcross: { action: 'ult', label: '건넘', tip: '방 안의 종 앞에서도 건널 수 있다' },
    aging: { action: null, label: '묵는 표', tip: '돌과 은은 남는다. 쇠는 녹슬고 나무는 삭는다' },
    call: { action: 'skill1', label: '세라', tip: '등불대 가까이에서 「솜씨」 — 세라를 부른다' },
    knellpost: { action: 'attack', label: '공격', tip: '조종을 채찍으로 치면 노래가 깨진다' },
    chase: { action: 'ult', label: '건넘', tip: '여왕이 사라진 종 앞에서 「종」을 길게 — 쫓아 건넌다' },
    chaseback: { action: 'ult', label: '건넘', tip: '여왕이 사라진 그 종에서 오늘 밤으로 돌아간다' },
    knell: { action: 'ult', label: '조종', tip: '무릎 꿇은 여왕 앞에서 「종」을 길게 — 조종' },
    letter: { action: 'confirm', label: '종 편지', tip: '큰 종 앞에서 엘리제에게 종 편지를 청한다' },
  },

  // the ending card of the first release (hud.showEnd): the title, the bell-sound circle growing by one ring (GDD 9.2 cut 8), "to be continued"
  ending: {
    title: '블러드 녹턴', sub: '종소리가 한 겹 더 멀리 닿는다',
    home: '에슈빌', far: ['장미 수녀원', '잠긴 수문'],
    cont: '이야기는 다음 종소리로 이어진다', hint: '화면을 누르면 처음으로 돌아갑니다',
  },

  // the "what keeps for a hundred years" card (shown only where the player chooses what to leave)
  aging: [
    { what: '돌 · 은', after: '그대로 남는다' },
    { what: '쇠', after: '녹슬어 그 자리에서 굳는다' },
    { what: '나무 · 밧줄 · 천', after: '삭아 없어진다' },
  ],

  // camera shots named by the `camera` step (what the game should show; all in the game view, no video)
  shots: {
    moon_bell: 'slow rise from the burning roofs to the red moon and the church bell tower (cut 1)',
    bell_crack: 'close on the bell as the bats hit it; a bright crack runs across (cut 2)',
    fall: 'the floor gives way; hero and Elise fall into the light of the crack; a silver shooting star over the mountains (cut 2)',
    wake_past: 'low angle at the foot of the tower in warm candle light, Lotte looking down at the hero (cut 3)',
    table: 'the tavern table: three bowls, one empty chair, Edmund facing the hero (cut 4)',
    knot: 'close on the whip end as the bell shard is tied on (cut 4)',
    beside: 'two people talking, seen from the side so that the hero does not hide the one he speaks to',
    years: 'the hundred years in three seconds: same camera, the dressing of the twin area fades over (cut 5, reused)',
    banshee_song: 'the queen rises behind the four bell posts; the song is visible as rings in the mist (cut 6)',
    two_keepers: 'Lotte and Elise on either side of the bell rope (cut 7)',
    ring_widen: 'pull up to the valley map: the bell-sound circle grows one ring; the convent and the sluice appear (cut 8)',
    inn_window: 'the lit window of the inn, close: a crow feather lies on its sill (the last line of the chapter)',
  },

  // music ids used by the `music` step (areas carry their own id: village_burning · village_past · graveyard_mist)
  music: {
    quiet: 'no music, wind and the bell only',
    table_warm: 'v1 inn theme, soft (the tavern table)',
    ossuary_now: 'v1 stage theme for the ossuary tonight',
    ossuary_past: 'v1 village / chapel theme for the ossuary that night',
    boss_banshee: 'v1 boss theme (one track for the banshee queen)',
    dawn_bell: 'v1 ending bell motif, short',
  },
};
