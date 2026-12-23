// Story data - the map of the valley of Balakir and the bell letters (docs/v2/DATA_FORMAT.md 13, docs/v2/UI_API.md 10.6).
// Plain data. The screen (src/v2/ui/mapview.js) draws it; the model (src/v2/ui/model.js map()) reads the story's state against it.
//   Places are points of the picture (x to the right, y down); the great bell of Eshville is (0, 0) and the reach of the bells are rings round it.
//   seen: conditions per night - he has been there in that night.            open: until these hold the place is not on the sheet at all
//   far: named, never entered in this chapter
export const MAP = {
  rings: [250, 370],
  areas: { eshville: 'eshville', belltower: 'eshville', graveyard: 'graveyard', ossuary: 'ossuary' },   // area without its night -> place
  places: [
    { id: 'eshville', name: '에슈빌', x: 0, y: 0, art: 'town', seen: { now: [], past: ['done:ev_past_wake'] } },
    { id: 'graveyard', name: '안개의 묘지', x: 160, y: 10, art: 'graves', seen: { now: ['done:ev_graveyard_enter'], past: ['past_gate_open'] } },
    { id: 'ossuary', name: '배웅의 납골당', x: 232, y: -30, art: 'crypt', open: ['gate_open'], seen: { now: ['done:ev_oss_enter'], past: ['done:ev_oss_past_first'] } },
    { id: 'convent', name: '장미 수녀원', x: 250, y: -120, art: 'abbey', ring: 1, far: true },
    { id: 'sluice', name: '잠긴 수문', x: 120, y: 165, art: 'sluice', ring: 1, far: true },
  ],
  roads: [['eshville', 'graveyard'], ['graveyard', 'ossuary'], ['graveyard', 'convent'], ['eshville', 'sluice']],
  bells: [
    // spot = the interact id of the bell in its area · spawn = the spawn a journey ends at · awake = conditions, both nights
    { id: 'big_bell', name: '성당의 큰 종', place: 'eshville', spot: 'big_bell', spawn: 'bell', awake: ['crossed'] },
    // post: until then nobody knows of it; from then on an empty post, until he hangs his bell there
    { id: 'road_bell', name: '납골당 앞 길종', place: 'graveyard', spot: 'road_bell', spawn: 'from_ossuary', awake: ['bell_hung'], post: ['gate_open'], mine: true, reach: { now: ['gate_open'], past: ['past_gate_open'] } },
  ],
  // where the story wants him: objective -> the place, the night it is in (and the bell when it is one)
  goals: {
    follow_bell: ['eshville', 'now'], to_square: ['eshville', 'now'], to_church: ['eshville', 'now'], climb_tower: ['eshville', 'now'], guard_elise: ['eshville', 'now'],
    find_key: ['eshville', 'past'], meet_edmund: ['eshville', 'past'], show_shard: ['eshville', 'past'], ring_big_bell: ['eshville', 'past', 'big_bell'],
    to_smithy_now: ['eshville', 'now'], open_gate: ['graveyard', 'now'], find_ossuary: ['ossuary', 'now'],
    to_past_graves: ['graveyard', 'past'], carve_names: ['graveyard', 'past'], to_deep: ['graveyard', 'past'], to_post: ['graveyard', 'past', 'road_bell'], hang_bell: ['graveyard', 'past', 'road_bell'],
    enter_ossuary: ['ossuary', 'now'], follow_song: ['ossuary', 'now'], hang_knells: ['ossuary', 'past'], face_queen: ['ossuary', 'now'], fight_queen: ['ossuary', 'now'],
    chase_queen: ['ossuary', 'past'], drive_queen: ['ossuary', 'past'], back_queen: ['ossuary', 'now'], send_queen: ['ossuary', 'now'],
    wake_elise: ['ossuary', 'past'], to_lotte: ['eshville', 'past'], go_home: ['eshville', 'past', 'big_bell'],
  },
};

// The bell letters: what the two bell keepers told each other through the great bell. Given by Elise after the ending (step ['letter', id]);
// got = state.seen['letter:' + id]. Read again on the map's side column.
export const LETTERS = [
  { id: 'bells', title: '종에서 종으로', text: '깨운 종 앞에 서면 다른 종까지 종소리가 실어다 준다.' },
  { id: 'convent', title: '수녀원 가는 다리', text: '수녀원 가는 다리가 그 밤엔 성했다.' },
];
