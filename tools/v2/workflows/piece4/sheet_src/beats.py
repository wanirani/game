# (id, min, on·cond, where, who, what, [flags], ko lines or None)
B=[]
def b(id,mn,on,where,who,what,flags=(),ko=None): B.append((id,mn,on,where,who,what,list(flags),(ko or '').strip()))
G='`done:ev4_inn_night_1`'
b('ev6_open','210','`area.enter` `{ area: \'eshville_now\' }` · `inn_night_1`, `!p4_open`','the inn door, tonight','Alberto, the hunter','strip `ch5`; before a word: seven far anvil strokes, a pause, seven again; Alberto stands there with the open book (put down for the scene); chronicle `chained_smith` (its upper half, the written line); objective `see_hadwin`; save',['p4_open'],'''
알베르토 신부: 들리는가. 모루 소리일세.｜일곱 번 치고 한 번 쉬네.
알베르토 신부: 십 년 전에 불탄 요새일세.｜새벽 서약 기사단이 지키던 곳이지.
알베르토 신부: 여기 한 줄이 있네.｜백 년 전 오늘 밤 일이야.
알베르토 신부: 「대장장이 하드윈, 요새에서｜불타는 사슬에 끌려감.」
카엘: (선불이라던 그 대장장이다.)
알베르토 신부: 적힌 줄은 누구도 못 지우네.｜비어 있는 건 까닭뿐일세.''')
b('ev6_open_card','210','`card.closed` `{ id: \'r2\' }` · `!p4_open`','inn','—','objective `leave_inn`')
b('ev6_waits','any','`area.enter` · `inn_night_1`, `!p4_open`, `!area:eshville_now` · not once','wherever he saved','—','toast `anvil_far`; objective `leave_inn`')
b('ev6_pot','212','`interact` `{ event: \'shop.smithy\' }` · `era:now`, `p4_open`, `!pot_given`','the forge, tonight','Hadwin, the hunter','gives `ember_pot`; close picture: a worn stamp on the lid, coals through the slits; objective `to_west`; the west gate opens; save',['pot_given'],'''
카엘: 요새로 갑니다.
하드윈: …가신 날은 다들 아오.｜어디로 가셨는지를 모를 뿐이오.
하드윈: 이걸 가져가시오. 불씨통이오.｜할아버지 때부터 안 꺼뜨렸소.
카엘: 왜 지키십니까.
하드윈: 까닭은 나도 모르오.｜꺼뜨리지 말라는 것만 아오.''')
b('ev6_pot_talk','any','`talk` `{ talk: \'hadwin.smithy.now\' }` · `p4_open`, `!pot_given`','the forge, tonight','—','who speaks to the man and not to the door: runs `ev6_pot`')
b('ev6_smithy_wait','any','`interact` `{ event: \'shop.smithy\' }` · `era:now`, `pot_given`, `!bran_joined` · not once','the forge, tonight','Hadwin','one plain line, until the hammer comes home (at his person the same line: §8.3)',(),'''
하드윈: …불은 보고 있소. 다녀오시오.''')
b('ev6_talk_elise','any','`talk` `{ talk: \'elise.promise\' }` · `p4_open`, `!bran_joined`','Eshville tonight','Elise','the bell\'s letter `ditch` (list of the map)',(),'''
엘리제: 종 편지요, 아저씨!｜로테 언니가 그러는데요,
엘리제: 요새는 그 밤에도 탄 자리래요.｜돌만 남아 있대요.''')
b('ev6_talk_alberto','any','`talk` `{ talk: \'alberto.church\' }` · `p4_open`, `!bran_joined`','the church','Alberto','one look away',(),'''
알베르토 신부: 십 년 전 그들이 무너졌을 때,｜나는… 아무것도 하지 못했네.''')
b('ev6_son_order','any','`talk` `{ talk: \'smith_son.smithy\' }` · `p4_open`, `!whip_left`','the forge, 1697','the smith\'s son','the grip errand of chapter 4, taken by the son (Hadwin I is at the fort from `p4_open` on), before or after the chain; toast `order_left` (exists)',['whip_left'],'''
하드윈의 아들: 아버지는 요새에 불려 가셨습니다.
하드윈의 아들: 채찍 손잡이에 감을 쇠라고요?｜기름에 재워 두겠습니다.''')
b('ev6_road','213','`area.enter` `{ area: \'west_now\' }` · `!done:ev6_road`','the fog road','the hunter (inner)','area banner; the road ends in a wall of violet fog; lesson `fog_part`; objective `to_ranch`',(),'''
카엘: (안개가 길을 먹었다.｜등불 없이는 못 지나간다.)''')
b('ev6_fog','214','`play.light` `{ kind: \'fog\', group: \'road\' }`','the fog road','Sera','a room of clear air opens round her light; bones stand up in it; wakes `road_bones`',(),'''
세라: 제 뒤로 오세요.｜빛이 닿는 데까지는 길이에요!''')
b('ev6_road_ghosts','216','`trigger` `{ event: \'road.ghosts\' }`','the second bank of fog','—','they circle outside the light and come in one by one; wakes `road_ghosts`')
b('ev6_greta','218','`section.enter` `{ id: \'ranch\' }` · `era:now`','the burnt ranch','Greta, the hunter','iron groans far off, once every breath (Bran\'s gate); objective `to_fort`; save',(),'''
그레타: 거기 서. 산 사람이야?
카엘: 살아 있습니다.
그레타: 그럼 됐어. 그레타야, 여기 주인.｜저녁까지는 지붕도 있었어.
그레타: 수염 난 덩치 하나가 요새로 갔어.｜방패 하나 메고.
그레타: 십 년 전엔 울면서 나왔는데,｜오늘은 제 발로 들어가데.''')
b('ev6_chain_first','219.5','`trigger` `{ event: \'ranch.chain\' }`','the ranch yard','—','a chain whistles before he is seen; a red line on the ground; lesson `chain_hook`; wakes `ranch_chain`')
b('ev6_chain_clear','220.5','`group.clear` `{ group: \'ranch_chain\' }`','the ranch yard','Greta','the slope is free',(),'''
그레타: 백작네 대장장이야.｜한 놈이면 둘도 온다. 조심해.''')
b('ev6_ditch','221.5','`trigger` `{ event: \'yard.ditch\' }` · `era:now`, `!slab_over`','the fort yard, near side','the hunter (inner)','*film* `ditch_gap`; objective `yard_to_past`; save',(),'''
카엘: (다리가 탔다. 뛰기엔 넓다.｜걸 고리도 없다.)''')
b('ev6_osvin','222','`section.enter` `{ id: \'yard\' }` · `era:past`, `!slab_over`','the fort yard, 1697','Osvin, the hunter','one lamp in a yard built for forty; objective `save_cart`',(),'''
오스빈: 성에서 왔으면 돌아가게.｜벽 쌓는 중일세.
카엘: 성에서 온 사람이 아닙니다.｜…혼자 쌓으십니까.
오스빈: 혼자 남았으니까. 오스빈일세.
오스빈: 십 년 전에 다 탔네.｜사람도, 나무다리도.
오스빈: 다릿돌 실은 수레가 목장에 섰네.｜죽은 것들이 에워쌌네.''')
b('ev6_cart','223','`trigger` `{ event: \'cart.near\' }` · `era:past`, `done:ev6_osvin`, `!slab_over`','the ranch, 1697','the carter','honey lamps, horses pull at their ropes; wakes `cart_corpses`',(),'''
수레꾼: 여기요! 말이 겁을 먹었습니다!''')
b('ev6_cart_clear','225','`group.clear` `{ group: \'cart_corpses\' }`','the ranch, 1697','the carter','the cart rolls up the slope behind the cut; objective `back_to_osvin`',(),'''
수레꾼: 살았습니다. 돌은 올려다 두지요.｜영감님이 기다리십니다.''')
b('ev6_slab_ready','226','`trigger` `{ event: \'slab.near\' }` · `done:ev6_cart_clear`, `!slab_over`','the ditch, 1697','Osvin','lesson `lean`; objective `lean_slab`',(),'''
오스빈: 나무로 놓은 건 다 탔네.｜이번엔 돌로 하세.
오스빈: 등을 대게.｜버티는 건 등이 하는 걸세.''')
b('ev6_slab','226.6','`play.lean` `{ id: \'slab\' }`','the ditch, 1697','Osvin, the hunter','the slab drops home: thud, dust; toast `slab_home`; chronicle `ditch_stone`; objective `yard_back`; save',['slab_over'],'''
오스빈: 됐네. 이건 백 년도 가겠어.
오스빈: 새벽이 오지 않는 밤은 없다.
카엘: ….
오스빈: …됐네. 답하는 사람 없은 지｜십 년일세.''')
b('ev6_yard_now','228','`section.enter` `{ id: \'yard\' }` · `era:now`, `slab_over`','the fort yard, tonight','—','banner `slab_changed`; two whistles in the smoke; wakes `yard_smiths`; objective `to_forge`')
b('ev6_yard_clear','230.5','`group.clear` `{ group: \'yard_smiths\' }`','the fort yard, tonight','—','the wall beside the stair lights up under the falling ash (the letter); save')
b('ev6_wall_letter','230.6','`interact` `{ event: \'sign.wall\' }`','the fort wall','the wall','chronicle `last_watch`',(),'''
글씨: 사신이 온다. 요새는 불탔고｜단장님은 끌려가셨다.
글씨: 살아남은 종자 브란을 샛길로 보냈다.｜녀석은 울면서 싫다고 했다.
글씨: 부디 녀석이 자라서 새벽을 보기를.｜로렌, 마커스, 그리고 형제들.''')
b('ev6_forge_enter','231','`area.enter` `{ area: \'forge_now\' }` · `!done:ev6_forge_enter`','the stair down','—','area banner; the seven strokes are near now: dust jumps from the beams with each')
b('ev6_rolf','232','`trigger` `{ event: \'post.rolf\' }` · `!seat_stone`','당번방','the hunter (inner)','he turns his head first; the iron is black; lesson `iron_glow`; wakes `post_rolf`',(),'''
카엘: (안에 아무도 없다.｜불씨만 갑옷을 입고 서 있다.)''')
b('ev6_rolf_up','233.5','`play.backToPost` `{ id: \'rolf\' }`','당번방','the hunter (inner)','he kneels, rises, goes back to his post, faces the wall again and lets him pass',(),'''
카엘: (다시 일어나 제자리로 간다.｜막는 게 아니다. 지키는 거다.)''')
b('ev6_roster','234','`interact` `{ event: \'sign.roster\' }`','the roster stone','the stone, the hunter (inner)','seven silver plates; chronicle `dawn_order`',(),'''
글씨: 당번. 당번방에 롤프,｜저울방에 이안과 디트.
글씨: 난간에 베른,｜불길 회랑에 로렌과 마커스.
글씨: 샛문에 브란.
카엘: (일곱 자리다.｜…모루도 일곱 번 친다.)''')
b('ev6_roster_again','any','`interact` `{ event: \'sign.roster\' }` · `done:ev6_roster` · not once','the roster stone','the stone','the small line under each name; a relieved brother\'s plate shows its blank side',(),'''
글씨: 롤프. 졸면 노래를 부른다.
글씨: 이안. 동생보다 일각 먼저 온다.｜디트. 형보다 늦게 간 적이 없다.
글씨: 베른. 불을 재우는 법을 안다.｜로렌. 늘 먼저 뛴다.
글씨: 마커스. 꼬마를 업고 다닌다.｜브란. 가장 어리다.''')
b('ev6_still_near','234.2','`trigger` `{ event: \'fire.still\' }` · `!hall_thaw`','the door from 당번방 up to 위층','the hunter (inner)','fire stands in the door, red and still like glass; lesson `still_fire`',(),'''
카엘: (불이 멈춰 있다. 수녀원의｜그 식탁과 같은 빛이다.)''')
b('ev6_thaw','234.6','`play.thaw` `{ id: \'r1\' }`','the door from 당번방 up to 위층','—','the flame moves on, burns down and is out; toast `thawed`; objective `find_groan`',['hall_thaw'])
b('ev6_hub','235','`section.enter` `{ id: \'hub\' }` · `era:now`, `!done:ev6_hub`','위층, west','the hunter (inner)','*film* `captain_anvil`; the floor to the east has fallen in; the falling grates groan with the iron; save',(),'''
카엘: (저 사람이 치는 소리였다.)''')
b('ev6_gate','236','`section.enter` `{ id: \'sidegate\' }` · `era:now`, `!seat_stone`, `!done:ev6_gate`','샛문','Bran, the hunter','*film* `gate_held_up`; objective `guard_bran`; wakes `gate_rush`',(),'''
브란: 지나가시오. 오래는 못 버티오.
카엘: 함께 나가십시오.
브란: 놓으면 또 밖이오.｜십 년 전에도 밖이었소.
브란: 새벽 서약의 마지막 기사,｜브란이오.
카엘: 카엘 발크레인입니다.｜…뒤에서 옵니다.''')
b('ev6_gate_clear','238.5','`group.clear` `{ group: \'gate_rush\' }`','샛문','Bran, the hunter (inner)','he growls the oath against the weight; objective `gate_to_past`; save',(),'''
브란: 새벽이 오지 않는 밤은 없다.
브란: 오지 않는다면, 우리가 가져간다.
카엘: (뒷줄이 있었다.)
브란: 받칠 돌 하나만 있으면….｜여긴 맨바닥이오.''')
b('ev6_side_past','240','`section.enter` `{ id: \'sidegate\' }` · `era:past`, `done:ev6_gate_clear`, `!seat_stone`','샛문, 1697','Osvin','a new gate, a squared stone beside it; wakes `side_dead`',(),'''
오스빈: 자네로군. 이 문이 자꾸 내려앉네.｜돌은 다듬어 뒀는데,
오스빈: 오늘 밤은 죽은 것들이｜쉴 틈을 안 주는군.''')
b('ev6_side_clear','241','`group.clear` `{ group: \'side_dead\' }`','샛문, 1697','—','the stone wears a bell mark; objective `lean_seat`')
b('ev6_seat','241.5','`play.lean` `{ id: \'seat\' }`','샛문, 1697','Osvin, the hunter','the stone goes home under the gate; toast `seat_home`; chronicle `side_gate_stone`; objective `to_smith_past`; save',['seat_stone'],'''
오스빈: 이만하면 앉아도 되겠네.｜버티는 놈도 앉을 데는 있어야지.
카엘: …누가 앉아도 편하겠습니다.
오스빈: 그럼 됐네. 아래로 가 보세.｜대장장이가 와 있네.''')
b('ev6_stair','242','`trigger` `{ event: \'stair.down\' }` · `era:past`, `seat_stone`','the great stair, 1697','—','an armour of the castle stands on the landing; wakes `stair_armor`')
b('ev6_smith','243.5','`section.enter` `{ id: \'furnace\' }` · `era:past`, `seat_stone`, `!clasp_set`','the great forge, 1697','Hadwin I, Osvin','the forge at full work, his own new fire-pot on the hearth (the stamp on its lid is sharp); *film* `collar_told`; lesson `white_heat`; objective `beat_clasp`',(),'''
하드윈 1세: 허, 여기까지 오셨소?｜열쇠는 아들놈이 마저 식히오.
오스빈: 단장들이 물려 입는 갑옷일세.｜안에서는 못 여는 물건이지.
오스빈: 십 년 전 형제가 그 안에서 탔네.｜나는 밖에서도 못 열었고.
하드윈 1세: 앞에서 세게 치면 열리게 하겠소.
하드윈 1세: 쇠는 달았을 때 치는 거요.｜자, 망치를 드시오.''')
b('ev6_heat_1','244','`play.heat` `{ id: \'clasp\', n: 1 }`','the anvil, 1697','Hadwin I','white sparks to the roof; wakes `forge_dead`',(),'''
하드윈 1세: 하나! 허, 제법이시오.''')
b('ev6_clasp','246','`play.heat` `{ id: \'clasp\', n: 3 }`','the anvil, 1697','Hadwin I, Osvin','a square clasp sits in the collar, white, then dark; toast `clasp_home`; chronicle `captain_collar`; objective `hub_back`; save',['clasp_set'],'''
하드윈 1세: 셋! 이제 다시는｜안에 갇히지 않소.
오스빈: 기름은 내가 치겠네.｜단장마다 물려주라고 적어 두지.
하드윈 1세: 손이 좋소. 대장장이 하시겠소?｜선불이오, 허!''')
b('ev6_back_2','246.8','`section.enter` `{ id: \'hub\' }` · `era:now`, `clasp_set`, `!bran_free`','위층, west','—','the iron does not groan any more, the grates in the passage hang still for good; banner `gate_changed`; objective `see_bran`; save')
b('ev6_bran_seat','247','`section.enter` `{ id: \'sidegate\' }` · `era:now`, `seat_stone`, `clasp_set`, `!bran_free`','샛문, tonight','Bran, the hunter','the gate rests on the stone and he SITS on it; shot `bran_sits`; `caller` sera+bran, `callLevel` 1 bran (hers stays); four skeletons come out of the coal passage; lesson `bran_call`: one touch, he lands, all four fall; wakes `coal_bones`; objective `relieve_rolf`; save',['bran_free'],'''
브란: 누구시오. …처음 뵙겠소. 브란이오.
카엘: 카엘 발크레인입니다.
카엘: (두 번째 인사다.)
브란: 종자 때부터 여기가 내 자리였소.｜이 돌 덕에 문이 안 내려앉소.
브란: 누가 놓았는지, 고마운 양반이오.
카엘: 아래에 단장님이 계십니다.
브란: …아오. 혼자라 자리를 못 비웠소.｜이제 둘이니 교대부터 하겠소.''')
b('ev6_rolf_2','249','`trigger` `{ event: \'post.rolf\' }` · `bran_free`, `!rolf_sent`','당번방','—','lesson `relief`; wakes `rolf_again`')
b('ev6_relief_rolf','250','`play.relief` `{ id: \'rolf\' }`','당번방','Bran','a long breath before the word; shot `plate_turns`: the armour stands empty, one silver plate turns; the anvil: SIX strokes; he takes the key from its belt: the door of 저울방 is open; toast `plate_one`; objective `to_scale`; save',['rolf_sent'],'''
브란: ….
브란: 롤프. …교대요.
브란: …여섯 번. 단장님이 세고 계시오.
브란: 저울방 열쇠요.｜롤프가 늘 챙겼소.''')
b('ev6_scale','252','`section.enter` `{ id: \'scale\' }` · `era:now`, `!done:ev6_scale`','저울방','Bran\'s voice','two sun plates, a door on two chains; the brothers stand back to back; wakes `post_twins`',(),'''
브란: 이안과 디트의 자리요.｜둘은 늘 등을 맞대고 섰소.''')
b('ev6_relief_ian','253.5','`play.relief` `{ id: \'ian\' }`','저울방','Bran','plate; five strokes',['ian_sent'],'''
브란: 이안. 저울은 내가 보겠소. 교대요.''')
b('ev6_relief_dit','254','`play.relief` `{ id: \'dit\' }`','저울방','Bran','plate; one stroke less',['dit_sent'],'''
브란: 디트. 형을 따라가시오. 교대요.''')
b('ev6_scale_clear','254.5','`group.clear` `{ group: \'post_twins\' }`','저울방','—','the west plate glows; lesson `sun_mark`; objective `hold_plates`')
b('ev6_scale_door','256','`play.plates` `{ id: \'scale\' }`','저울방','Bran','both held one second: the chains run, the door latches open for good; objective `to_rail`; save',['scale_open'],'''
브란: 혼자서는 못 여는 문이오.｜…오랜만에 여는구려.''')
b('ev6_rail','257','`section.enter` `{ id: \'rail\' }` · `era:now`, `!done:ev6_rail`','위층, east','the hunter (inner)','the corridor\'s mouth: fire without a pause, a red still chain on the bellows; wakes `post_bern`',(),'''
카엘: (불이 숨을 쉬지 않는다.｜지나갈 틈이 없다.)''')
b('ev6_relief_bern','259','`play.relief` `{ id: \'bern\' }`','위층, east','Bran, the hunter (inner)','plate; THREE strokes; shot `bell_below`: one look down the plate to the bell in 위층; objective `chain_to_past`; save',['bern_sent'],'''
브란: 베른. 불은 이제 내가 보오. 교대요.
브란: 저 붉은 사슬이 풀무를 붙들었소.｜오늘 밤에는 아무도 못 끊소.
카엘: (그 밤에는 끊을 사람이 있다.)''')
b('ev6_chain_talk','260.5','`section.enter` `{ id: \'furnace\' }` · `era:past`, `clasp_set`, `bern_sent`, `!chain_cut`','the great forge, 1697','Hadwin I, the hunter','the count\'s chain hangs from the bell to the furnace; the bell covers his warning; objective `guard_smith`; wakes `chain_waves`',(),'''
하드윈 1세: 성에서 이으라는 사슬이 이거요.｜종을 묶어 둔 사슬이더구려.
하드윈 1세: 쇠를 이런 데 쓰라고｜배우진 않았소. 끊을 거요.
카엘: 그 사슬을 치시면….
하드윈 1세: …뭐라고 했소? 종이 울려서.
하드윈 1세: 얼굴에 다 쓰여 있소.｜그래도 쇠는 식기 전에 치는 거요.
하드윈 1세: 세 번이면 되오.｜세 번만 막아 주시오.''')
b('ev6_stroke_1','262.5','`play.stroke` `{ id: \'chain\', n: 1 }` · not once','the great forge, 1697','Hadwin I','the first link opens a hand wide',(),'''
하드윈 1세: 하나!''')
b('ev6_stroke_2','263.8','`play.stroke` `{ id: \'chain\', n: 2 }` · not once','the great forge, 1697','Hadwin I','the furnace behind him draws breath',(),'''
하드윈 1세: 둘! 하나 남았소!''')
b('ev6_chain','265','`play.stroke` `{ id: \'chain\', n: 3 }`','the great forge, 1697','Hadwin I, the hunter','*film* `chain_takes`: the count\'s chain falls, a burning one comes out of the furnace and has his waist; `hold` : the player\'s 「공격」 is the whip round his wrist, both slide, Osvin grips the hunter\'s belt; the hammer flies; the lines turn by themselves (§10.4); after 「그 불은….」 the bell strikes, the button becomes the fire-pot; lesson `let_go`; the last step runs `ev6_let_go`',[],'''
하드윈 1세: 놓으시오. 셋 다 가오!
하드윈 1세: 손자가 생기거든 전해 주시오.｜불 꺼뜨리지 말라고.
카엘: 그 불은….''')
b('ev6_let_go','266','run by `ev6_chain`','the great forge, 1697','Hadwin I, Osvin, the hunter','*film* `ember_shown`: the sound goes out; the lid opens; he sees his own stamp worn smooth and the coals alive, while his own new pot stands sharp on the hearth behind him; he laughs and is gone; gives `old_hammer`; chronicle `chained_smith`; objective `carry_hammer`; no music until the next bell; save',['chain_cut'],'''
하드윈 1세: 허. …농이 아니었구려.
오스빈: …망치만 남았군.
카엘: 제가 전하겠습니다.''')
b('ev6_breathes','268','`section.enter` `{ id: \'hub\' }` · `era:now`, `chain_cut`, `bran_free`, `bern_sent`','위층, west','—','banner `fire_changed`; the cut chain\'s end hangs over the fallen floor: a whip ring; wakes `gap_bats`; objective `swing_gap`; save')
b('ev6_loan','270','`section.enter` `{ id: \'rail\' }` · `era:now`, `chain_cut`, `bran_free`, `bern_sent`, `!hammer_lent`','위층, east','Bran, the hunter','he lends `old_hammer`; shot `hammer_passed`; with `can:playAs.bran`: `playAs` bran, banner `play_bran`, lesson `bran_guard`, objective `walk_fire`; without it (cut version, §12): lesson `sun_mark` again, objective `walk_fire_cut`; save',['hammer_lent'],'''
브란: 칼은 두고 왔소.｜형제를 벨 수는 없었소.
카엘: 이걸 쓰십시오. 빌려드리는 겁니다.｜임자가 있습니다.
브란: 그럼 살아서 돌려줘야겠소.
브란: 십 년 전에 달아난 길이오.｜이번엔 앞으로 가겠소.''')
b('ev6_voice_1','271','`trigger` `{ event: \'fire.voice1\' }`','불길 회랑 — Bran','a voice in the fire','that night comes backwards; five skeletons in a row; lesson `bran_ram`; wakes `corridor_bones`',(),'''
불 속의 목소리: 뒤돌아보지 마라, 꼬마야!''')
b('ev6_loren','272','`trigger` `{ event: \'post.loren\' }`','불길 회랑 — Bran','Bran','he charges: shield against shield, met and thrown back; lesson `bran_push`; wakes `post_loren`',(),'''
브란: 로렌. 뛰어드는 버릇은 여전하구려.''')
b('ev6_relief_loren','273','`play.relief` `{ id: \'loren\' }`','불길 회랑 — Bran','Bran','plate; two strokes',['loren_sent'],'''
브란: 로렌. 이번엔 내가 남겠소. 교대요.''')
b('ev6_markus','274','`trigger` `{ event: \'post.markus\' }`','불길 회랑 — Bran','voices in the fire','wakes `post_markus`',(),'''
어린 브란: 싫습니다! 저도 남겠습니다!''')
b('ev6_relief_markus','275','`play.relief` `{ id: \'markus\' }`','불길 회랑 — Bran','a voice in the fire, Bran','the fire is quite calm for this one line; plate; ONE stroke',['markus_sent'],'''
불 속의 목소리: 교대다. 가서 자라.
브란: ….
브란: 마커스. 푹 자고 왔소. …교대요.''')
b('ev6_dawn','275.3','`trigger` `{ event: \'fire.last\' }` · `can:playAs.bran`, `markus_sent`','불길 회랑 — Bran','—','the last fire does not stop; it lights a ray a second on his shield; burnt skeletons stand in it; lesson `dawn_wall`: the six shields drive the fire home; wakes `fire_bones`')
b('ev6_corridor_end','275.9','`trigger` `{ event: \'fire.end\' }` · `markus_sent`','the end of the corridor','Bran, the hunter','he shuts the valve with the hammer: the corridor goes dark and is only a corridor; `playAs` kael; objective `to_cool`; save',['corridor_out'],'''
카엘: …저도 들었습니다. 그 목소리.
브란: 마커스요. 늘 나를 먼저 재웠소.
카엘: …이제 한 번만 칩니다.
브란: 그건 내 몫이오.''')
b('ev6_cool','276','`section.enter` `{ id: \'cooling\' }` · `era:now`, `!done:ev6_cool`','식힘방','Rook, the hunter, Bran','candle and shop; the two at the last door; objective `to_captain`; save',(),'''
로크: 헤헤. 불난 집이라 자리가 났습죠.｜은화는 안 탑니다요, 나리.
카엘: 목가리개는 밖에서 열립니다.｜앞에서 받아야 합니다.
브란: 받는 건 내가 하겠소.''')
b('ev6_cool_door','277','`play.ally` `{ id: \'cool_door\' }`','식힘방','—','called onto the half sun he lifts the fallen door; it stays: the way up to 위층; toast `door_up`',['cool_open'])
b('ev6_captain','278','`section.enter` `{ id: \'furnace\' }` · `era:now`, `corridor_out`, `!gareth_knelt`','용광로의 닻','Gareth, Bran, the hunter','*film* `last_stroke` (once): Bran walks in and the hammer stops in the air; plate 「가레스」; lesson `clasp`; objective `open_collar`; wakes `captain`; music `boss_captain`',(),'''
가레스: 일곱을 셌다.｜하나가 늘 비더군.
가레스: 브란… 종자 꼬마로군. 새벽 서약은｜죽었다. 나는 이제 백작의 창이다.
브란: 교대하러 왔습니다, 단장님.''')
b('ev6_clasp_open','279.5','`play.clasp` `{ id: \'gareth\', n: 1 }`','the arena','Bran','the first time only',(),'''
브란: 열렸소! 지금이오!''')
b('ev6_captain_2','282','`boss.phase` `{ boss: \'gareth\', phase: 2 }`','the arena','Gareth','the still furnace wakes; the rim of the floor burns',(),'''
가레스: 물러서지 않는구나.｜…누구에게 배웠느냐.''')
b('ev6_handover','285','`boss.phase` `{ boss: \'gareth\', phase: 3 }` · `can:playAs.bran`','the arena','Bran','the hunter lies under the falling axe: a shield is there; shot `shield_under`; `playAs` bran; banner `play_bran_boss`; lesson `bran_push`; objective `bran_captain`',(),'''
브란: 카엘 공, 물러나 쉬시오.｜여긴 내 근무요.''')
b('ev6_handover_cut','any','`boss.phase` `{ boss: \'gareth\', phase: 3 }` · `!can:playAs.bran`','the arena','Bran','the cut version only (§12): the same shot `shield_under`; the player stays the hunter; objective `open_collar` stays',(),'''
브란: 카엘 공, 내 뒤에 서시오.｜돌진은 내가 받겠소.''')
b('ev6_gareth_kneel','287','`boss.phase` `{ boss: \'gareth\', phase: \'kneel\' }`','the arena','Gareth, Bran','*film* `bare_face`: Bran lifts the horned helm off with both hands; an old scarred face; `playAs` kael; objective `send_captain`',['gareth_knelt'],'''
가레스: …샛길로 보내라 했더니.｜왜 돌아왔느냐.
브란: 교대하러 왔다고 했습니다.
가레스: 울보 종자가… 많이 컸구나.
가레스: 무릎을 꿇으면 다 산다기에 꿇었다.｜…백작은 약속을 어겼다.
브란: 새벽이 오지 않는 밤은 없다.
가레스: 오지 않는다면… 우리가….''')
b('ev6_gareth_sent','288','`boss.phase` `{ boss: \'gareth\', phase: \'sent\' }`','the arena','Gareth, Bran','*film* `captain_rests`: the fire goes out from the feet up; chronicle `captain_gareth`; objective `anchor_to_past`; save',['gareth_sent'],'''
브란: 단장님. …교대입니다.
가레스: 크윽… 서약을… 새벽의 서약을…｜잊지 마라…
브란: 잊지 않겠습니다, 단장님.
브란: 이번엔… 제가｜새벽을 가져오겠습니다.''')
b('ev6_retry','any','`hero.respawn` · `done:ev6_captain`, `!gareth_knelt` · not once','식힘방','Bran','one line, then he is back in the arena within 12 s',(),'''
브란: 일어나시오. 문은 열려 있소.''')
b('ev6_anchor_dull','any','`interact` `{ event: \'anchor.forge\' }` · `!gareth_sent` · not once','the anchor bell, both nights','—','a dull stroke that does not ring; toast `anchor_mute` (exists)')
b('ev6_anchor_wait','any','`interact` `{ event: \'anchor.forge\' }` · `era:past`, `gareth_sent`, `!osvin_rung` · not once','the anchor bell, 1697','—','toast `bell_unfinished`')
b('ev6_anchor_cross','288.3','`interact` `{ event: \'anchor.forge\' }` · `era:now`, `gareth_sent`, `!osvin_rung` · not once','the anchor bell, tonight','—','toast `anchor_mute` (exists); `bellCross`')
b('ev6_anchor_past','288.6','`section.enter` `{ id: \'furnace\' }` · `era:past`, `gareth_sent`, `!osvin_rung`','the anchor bell, 1697','Osvin, the hunter','he stands alone at the rope; objective `hold_door`; wakes `door_dead`',(),'''
오스빈: 대장장이가 풀어 준 종일세.｜헌데 죽은 것들이 문 앞까지 왔네.
카엘: 종을 잡으십시오.｜문은 제가 맡겠습니다.''')
b('ev6_answer','290.5','`group.clear` `{ group: \'door_dead\' }`','the anchor bell, 1697','Osvin','he says his half out of habit and waits, his back to us; `showActor` oath_answer (the hot spot 「답한다」); objective `answer_oath`',(),'''
오스빈: 새벽이 오지 않는 밤은 없다.''')
b('ev6_oath','291','`interact` `{ event: \'oath.answer\' }`','the anchor bell, 1697','the hunter, Osvin','the player\'s press 「답한다」; `hideActor` oath_answer; *film* `osvin_rings`; objective `anchor_to_now`; save',['osvin_rung'],'''
카엘: 오지 않는다면, 우리가 가져간다.
오스빈: ….
오스빈: …다시 한 번 해 주겠나.
카엘: 오지 않는다면, 우리가 가져간다.
오스빈: 화덕의 불씨통은｜대장장이 아들에게 보내겠네.
오스빈: …고맙네.''')
b('ev6_anchor_back','291.5','`interact` `{ event: \'anchor.forge\' }` · `era:past`, `osvin_rung`, `!forge_rung` · not once','the anchor bell, 1697','—','`bellCross`')
b('ev6_anchor_home','292','`section.enter` `{ id: \'furnace\' }` · `era:now`, `osvin_rung`, `!forge_rung`','the anchor bell, tonight','Bran, the hunter','shot `osvin_stone`: the stone by the rope reads 「오스빈. 교대가 올 때까지.」; *film* `anchor_hammer`: three strokes, the still fire moves, turns gold and goes out; `ring` 3, `moon` 3, `candle` 1, `caller` sera+bran, `callLevel` 2 bran; toast `bran_with`; toast `ring_pass`; chronicle `forge_anchor`; `gotoArea` west_now',['forge_rung','bran_joined'],'''
브란: 오스빈 어른. 교대가 늦었습니다.
브란: 오지 않는다면, 우리가 가져간다.
카엘: 함께 가시겠습니까.
브란: 등은 내가 맡겠소.''')
b('ev6_osvin_stone','any','`interact` `{ event: \'sign.osvin\' }`','the stone by the anchor bell','the stone','can be read again on any later visit',(),'''
글씨: 오스빈. 교대가 올 때까지.''')
b('ev6_road_dead','293.5','`area.enter` `{ area: \'west_now\' }` · `bran_joined`','the road before the village','Sera, Bran','the great blow is full, both callers rest half as long here; half of them stand behind a bank of fog (her light), the other half press through the gap in the fence (his shield): lesson `wheel`; music `dawn_road`; objective `clear_road`; wakes `road_dead`',(),'''
세라: 사냥꾼님! 죽은 사람들이｜마을로 내려와요!
브란: 문은 내가 막겠소.''')
b('ev6_road_clear','295.5','`group.clear` `{ group: \'road_dead\' }`','the road before the village','Sera, Bran','objective `bring_hammer`; the map opens the way back; save',(),'''
세라: 처음 인사드려요. 세라예요.
브란: 브란이오, 수녀님.｜등불 덕에 길이 보였소.''')
b('ev6_hammer','297','`interact` `{ event: \'shop.smithy\' }` · `era:now`, `bran_joined`, `!hammer_home`','the forge, tonight','the hunter, Bran, Hadwin','takes `old_hammer`; takes `ember_pot`; *film* `hammer_rings`: he lets the old hammer fall once on the old anvil, a deeper note than the seven; without a word he takes one of his own from the wall and lays it in Bran\'s hand (his from now on); at 「보고 가셨습니다.」 the hunter sets the fire-pot on the anvil, its lid open; `candle` 1; toast `candle_smith`; objective `to_inn` (exists); save',['hammer_home'],'''
카엘: 할아버님의 망치입니다.
브란: 빌려 썼소. 임자가 있다기에.
하드윈: …백 년 된 쇠에 녹이 없구려.
카엘: 불 꺼뜨리지 말라고 하셨습니다.
하드윈: …안 꺼뜨렸소.｜그걸 아셨으면 좋았을 텐데.
카엘: 보고 가셨습니다.''')
b('ev6_hammer_talk','any','`talk` `{ talk: \'hadwin.smithy.now\' }` · `bran_joined`, `!hammer_home`','the forge, tonight','—','who speaks to the man and not to the door: runs `ev6_hammer`')
b('ev6_inn_door','298','`area.enter` `{ area: \'inn_now\' }` · `hammer_home`, `!inn_night_2`','흑묘 여관','—','objective `sit_table` (exists); five bowls; Bran stands at the door')
b('ev6_inn_night','298.2','`interact` `{ event: \'inn.table\' }` · `hammer_home`, `!inn_night_2`','흑묘 여관','all five','shot `inn_five`; then four lines at the door between Bran and the hunter; objective `take_post`',(),'''
마르타: 수프 다섯 그릇!｜큰 그릇은 저 양반 거야.
브란: 고맙소. …서서 먹겠소.
마르타: 서서 먹는 손님은 처음 보네, 하하!
브란: (롤프. 이안. 디트….)
세라: 누구 이름을 부르고 계세요?
브란: 형제들이오.｜부르다 보면 날이 새오.
세라: 그럼 오늘은 제가 반을 맡을게요.
브란: 베른, 로렌, 마커스….｜고맙소, 수녀님.
브란: 카엘 공, 그대 가문은｜몇 대째 백작과 싸웠소?
카엘: 이번이 다섯 번째 붉은 달입니다.｜비석은 넷입니다.
브란: 우리 기사단도｜백 년마다 무너졌소.
카엘: 이번에는 둘 다 버티면 됩니다.｜비석은 지겹습니다.''')
b('ev6_post','299','`trigger` `{ event: \'inn.post\' }` · `done:ev6_inn_night`, `!inn_night_2`','the inn door','the hunter, Bran','the player walks to Bran\'s post and STANDS on it; *film* `asleep`; `callLevel` 3 bran; toast `shield_grown`; banner `end4`; objective `r4_end`; a gale from the north-west; `end r4`; save',['inn_night_2'],'''
카엘: 교대다. 가서 자라.
브란: ….
브란: …고맙소.''')
b('ev6_inn_again','any','`interact` `{ event: \'inn.table\' }` · `inn_night_2` · not once','흑묘 여관','Marta','—',(),'''
마르타: 그 양반 아직 자! 깨우지 마, 하하!''')
