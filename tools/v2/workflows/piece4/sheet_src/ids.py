import json,re
from beats import B
seq=[x[0] for x in B]
def A(n,s,e,t,r,m): return dict(name=n,sub=s,era=e,twin=t,room=r,music=m)
ids={}
ids.update(piece=4,end="r4",guard="done:ev4_inn_night_1",dialogPrefix="p4.",seqPrefix="ev6_",tablePrefix="p4_")
ids['areas']={
 'west_now':A('불탄 목장','안개 낀 서쪽 길과 요새 마당','now','west_past','field','west_now'),
 'west_past':A('서쪽 목장','다시 쌓는 요새','past','west_now','field','west_past'),
 'forge_now':A('지하 대장간','멈춘 불과 검은 쇠','now','forge_past','hall','forge_now'),
 'forge_past':A('지하 대장간','불이 살아 있는 밤','past','forge_now','hall','forge_past')}
K=['rolf_sent','ian_sent','dit_sent','bern_sent','loren_sent','markus_sent']
ids['areaFlags']={
 'eshville_now':['p4_open','bran_joined'],'eshville_past':['p4_open'],'inn_now':['bran_joined'],
 'west_now':['slab_over','bran_joined'],'west_past':['slab_over'],
 'forge_now':['hall_thaw','seat_stone','bran_free']+K+['scale_open','chain_cut','corridor_out','cool_open','gareth_sent','osvin_rung','forge_rung','bran_joined'],
 'forge_past':['seat_stone','clasp_set','chain_cut','gareth_sent','osvin_rung']}
ids['sections']={'west':{'road':'서쪽 들길','ranch':'목장','slope':'요새 비탈','yard':'요새 마당'},
 'forge':{'guard':'당번방','hub':'위층 서쪽','sidegate':'샛문','scale':'저울방','rail':'위층 동쪽','corridor':'불길 회랑','cooling':'식힘방','furnace':'용광로의 닻'}}
ids['spawns']={'west_now':['default','from_eshville','bell','yard','from_forge'],'west_past':['default','from_eshville','bell','yard','from_forge'],
 'forge_now':['default','stair','bell','rail','cooling','anchor'],'forge_past':['default','stair','bell','anchor']}
ids['addToExisting']={}
def X(a,i,t,s,l,k,iff=None):
  d=dict(area=a,id=i,to=t,spawn=s,label=l,locked=k)
  if iff: d['if']=iff
  return d
ids['changedExits']=['eshville_now/to_west','eshville_past/to_west']
ids['exits']=[X('eshville_now','to_west','west_now','from_eshville','성문 밖','story:westgate','p4_open'),X('eshville_past','to_west','west_past','from_eshville','성문 밖','story:westgate','p4_open'),
 X('west_now','to_eshville','eshville_now','from_west','에슈빌',None),X('west_past','to_eshville','eshville_past','from_west','에슈빌',None),
 X('west_now','to_forge','forge_now','stair','지하 대장간',None),X('west_past','to_forge','forge_past','stair','지하 대장간',None),
 X('forge_now','to_yard','west_now','from_forge','요새 마당',None),X('forge_past','to_yard','west_past','from_forge','요새 마당',None)]
SH={'to_west':dict(shutIf=[['p4_open','!pot_given']],says='pot_first')}
PAST=[['!clasp_set'],['done:ev6_chain_talk','!done:ev6_let_go']]
for e in ids['exits']:
  if e['id']=='to_west': e.update(SH['to_west'])
  if e['area']=='forge_past': e.update(shutIf=PAST,says='bell_unfinished')
  if e['area']=='west_past' and e['id']=='to_forge': e.update(shutIf=[['!done:ev6_gate_clear']],says='stair_wait')
ids['sharedEvents']=['bell.ring','rest','ring.hook','shop.rook']
def H(a,i,k,e,l,**o): return dict(area=a,id=i,kind=k,event=e,label=l,**o)
hs=[]
for a in ('west_now','west_past'): hs+= [H(a,'ranch_bell','bell','bell.ring','종 치기'),H(a,'yard_bell','bell','bell.ring','종 치기'),H(a,'ranch_rest','rest','rest','촛불')]
hs+=[H('west_now','fort_wall','sign','sign.wall','벽의 글')]
for a in ('forge_now','forge_past'): hs+=[H(a,'hub_bell','bell','bell.ring','종 치기'),H(a,'hub_rest','rest','rest','촛불'),H(a,'anchor_forge','bell','anchor.forge','닻종',until='forge_rung')]
hs+=[H('forge_now','roster','sign','sign.roster','당번 돌'),H('forge_now','gap_ring','ring','ring.hook','채찍 걸기',state='chain_cut'),H('forge_now','cool_rest','rest','rest','촛불'),H('forge_now','rook_forge','shop','shop.rook','로크의 보따리'),H('forge_now','osvin_stone','sign','sign.osvin','종 곁의 돌'),H('forge_past','oath_answer','sign','oath.answer','답한다',hidden=True,note='shown by ev6_answer (showActor), hidden by ev6_oath (hideActor)')]
for h in hs:
  if h['id']=='hub_bell': h.update(dict(shutIf=[['!done:ev6_gate_clear']],says='hub_bell_wait') if h['area']=='forge_now' else dict(shutIf=PAST,says='bell_unfinished'))
ids['hotspots']=hs
ids['triggers']=[dict(area=a,id=i,event=e,once=False) for a,i,e in [('west_now','ghosts_near','road.ghosts'),('west_now','chain_near','ranch.chain'),('west_now','ditch_near','yard.ditch'),('west_past','cart_near','cart.near'),('west_past','slab_near','slab.near'),
 ('forge_now','rolf_near','post.rolf'),('forge_now','fire_near','fire.still'),('forge_past','stair_top','stair.down'),('forge_now','voice_1','fire.voice1'),('forge_now','loren_near','post.loren'),('forge_now','markus_near','post.markus'),('forge_now','fire_last','fire.last'),('forge_now','fire_end','fire.end'),('inn_now','bran_post','inn.post')]]
STAND={'post_rolf':'!seat_stone','rolf_again':'seat_stone & !rolf_sent','post_twins':'each by his own: !ian_sent, !dit_sent','post_bern':'!bern_sent','post_loren':'!loren_sent','post_markus':'!markus_sent','fire_bones':'can:playAs.bran & !corridor_out','chain_waves':'!chain_cut','road_dead':'bran_joined'}
def Gp(a,i,k,ar,aim,**o):
  d=dict(area=a,id=i,kinds=k,arrive=ar,aim=aim,**o)
  if i in STAND: d['stands']=STAND[i]
  return d
ids['enemyGroups']=[
 Gp('west_now','road_bones',{'skeleton_soldier':4},'they stand up in the cleared fog, 2 and 2',12),
 Gp('west_now','road_ghosts',{'grave_ghost':3},'from outside the light, one by one',11),
 Gp('west_now','ranch_chain',{'chain_smith':1},'whistle, red line, then he walks out of the smoke',16),
 Gp('west_past','cart_corpses',{'plague_corpse':7},'4 round the cart; 3 over the fence when two are left',26,yard=True),
 Gp('west_now','yard_smiths',{'chain_smith':2},'one before him, one from the wall 4 s later; never two hooks in the air',26,yard=True),
 Gp('forge_now','post_rolf',{'ember_knight':1},'turns his head from the wall; kneels at 0 and goes back to his post',14),
 Gp('forge_now','gate_rush',{'skeleton_soldier':7,'skeleton_mage':1,'bat':4},'3; then 2 and 4 bats; then 2 and the mage; one of the first and one of the last wave go for Bran (`goes`)',45,yard=True),
 Gp('forge_past','side_dead',{'skeleton_soldier':3,'bat':2},'3 bones over the half-built wall, the bats out of the gate shaft',14),
 Gp('forge_past','stair_armor',{'gravekeeper_armor':1},'stands on the landing',28,yard=True),
 Gp('forge_past','forge_dead',{'plague_corpse':2,'skeleton_mage':1},'2 after the first blow, the mage behind the fire after the second; the fire waits while he fights',16),
 Gp('forge_now','coal_bones',{'skeleton_soldier':4},'out of the coal passage, close together: he lands and all four fall',8),
 Gp('forge_now','rolf_again',{'ember_knight':1},'at his post, awake at once',9),
 Gp('forge_now','post_twins',{'ember_knight':2},'back to back; one strikes, the other covers',28,yard=True),
 Gp('forge_now','post_bern',{'ember_knight':1,'chain_smith':1},'he throws coals from the rail; the smith comes when he is hit first',26,yard=True),
 Gp('forge_past','chain_waves',{'plague_corpse':6,'chain_smith':2},'4 corpses; 2 and a smith; the second smith; each wave ends with a stroke',55,yard=True),
 Gp('forge_now','gap_bats',{'bat':5},'out of the hole under the hanging chain',8),
 Gp('forge_now','corridor_bones',{'skeleton_soldier':5},'in a row before the shield: they ride it to the wall',10),
 Gp('forge_now','post_loren',{'ember_knight':1},'charges at first sight (`charge: true`): held and thrown back',14),
 Gp('forge_now','post_markus',{'ember_knight':1},'stands still in the deepest niche until Bran is 260 px away',14),
 Gp('forge_now','fire_bones',{'skeleton_soldier':6},'burnt black, they stand in the last fire and strike out of it; the wall of shields takes them all',12),
 Gp('forge_now','captain',{'gareth':1},'the boss (section 6)',190),
 Gp('forge_past','door_dead',{'plague_corpse':6,'gravekeeper_armor':1},'3, 3, then a grave armour fills the one door, while Osvin frees the rope',46,yard=True),
 Gp('west_now','road_dead',{'skeleton_soldier':6,'plague_corpse':4,'gravekeeper_armor':1},'6 on the road; 4 through the fence; the armour last',34,yard=True)]
ids['kinds']={'ember_knight':dict(name='불씨 기사',model='ember_knight',standIn='gravekeeper_armor',ai='ember_knight',hp=150),
 'chain_smith':dict(name='사슬 대장장이',model='chain_smith',standIn='gravekeeper_armor',ai='chain_smith',hp=320),
 'gareth':dict(name='가레스',model='gareth',standIn='gravekeeper_armor',ai='gareth',boss=True,hp=5200)}
ids['models']=['bran','gareth','p_gareth_helm','osvin','ember_knight']
ids['modelsNamed']=['chain_smith','greta']
ids['handProps']=['w_dawn_shield','w_great_axe','w_forge_hammer','w_watch_halberd','w_scale_blade','w_scale_shield','w_coal_shovel','w_long_spear','w_flanged_mace','p_ember_pot']
ids['people']={'bran':'브란','gareth':'가레스','osvin':'오스빈','greta':'그레타','carter':'수레꾼','smith_son':'하드윈의 아들','fire_voice':'불 속의 목소리','bran_young':'어린 브란'}
ids['knights']=[dict(id=i,name=n,prop=p,flag=i+'_sent',post=s,left=l) for i,n,p,s,l in [('rolf','롤프','w_watch_halberd','guard',6),('ian','이안','w_scale_blade','scale',5),('dit','디트','w_scale_shield','scale',4),('bern','베른','w_coal_shovel','rail',3),('loren','로렌','w_long_spear','corridor',2),('markus','마커스','w_flanged_mace','corridor',1)]]
ids['bells']=[dict(id='ranch_bell',area='west',place='ranch',nights='both',event='bell.ring',travel=True,name='목장 길종',spawn='bell',awake=['done:ev6_greta']),
 dict(id='yard_bell',area='west',place='fort',nights='both',event='bell.ring',travel=True,name='요새 마당의 종',spawn='yard',awake=['done:ev6_osvin']),
 dict(id='hub_bell',area='forge',place='fort',nights='both',event='bell.ring',travel=False),
 dict(id='anchor_forge',area='forge',place='fort',nights='both',event='anchor.forge',travel=False)]
ids['bellMarks']=[dict(id=i,area=a,verb=v,flag=f) for i,a,v,f in [('slab','west_past','민다','slab_over'),('seat','forge_past','받친다','seat_stone'),('clasp','forge_past','벼린다','clasp_set'),('count_chain','forge_past','끊는다','chain_cut'),('anchor_forge','forge_past','답한다','osvin_rung')]]
ids['lightables']=[dict(area='west_now',id='fog_1',kind='fog',group='road'),dict(area='west_now',id='fog_2',kind='fog',group='road'),dict(area='west_now',id='fog_3',kind='fog',group='road_home',when='bran_joined')]
ids['mirrors']=[]
ids['stands']=['stand_road']
ids['wind']=[]
ids['stillFires']=[dict(id='r1',area='forge_now',flag='hall_thaw')]
ids['suns']=[dict(id=i,area=a,section=s,r=70,does=d) for i,a,s,d in [('scale_w','forge_now','scale','holds the west plate'),('cool_door','forge_now','cooling','lifts the fallen door'),('arena_n','forge_now','furnace','faces the charge'),('arena_s','forge_now','furnace','faces the charge'),('road_gate','west_now','road','plugs the gap in the fence')]]
ids['suns']+=[dict(id='cut_%d'%i,area='forge_now',section='corridor',x=2900,z=z,r=70,does='splits the fire of vent f%d (cut version)'%i,off='can:playAs.bran') for i,z in ((1,1000),(2,1330),(3,1720),(4,2150))]
ids['leans']=[dict(id='slab',area='west_past',secs=0.6,x=700,z=2050,w=160,d=400,run=330,axis='z+',when='done:ev6_slab_ready',flag='slab_over'),dict(id='seat',area='forge_past',secs=0.6,run=120,axis='x+',when='done:ev6_side_clear',flag='seat_stone')]
ids['plates']=[dict(id='scale',area='forge_now',ids=['scale_w','scale_e'],pads=[dict(id='scale_e',r=70,by='hero')],hold=1.0,when='done:ev6_scale_clear',flag='scale_open')]
ids['grates']=[dict(id='g%d'%i,area='forge_now',section='hub',x=x,z=z,w=180,up=1.6,down=1.2,warn=0.8,dmg=12,when='!seat_stone') for i,x,z in ((1,960,590),(2,1080,710),(3,960,830))]
ids['flames']=[dict(id='f%d'%i,area='forge_now',section='corridor',x0=2700,x1=3100,z=z,d=120,on=1.6,off=1.4,warn=0.5,dmg=14,push=60) for i,z in ((1,1000),(2,1330),(3,1720),(4,2150))]
ids['flames'][3].update(last=True,note='with can:playAs.bran it never stops, holds a shield where it stands, a ray a second; the dawn wall puts it out')
def F(m,w,q,s,r): return dict(means=m,world=w,quiet=q,set=s,read=r)
fl={}
fl['p4_open']=F('조각 4가 열렸다 (서쪽에서 모루 소리가 나고, 그 밤의 대장간은 아들이 지킨다)',True,False,['ev6_open'],['area:eshville_now/to_west','area:eshville_past/to_west','area:eshville_past/smith_son','area:eshville_past/edmund','rules:the overlay on ev_smithy_now, ev4_talk_hadwin','ev6_open_card','ev6_waits','ev6_pot','ev6_pot_talk','ev6_talk_elise','ev6_talk_alberto','ev6_son_order'])
fl['pot_given']=F('하드윈의 불씨통을 받았다',False,False,['ev6_pot'],['ev6_pot','ev6_pot_talk','ev6_smithy_wait','rules:exit to_west (shutIf)'])
fl['slab_over']=F('그 밤에 다릿돌을 밀어 도랑에 걸었다',True,True,['ev6_slab'],['area:west_past/slab','area:west_now/slab','ev6_ditch','ev6_osvin','ev6_cart','ev6_slab_ready','ev6_yard_now','chronicle:ditch_stone'])
fl['hall_thaw']=F('당번방 문에 멈춰 있던 불이 풀렸다',True,True,['ev6_thaw'],['area:forge_now/still_fire','ev6_still_near'])
fl['seat_stone']=F('그 밤에 샛문 밑에 받침돌을 밀어 넣었다',True,True,['ev6_seat'],['area:forge_past/seat','area:forge_now/seat','ev6_rolf','ev6_gate','ev6_side_past','ev6_stair','ev6_smith','ev6_bran_seat','rules:grates','rules:groups post_rolf, rolf_again','chronicle:side_gate_stone'])
fl['clasp_set']=F('단장의 목가리개에 밖에서 열리는 조임쇠를 달았다',True,True,['ev6_clasp'],['area:forge_past/collar','ev6_smith','ev6_chain_talk','ev6_back_2','ev6_bran_seat','rules:shutIf forge_past','rules:gareth clasp','chronicle:captain_collar'])
fl['bran_free']=F('브란이 샛문에서 풀려났다 (부르면 온다, 1단계)',True,True,['ev6_bran_seat'],['area:forge_now/bran','ev6_back_2','ev6_bran_seat','ev6_rolf_2','ev6_breathes','ev6_loan','rules:callers'])
rd={'rolf_sent':['ev6_rolf_2','area:forge_now/scale_in'],'markus_sent':['ev6_dawn','ev6_corridor_end'],'bern_sent':['ev6_chain_talk','ev6_breathes','ev6_loan']}
nm={'rolf':'롤프','ian':'이안','dit':'디트','bern':'베른','loren':'로렌','markus':'마커스'}
for f in K:
  k=f[:-5]; fl[f]=F(f'{nm[k]}의 자리를 교대했다 (은패 하나가 뒤집히고 모루가 한 번 덜 친다)',True,True,['ev6_relief_'+k],['area:forge_now/plate_'+k,'area:forge_now/empty_'+k,'rules:strokes']+rd.get(f,[]))
fl['scale_open']=F('저울방의 문이 열려 있다',True,True,['ev6_scale_door'],['area:forge_now/scale_door'])
fl['chain_cut']=F('그 밤에 하드윈 1세가 닻을 묶은 백작의 사슬을 끊었다',True,True,['ev6_let_go'],['area:forge_past/count_chain','area:forge_now/count_chain','talk:smith_son.smithy','ev6_chain_talk','ev6_breathes','ev6_loan','rules:flames','chronicle:chained_smith'])
fl['hammer_lent']=F('브란에게 하드윈 1세의 망치를 빌려주었다',False,False,['ev6_loan'],['ev6_loan','rules:KITS.bran weapon'])
fl['corridor_out']=F('불길 회랑의 불이 꺼졌다',True,True,['ev6_corridor_end'],['area:forge_now/corridor_fire','ev6_captain'])
fl['cool_open']=F('식힘방의 무너진 문이 열려 있다 (위층으로 가는 지름길)',True,True,['ev6_cool_door'],['area:forge_now/cool_door'])
fl['gareth_knelt']=F('가레스가 무릎을 꿇었다',False,False,['ev6_gareth_kneel'],['ev6_captain','ev6_retry'])
fl['gareth_sent']=F('가레스를 조종으로 보냈다',True,True,['ev6_gareth_sent'],['area:forge_now/arena_fire','area:forge_past/osvin','ev6_anchor_dull','ev6_anchor_wait','ev6_anchor_cross','ev6_anchor_past','chronicle:captain_gareth'])
fl['osvin_rung']=F('그 밤에 오스빈이 닻종을 쳤다',True,True,['ev6_oath'],['area:forge_past/anchor_rope','area:forge_now/anchor_rope','talk:smith_son.smithy','ev6_anchor_wait','ev6_anchor_cross','ev6_anchor_past','ev6_anchor_back','ev6_anchor_home','chronicle:forge_anchor'])
fl['forge_rung']=F('오늘 밤 브란이 닻종으로 답했다 (멈춘 불이 모두 풀렸다)',True,True,['ev6_anchor_home'],['area:forge_now/still_red','rules:hot spot anchor_forge','ev6_anchor_back','ev6_anchor_home','chronicle:forge_anchor'])
fl['bran_joined']=F('브란이 합류했다 (방패 2단계)',True,False,['ev6_anchor_home'],['area:eshville_now/bran','area:inn_now/bran','area:west_now/road_dead','area:forge_now/bran','ev6_talk_elise','ev6_talk_alberto','ev6_smithy_wait','ev6_road_dead','ev6_hammer','ev6_hammer_talk','rules:callLevel'])
fl['hammer_home']=F('하드윈에게 할아버지의 망치와 마지막 말을 전했다',False,False,['ev6_hammer'],['ev6_hammer','ev6_hammer_talk','rules:the overlay on ev_smithy_now, ev4_talk_hadwin, ev4_inn_again','ev6_inn_door','ev6_inn_night','chronicle:chained_smith'])
fl['inn_night_2']=F('브란이 온 여관의 밤을 보았다 (방패 3단계)',False,False,['ev6_post'],['ev6_inn_door','ev6_inn_night','ev6_post','ev6_inn_again','talk:elise.promise','talk:alberto.church','rules:callLevel','ui:innList'])
ids['flags']=fl
ids['reusedFlags']=['pending_change','never','whip_left','inn_night_1']
ids['check']=dict(bossGroups=['captain'],freeGroups=[],wokenElsewhere=[],shownBy=['bran_free'],buttons=['막기','방패','필살기'])
W=lambda t,e,m,v,p=None,mo=None:{k:x for k,x in dict(title=t,eras=e,model=m,voice=v,portrait=p,moods=mo).items() if x is not None}
ids['tables']=dict(names={'글씨':'sign'},variants={'hadwin.smithy.wait':dict(of='hadwin.smithy.now',when=['pot_given','!bran_joined']),'smith_son.smithy.cut':dict(of='smith_son.smithy',when=['chain_cut','!osvin_rung']),'smith_son.smithy.pot':dict(of='smith_son.smithy',when=['osvin_rung']),'elise.promise.night2':dict(of='elise.promise',when=['inn_night_2']),'alberto.church.night2':dict(of='alberto.church',when=['inn_night_2']),'door.inn.cold':dict(of='door.inn',when=['era:past','p4_open'])},who={
 'bran':W('새벽 서약의 마지막 기사',['now'],'bran','하오체(~소, ~오). 단장에게만 합쇼체. 짧고 낮다.','bran',{'grim':'bran__grim','moved':'bran__moved'}),
 'gareth':W('진홍의 갑주군주',['now'],'gareth','해라체(~느냐, ~구나). 느리고 무겁다.','gareth',{'bare':'gareth__bare'}),
 'osvin':W('요새에 혼자 남은 늙은 기사',['past'],'osvin','하게체(~네, ~게). 마르고 다정하다.','osvin',{'moved':'osvin__moved'}),
 'greta':W('불탄 목장의 주인',['now'],'greta','씩씩한 반말(~야, ~어).','greta'),
 'carter':W('목장의 수레꾼',['past'],'villager_m','해요체에 가까운 합쇼체. 숨이 차다.'),
 'smith_son':W('하드윈 1세의 아들',['past'],'villager_m','합쇼체(~습니다). 공손하다.'),
 'fire_voice':W('그 밤에 남은 목소리',['now'],None,'해라체. 불 너머에서 들린다.'),
 'bran_young':W('열여섯 살의 종자',['now'],None,'합쇼체. 울음을 참는다.')},
 unlock=dict(chained_smith=['hammer_home'],ditch_stone=['done:ev6_yard_now'],side_gate_stone=['bran_free'],captain_collar=['done:ev6_clasp_open'],forge_anchor=['forge_rung'],last_watch=['done:ev6_wall_letter'],dawn_order=['done:ev6_roster'],captain_gareth=['gareth_sent']),
 show=dict(chained_smith=['p4_open']),
 moods={'ev6_gate':{'0':['bran','grim'],'2':['bran','grim']},'ev6_loren':{'0':['bran','grim']},'ev6_handover':{'0':['bran','grim']},'ev6_loan':{'2':['bran','moved']},'ev6_relief_markus':{'2':['bran','moved']},'ev6_gareth_kneel':{'0':['gareth','bare'],'2':['gareth','bare'],'3':['gareth','bare'],'5':['gareth','bare'],'4':['bran','moved']},'ev6_gareth_sent':{'0':['bran','moved'],'1':['gareth','bare'],'3':['bran','moved']},'ev6_handover_cut':{'0':['bran','grim']},'ev6_oath':{'1':['osvin','moved'],'2':['osvin','moved'],'5':['osvin','moved']},'ev6_post':{'1':['bran','moved'],'2':['bran','moved']},'ev6_fog':{'0':['sera','brave']},'ev6_road_dead':{'0':['sera','brave']}},
 split={'ev6_inn_night':[8,4],'ev6_oath':[3,3]})
ids['items']={'ember_pot':dict(name='불씨통',kind='key',icon='firepot',desc='대장간의 불씨가 담긴 쇠통. 뚜껑의 도장이 닳아 있다.',gone='하드윈에게 돌려주었습니다.'),
 'old_hammer':dict(name='하드윈 1세의 망치',kind='key',icon='hammer',desc='백 년 전의 대장장이가 던져 준 망치. 임자가 있다.',gone='하드윈에게 돌려주었습니다.')}
ids['reusedItems']=[]
ids['choices']={}
def Bl(o,t,x,p,n,pt,nt,did,pl): return dict(order=o,kind='blank',title=t,text=x,past=p,now=n,pastTitle=pt,nowTitle=nt,did=did,place=pl)
ids['chronicle']={
 'chained_smith':Bl(18,'끌려간 대장장이','1697년, 대장장이 하드윈이 요새에서 불타는 사슬에 끌려갔다. 까닭은 적혀 있지 않다.','그 밤 — 하드윈 1세가 닻종을 묶은 백작의 사슬을 끊었다.','오늘 밤 — 망치와 마지막 말이 손자에게 닿았다. 불은 꺼지지 않았다.','끊어 낸 사슬','돌아온 망치',['chain_cut'],{'area':'forge_past','at':'count_chain','if':['clasp_set']}),
 'ditch_stone':Bl(19,'요새 마당의 도랑','요새의 다리는 두 번 탔다. 도랑은 비어 있다.','그 밤 — 오스빈과 함께 다릿돌을 걸었다.','오늘 밤 — 이끼 낀 돌이 백 년째 걸려 있다.','도랑에 건 돌','백 년 된 돌다리',['slab_over'],{'area':'west_past','at':'slab','if':['done:ev6_ditch']}),
 'side_gate_stone':Bl(26,'샛문의 돌','요새의 샛문은 받칠 것이 없어 자꾸 내려앉는다.','그 밤 — 문 밑에 받침돌을 밀어 넣었다.','오늘 밤 — 브란이 그 돌에 앉아 있었다.','문을 받친 돌','브란이 앉은 돌',['seat_stone'],{'area':'forge_past','at':'seat','if':['done:ev6_gate_clear']}),
 'captain_collar':Bl(27,'단장의 목가리개','단장의 갑옷은 안에서 열 수 없다. 안에 갇힌 이를 아무도 꺼내지 못했다.','그 밤 — 앞에서 세게 치면 열리는 조임쇠를 달았다.','오늘 밤 — 브란의 방패가 돌진을 받자 조임쇠가 열렸다.','새로 단 조임쇠','열린 목가리개',['clasp_set'],{'area':'forge_past','at':'collar','if':['seat_stone']}),
 'last_watch':dict(order=28,kind='line',title='벽에 남은 글',text='요새가 불탄 밤에 로렌과 마커스가 벽에 글을 남겼다. 가장 어린 종자는 샛길로 살아 나갔다.',era='now'),
 'dawn_order':dict(order=29,kind='line',title='새벽 서약 기사단',text='백 년마다 붉은 달보다 십 년 먼저 무너지고, 다시 섰다. 마지막 당번은 일곱 명이다.',era='now'),
 'captain_gareth':dict(order=30,kind='line',title='진홍의 갑주군주',text='새벽 서약의 마지막 단장 가레스는 형제들을 살리려고 무릎을 꿇었다. 백작은 약속을 지키지 않았다. 1797년, 브란이 그의 자리를 교대했다.',era='now'),
 'forge_anchor':Bl(31,'용광로의 닻','지하 대장간의 닻종은 붉은 사슬에 묶여 있다.','그 밤 — 오스빈이 풀려난 닻종을 쳤다.','오늘 밤 — 브란이 망치로 답했다. 멈춘 불이 모두 꺼졌다.','오스빈이 울린 종','브란이 답한 종',['osvin_rung'],{'area':'forge_past','at':'anchor_forge','if':['gareth_sent']})}
O=[('leave_inn','여관 밖으로 나간다','eshville','now'),('see_hadwin','대장간의 하드윈을 만난다','eshville','now'),('to_west','서쪽 성문으로 나간다','eshville','now'),('to_ranch','안개를 걷고 목장으로 간다','ranch','now'),
('to_fort','비탈을 올라 요새로 간다','fort','now'),('yard_to_past','마당의 종에서 그 밤으로','fort','past'),('save_cart','목장의 돌 수레를 지킨다','ranch','past'),('back_to_osvin','마당의 오스빈에게 간다','fort','past'),
('lean_slab','다릿돌을 도랑에 밀어 건다','fort','past'),('yard_back','마당의 종에서 오늘 밤으로','fort','past'),('to_forge','지하 대장간으로 내려간다','fort','now'),('find_groan','쇠가 우는 곳을 찾는다','fort','now'),
('guard_bran','문을 받친 기사를 지킨다','fort','now'),('gate_to_past','위층의 종에서 그 밤으로','fort','past'),('lean_seat','받침돌을 문 밑에 민다','fort','past'),('to_smith_past','아래층 대장장이에게 간다','fort','past'),
('beat_clasp','하얗게 단 쇠를 세 번 친다','fort','past'),('hub_back','위층의 종에서 오늘 밤으로','fort','past'),('see_bran','샛문의 기사에게 간다','fort','now'),('relieve_rolf','당번방의 롤프를 교대한다','fort','now'),('to_scale','샛문 너머 저울방으로 간다','fort','now'),
('hold_plates','두 저울판을 함께 누른다','fort','now'),('to_rail','위층 동쪽으로 나간다','fort','now'),('chain_to_past','난간 아래 종에서 그 밤으로','fort','past'),('guard_smith','대장장이를 지킨다','fort','past'),
('carry_hammer','망치를 들고 위층의 종으로','fort','past'),('swing_gap','끊긴 사슬에 채찍을 건다','fort','now'),('walk_fire','방패를 들고 불길을 지난다','fort','now'),('walk_fire_cut','브란의 방패 뒤로 불길을 지난다','fort','now'),('to_cool','식힘방으로 간다','fort','now'),
('to_captain','용광로의 닻으로 간다','fort','now'),('open_collar','가레스의 목가리개를 연다','fort','now'),('bran_captain','브란 — 단장의 돌진을 받는다','fort','now'),('send_captain','조종으로 가레스를 보낸다','fort','now'),
('anchor_to_past','닻종에서 그 밤으로 건넌다','fort','past'),('hold_door','종을 칠 때까지 문을 지킨다','fort','past'),('answer_oath','오스빈의 말에 답한다','fort','past'),('anchor_to_now','닻종에서 오늘 밤으로','fort','past'),
('clear_road','마을로 가는 길을 지킨다','eshville','now'),('bring_hammer','하드윈에게 망치를 전한다','eshville','now'),('take_post','문 앞의 브란에게 간다','eshville','now'),('r4_end','이야기는 다음 편에서 이어진다','eshville','now')]
ids['objectives']={o[0]:o[1] for o in O}
ids['reusedObjectives']=['to_inn','sit_table']
def P(a,u,l,t): return dict(action=a,until=u,label=l,tip=t)
ids['prompts']={
 'fog_part':P('skill1','play.light:fog','안개','「등불」을 누르면 세라의 빛이 안개를 걷습니다.'),
 'chain_hook':P('dash','play.hookHeld','사슬 갈고리','붉은 줄이 보이면 멈춰 서서 「구르기」로 막으세요.'),
 'lean':P(None,'play.lean','밀기','종 무늬가 있는 돌에 몸을 대고 밀면 미끄러집니다.'),
 'iron_glow':P('attack','play.glowHit','달아오른 쇠','쇠가 붉게 달아올랐을 때 치면 더 크게 다칩니다.'),
 'still_fire':P('ult','play.thaw','멈춘 불','멈춘 불 앞에서 「종」을 짧게 누르면 불이 풀립니다.'),
 'white_heat':P('attack','play.heat','벼리기','쇠가 하얗게 빛날 때 「공격」을 누르세요.'),
 'bran_call':P('skill1','play.ally','브란의 방패','「방패」를 누르면 브란이 앞으로 뛰어들어 막아 줍니다.'),
 'relief':P('skill1','play.relief','교대','무릎 꿇은 기사 곁에서 「방패」를 누르면 교대합니다.'),
 'sun_mark':P('skill1','play.ally','해 무늬','해 무늬 곁에서 「방패」를 누르면 브란이 버텨 섭니다.'),
 'wheel':P('skill1','play.wheel','누구를 부를까','「방패」를 길게 누르면 부를 사람을 고를 수 있습니다.'),
 'let_go':P('attack','play.letGo','불씨통','「공격」에서 손을 떼면 채찍을 놓고 불씨통을 엽니다.'),
 'bran_guard':P('dash','play.gustHeld','방패','「막기」를 누른 채 걸으면 불길 속을 지나갑니다.'),
 'bran_ram':P('dash','play.ram','들이받기','「막기」를 누른 채로 치면 앞으로 들이받습니다.'),
 'clasp':P('skill1','play.clasp','목가리개','바닥이 붉게 빛나면 「방패」로 돌진을 받으세요.'),
 'bran_push':P('attack','play.throwBack','되밀기','돌진을 방패로 받은 뒤 「공격」을 누르면 밀쳐 냅니다.'),
 'dawn_wall':P('skill2','play.oath','새벽 서약','빛살 다섯이 모이면 「필살기」를 누르세요.')}
ids['toasts']={'anvil_far':'서쪽에서 모루 소리가 들려옵니다.','stair_wait':'오늘 밤의 요새를 먼저 살펴봐야 합니다.','pot_first':'먼저 대장간의 하드윈을 만나야 합니다.','slab_home':'다릿돌이 도랑에 걸렸습니다.','thawed':'멈춰 있던 불이 다 타고 꺼졌습니다.',
 'seat_home':'받침돌이 샛문 밑에 자리를 잡았습니다.','clasp_home':'목가리개에 새 조임쇠를 달았습니다.','plate_one':'당번 돌의 은패 하나가 뒤집혔습니다.','hub_bell_wait':'먼저 쇠가 우는 소리를 따라가야 합니다.','bell_unfinished':'이 밤에 할 일이 아직 남아 있습니다.','scale_shut':'저울방의 문이 잠겨 있습니다.','plate_shut':'저울판 하나만으로는 문이 열리지 않습니다.','door_up':'위층으로 올라가는 길이 열렸습니다.',
 'clasp_shut':'목가리개가 닫혀 있어 깊이 다치지 않습니다.','bran_past':'그 밤에는 브란을 부를 수 없습니다.','bran_with':'브란이 함께합니다. 방패가 더 오래 버팁니다.','ring_pass':'종소리가 늑대 고개까지 닿습니다.',
 'candle_smith':'제단의 촛불이 한 자루 늘었습니다.','shield_grown':'브란의 방패가 더 오래, 더 자주 막아 줍니다.','no_echo':'브란에게는 종 조각이 없습니다.'}
ids['banners']={'ch5':dict(title='5장 — 새벽의 서약',sub='일곱 번 치고, 한 번 쉰다'),'end4':dict(title='달이 세 칸 기울었다',sub='종소리가 고개까지 닿는다'),'slab_changed':dict(title='오늘 밤이 달라졌다',sub='도랑에 돌다리가 걸려 있다'),
 'gate_changed':dict(title='오늘 밤이 달라졌다',sub='쇠문이 더는 울지 않는다'),'fire_changed':dict(title='오늘 밤이 달라졌다',sub='불길이 숨을 쉰다'),'play_bran':dict(title='브란 — 불길 회랑',sub='이번엔 앞으로'),'play_bran_boss':dict(title='브란 — 용광로의 닻',sub='여긴 내 근무요')}
ids['strips']=['ch5','end4']
ids['boss']={'gareth':dict(name='진홍의 갑주군주 가레스',sub='새벽 서약의 마지막 단장'),'attacks':{'gareth':['큰 베기','내려찍기','어깨치기','돌진','닻사슬','모루 치기']}}
ids['endings']={'r4':dict(title='블러드 녹턴',sub='종소리가 고개까지 닿는다',home='에슈빌',far=['늑대 고개'],cont='이야기는 다음 종소리로 이어진다',rows=['이 밤에 남아 계속한다','처음 화면으로 나간다'])}
ids['screens']={'map':{'rings':[250,370,500],'places':[dict(id='ranch',name='불탄 목장',x=-330,y=-190,art='ranch',replaces='ranch',open=['p4_open'],seen={'now':['done:ev6_greta'],'past':['done:ev6_cart']}),dict(id='fort',name='요새 터',x=-150,y=-420,art='fort',replaces='fort',open=['p4_open'],seen={'now':['done:ev6_ditch'],'past':['done:ev6_osvin']}),dict(id='pass',name='늑대 고개',x=-430,y=-400,art='pass',ring=3,far=True)],
  'areas':{'west':'ranch','west/slope':'fort','west/yard':'fort','forge':'fort'},'roads':[['fort','pass']]},
 'callers':{'sera':dict(name='세라',button='등불'),'bran':dict(name='브란',button='방패')},'inn':dict(night2='교대'),
 'played':{'bran':dict(attack='공격',jump='점프',dash='막기',skill1='버팀',ult='교대',skill2='필살기')},
 'letters':[dict(id='ditch',title='불탄 요새',text='요새는 그 밤에도 불탄 자리였다. 돌만 남아 있었다.'),dict(id='collar',title='단장의 갑옷',text='단장의 목가리개는 앞에서 열린다.'),dict(id='still',title='멈춘 불',text='멈춘 불은 종소리에 다시 흐른다.')],
 'scenes':[dict(id='p4_west',name='서쪽 들길',after='ev6_pot',min=213),dict(id='p4_ditch',name='요새 마당의 도랑',after='ev6_ditch',min=222),dict(id='p4_watch',name='당번방',after='ev6_yard_clear',min=231),dict(id='p4_gate',name='문을 받친 기사',after='ev6_hub',min=235),
  dict(id='p4_relief',name='첫 교대',after='ev6_clasp',min=247),dict(id='p4_chain',name='세 번만',after='ev6_relief_bern',min=260),dict(id='p4_fire',name='불길 회랑',after='ev6_breathes',min=268),dict(id='p4_captain',name='진홍의 갑주군주',after='ev6_cool',min=277),dict(id='p4_home',name='돌아온 망치',after='ev6_road_clear',min=296)]}
ids['shots']={
 'ditch_gap':'low over the black ditch: two charred beam ends, his boots at the edge, the fort\'s broken tooth before the red moon',
 'captain_anvil':'over the rail and down: red dark, one horned giant at an anvil, his back to us; the hammer falls seven times and waits',
 'gate_held_up':'a man under a falling iron gate, arms spread, sparks where it rubs; pull back until he is small',
 'collar_told':'the iron collar on the anvil between three pairs of hands, no seam in it; on the hearth beside it a new fire-pot, the stamp on its lid sharp and clean',
 'bran_sits':'the gate rests on a mossy stone; Bran sits on it like a man on a bench, shield across his knees',
 'plate_turns':'seven silver plates in the stone; one turns its blank side out',
 'bell_below':'over the fallen plate and down: the bell of the gallery below, one lamp beside it',
 'chain_takes':'the furnace mouth opens white; a burning chain round the smith\'s waist; three men in one line, sliding',
 'ember_shown':'no sound: the open pot in his hands, coals; his thumb on the worn stamp; behind him on the hearth the same pot, new, its stamp sharp; he looks up and laughs',
 'hammer_passed':'the hammer passes from hand to hand before the breathing fire',
 'last_stroke':'the hammer hangs in the air and does not fall; behind him in the door a half sun of cobalt and gold',
 'shield_under':'from the floor: the axe comes down, a shield slides in under it, sparks; Bran\'s back fills the picture',
 'bare_face':'two hands lift the horned helm; a tired old man looks up at the boy he sent away',
 'captain_rests':'the glow goes out from the feet up to the open clasp; ash falls; the helm rocks and is still',
 'osvin_rings':'the old man\'s hands on the rope, his face turned from us, shoulders shaking once; the bell swings',
 'osvin_stone':'moss, letters: 「오스빈. 교대가 올 때까지.」; Bran\'s palm covers them',
 'anchor_hammer':'the hammer strikes the anchor bell three times; the red still fire wakes, turns gold, goes out in rings; the camera rises to the pass',
 'hammer_rings':'the old hammer falls once on the old anvil; the grandson keeps his back to us; at the end the open fire-pot beside the hammer',
 'inn_five':'five bowls steam on the long table; one chair is empty: its man stands at the door',
 'asleep':'through the half open door: Bran asleep on the edge of a bed, one boot off; the hunter alone at the post, wind'}
ids['reusedShots']=['years','table','beside']
ids['music']={'west_now':'v1 track sad','west_past':'v1 track prologue','forge_now':'v1 track s15 at half volume until the captain','forge_past':'v1 track smith','boss_captain':'v1 track boss4','dawn_road':'v1 track s05'}
ids['reusedMusic']=['table_warm','dawn_bell','quiet']
ids['steps']=['hold','heldBy','reliefTell','callLevel (who)']
ids['playEvents']={'light':['id','kind','group'],'lean':['id'],'thaw':['id'],'hookHeld':['id'],'glowHit':['id'],'heat':['id','n'],'ally':['who','how','id'],'relief':['id','n'],'plates':['id'],'wheel':['who'],'stroke':['id','n'],'letGo':['id'],'gustHeld':['id','n'],'ram':['n'],'clasp':['id','n'],'rays':['n'],'throwBack':['id'],'oath':['n'],'backToPost':['id'],'guest':['id']}
ids['hostEvents']=['card.closed']
ids['growth']=dict(roadBells=['bell_hung','bridge_bell'],resoPerBell=0.5,resoBase=3,resoCap=5,temper=['whip_tempered'],temperMul=[1,1.15],candles=['forge_rung','hammer_home'])
ids['caller']='sera+bran'
ids['callLevels']=[dict(who='bran',level=1,stay=4,rest=5,wave=180,flag='bran_free'),dict(who='bran',level=2,stay=4.5,rest=4.5,wave=200,flag='bran_joined'),dict(who='bran',level=3,stay=5,rest=4,wave=220,flag='inn_night_2')]
ids['balance']=dict(diff=['story','normal','red'],falls=dict(beginner=[3,8],usual=[0,3],good=[0,1]),bossSeconds=[170,210],bossBeginner=270,bossFalls=dict(beginner=[1,3],usual=[0.5,1.5],good=[0,0.3]),markFloor=0.45,commonSeconds=[8,18],holdSeconds=[22,55],hold=[g['id'] for g in ids['enemyGroups'] if g.get('yard')])
ids['standIns']=dict(bran='edmund',gareth='gravekeeper_armor',p_gareth_helm='gravekeeper_armor',osvin='alberto',ember_knight='gravekeeper_armor',chain_smith='gravekeeper_armor',greta='marta')
def Pt(i,ar,f,a,z,m,s,so,sol): return dict(id=i,areas=ar,flags=f,**{'from':a},to=z,move=m,secs=s,sound=so,solid=sol)
ids['parts']=[
 Pt('scale_in',['forge_now'],dict(forge_now='rolf_sent'),'locked','open inward','swing',0.8,'portcullis',[True,False]),
 Pt('slab',['west_past','west_now'],dict(west_past='slab_over',west_now='slab_over'),'beside the ditch (tonight: nothing)','across the ditch','slide',0.9,'slab_slide',[True,True]),
 Pt('still_fire',['forge_now'],dict(forge_now='hall_thaw'),'red, still, solid','burnt out','shrink',1.4,'thaw_fire',[True,False]),
 Pt('seat',['forge_past','forge_now'],dict(forge_past='seat_stone',forge_now='seat_stone'),'beside the gate (tonight: nothing)','under the gate','slide',0.7,'slab_slide',[True,True]),
 Pt('collar',['forge_past'],dict(forge_past='clasp_set'),'no seam','the square clasp','none',0,None,[False,False]),
 Pt('scale_door',['forge_now'],dict(forge_now='scale_open'),'shut','up on its chains','slide',1.2,'portcullis',[True,False]),
 Pt('count_chain',['forge_past','forge_now'],dict(forge_past='chain_cut',forge_now='chain_cut'),'taut from bell to furnace (tonight red and still)','cut; tonight its end hangs over the fallen floor','slide',0.8,'big_chain',[False,False]),
 Pt('corridor_fire',['forge_now'],dict(forge_now='corridor_out'),'breathing fire','dark','shrink',1.6,'valve',[False,False]),
 Pt('cool_door',['forge_now'],dict(forge_now='cool_open'),'fallen','up','slide',1.0,'portcullis',[True,False]),
 Pt('arena_fire',['forge_now'],dict(forge_now='gareth_sent'),'the rim burns','embers','shrink',2.4,'quench',[False,False]),
 Pt('anchor_rope',['forge_past','forge_now'],dict(forge_past='osvin_rung',forge_now='osvin_rung'),'at rest','it swings and dies away; tonight the stone of Osvin stands beside it','ring',9,None,[False,False]),
 Pt('still_red',['forge_now'],dict(forge_now='forge_rung'),'every still flame of the house','gone','shrink',2.0,'thaw_fire',[False,False])]
for f in K:
  k=f[:-5]; ids['parts']+=[Pt('plate_'+k,['forge_now'],dict(forge_now=f),'name side out','blank side out','swing',0.6,'plate_turn',[False,False]),Pt('empty_'+k,['forge_now'],dict(forge_now=f),'nothing (the brother himself stands or kneels here)','the empty armour at the post, his thing in its hands','none',0,None,[False,True])]
ids['newIcons']=['firepot','hammer','shield_sun']
ids['goals']={o[0]:[o[2],o[3]] for o in O}
for k,v in dict(r4_end='big_bell').items(): ids['goals'][k].append(v)
ids['system']={}
ids['films']=[dict(id=i,secs=s,on=o,falls=f) for i,s,o,f in [('ditch_gap',5,'ev6_ditch','rig'),('years@yard_bell',3,'ev_bell_cross','the old picture'),('captain_anvil',7,'ev6_hub','rig'),('gate_held_up',6,'ev6_gate','rig'),('collar_told',4,'ev6_smith','rig'),('chain_takes',8,'ev6_chain','rig, the hold still works'),('ember_shown',8,'ev6_let_go','one still picture of the open pot'),
 ('last_stroke',8,'ev6_captain','rig'),('bare_face',8,'ev6_gareth_kneel','rig'),('captain_rests',7,'ev6_gareth_sent','rig'),('osvin_rings',7,'ev6_oath','rig'),('years@anchor_forge',3,'ev6_anchor_back','the old picture'),('anchor_hammer',8,'ev6_anchor_home','rig'),('hammer_rings',6,'ev6_hammer','rig'),('asleep',8,'ev6_post','rig')]]
ids['beds']={'west_now':dict(loops=['wind_grave','blaze'],once=['wood_crack','iron_groan','branch'],note='ash; the anvil far off, as many strokes as brothers stand'),
 'west_past':dict(loops=['leaves','crickets'],once=['horse_breath','chain','dog'],note='warm; one hoist creaks'),
 'forge_now':dict(loops=['deep','chain'],once=['settle','iron_groan','plates_rattle'],note='the strokes, near; when Gareth stops, nothing'),
 'forge_past':dict(loops=['furnace','bellows'],once=['hammer','quench','chain'],note='loud and alive; after ev6_let_go the hammer never falls again')}
ids['newSounds']=['wood_crack_far','iron_groan','horse_breath','furnace','bellows','quench','plates_rattle','slab_slide','thaw_fire','portcullis','grate_fall','big_chain','valve','plate_turn','hook_throw','hook_shield','iron_dull','iron_glow','molten_drop','heat_rise','shield_set','shield_bash','shield_ram','ray_light','gust_warn','gust','clasp_open','clasp_shut','axe_stick','charge_scrape','dawn_line','dawn_note','dawn_wall','dawn_fall','relief_note']
ids['beds']['west_now']['once'][0]='wood_crack_far'
ids['sequences']=seq
FL=list(fl)
def pre(o):
  "flag names get the fixed prefix p4_ (only where a flag is meant)"
  s=o
  for f in FL:
    if f=='p4_open': continue
    s=re.sub(r'(?<![A-Za-z0-9_@])'+f+r'(?![A-Za-z0-9_])','p4_'+f,s)
  return s
_j=pre(json.dumps(ids,ensure_ascii=False)); ids=json.loads(_j)
def dump(d):
  out=['{']; ks=list(d)
  j=lambda v: json.dumps(v,ensure_ascii=False,separators=(', ',': '))
  for n,k in enumerate(ks):
    v=d[k]; c=',' if n<len(ks)-1 else ''
    if isinstance(v,dict) and v and any(isinstance(x,(dict,list)) or len(j(v))>200 for x in v.values()):
      out.append(f'  "{k}": {{'); it=list(v.items())
      for m,(a,x) in enumerate(it): out.append(f'    {j(a)}: {j(x)}'+(',' if m<len(it)-1 else ''))
      out.append('  }'+c)
    elif isinstance(v,list) and v and isinstance(v[0],dict):
      out.append(f'  "{k}": ['); 
      for m,x in enumerate(v): out.append('    '+j(x)+(',' if m<len(v)-1 else ''))
      out.append('  ]'+c)
    else: out.append(f'  "{k}": {j(v)}{c}')
  return '\n'.join(out+['}'])
if __name__=='__main__':
  t=dump(ids); json.loads(t); print(len(t.encode()),len(t))
