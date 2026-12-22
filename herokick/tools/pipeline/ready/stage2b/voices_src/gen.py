# gen.py — builds the request list (same file here and in the hosted sandbox). usage: gen.py out.json takes key[:rate[:pitch]] ...
import json,sys
V={ # hero: (voice id, preset name, language word, identity)
'yi_sunsin':('573e5163-59b3-4926-aab1-951ef2985f81','Harrison','Korean',"Korean naval commander in his early fifties. Low, dark, resonant chest voice with calm iron will; it carries across a ship's deck like a roar but stays deep, never shrill."),
'gwanggaeto':('d603a8cd-3fe1-55e0-9245-617a2589131e','Barrett','Korean',"Young Korean warrior king in his early thirties. Deep, huge, wide-chested voice with raw fire and cavalry-charge energy."),
'gang_gamchan':('e2a2d2e6-9ed2-59cd-82af-feaa27f8a678','Grady','Korean',"Korean commander in his seventies. Old, dry, slightly raspy voice with a kindly twinkle that snaps into steel."),
'sejong':('30fc8796-ceb6-4a66-b3a7-4a145ef7f346','Arthur','Korean',"Korean king in his forties. Warm, clear, bright baritone of a scholar, generous and firm."),
'seondeok':('3811e986-0891-47cf-a1f5-78a1d62a547a','Imogen','Korean',"Korean queen in her forties. Serene, clear, mature voice with dignity and a bright steel edge, never girlish."),
'charlemagne':('d9d5c263-f84e-4752-97b5-3750fcc6fd2f','Alistair','French',"Old French king in his sixties. Huge, fatherly, bell-like bass voice that fills a stone hall."),
'roland':('472a562a-4c33-5114-8210-d6ffa1e4e2c5','Ian','French',"Young French knight in his twenties. Ardent, noble, ringing voice burning with loyalty."),
'jeanne_darc':('c25f78a0-714e-42af-8da3-a399cef94968','Hana','French',"French soldier girl, eighteen years old, leading from the front. Pure, brave, sincere, strong clear voice; honest and firm, not cute, not breathy."),
'napoleon':('04e867c7-9e41-5cff-80d3-5284e74d7bd1','Luc','French',"French general in his thirties. Clipped, brilliant, razor-sharp commanding voice with absolute certainty and hard consonants."),
'dartagnan':('f1e8226e-2248-4d5f-b43c-0a79e9949dbf','Andre','French',"French musketeer in his twenties. Swaggering, witty, agile voice with a grin, very high energy."),
}
L={ # file stem: (hero, text, direction)
'yi_sunsin_shout':('yi_sunsin','물러서지 마라!',"Battle order thrown across the deck with full force, explosive first syllable"),
'yi_sunsin_goal':('yi_sunsin','바다는 우리가 지킨다!',"Proud victory cry, steady and mighty, not boastful"),
'yi_sunsin_hit':('yi_sunsin','이쯤은 견딘다!',"Growled defiantly through clenched teeth, short and tough"),
'sp_uldolmok_whirlpool':('yi_sunsin','아직 열두 척의 배가 있다!',"Low and dangerous on the first word, then rising like a tidal wave into a full roar at the end"),
'sp_turtle_ship_charge':('yi_sunsin','필사즉생, 거북선 출진!',"Solemn vow, then at once a thunderous launch order, the last two words are the loudest"),
'gwanggaeto_shout':('gwanggaeto','달려라 고구려!',"Cavalry charge battle cry at full power"),
'gwanggaeto_goal':('gwanggaeto','고구려의 기상을 보았느냐!',"Triumphant roar, chin up, fast and unstoppable"),
'gwanggaeto_hit':('gwanggaeto','제법이로구나!',"Bold half-laughing bark that respects a strong rival"),
'sp_earth_cleaver':('gwanggaeto','대지를 갈라 길을 열어라!',"Colossal finishing-move roar, heavy accent on the first beat, power all the way to the end"),
'gang_gamchan_shout':('gang_gamchan','바람이 바뀐다!',"Sudden battlefield call, eyes lighting up, sharp and loud"),
'gang_gamchan_goal':('gang_gamchan','별이 떨어진 자리로구나!',"Delighted old man's triumphant cry, a smile under the words"),
'gang_gamchan_hit':('gang_gamchan','어이쿠 허리야!',"Comic old-man grumble, surprised and funny, never real pain"),
'sejong_shout':('sejong','백성을 위하여!',"Bright resolute rallying cry at full voice"),
'sejong_goal':('sejong','온 백성과 나눌 기쁨이로다!',"Open joyful proclamation to a full courtyard, fast and glowing"),
'sejong_hit':('sejong','방심하였구나!',"Surprised exclamation, composed again right away"),
'sp_hunmin_28':('sejong','스물여덟 자를 만드노니!',"Mighty ceremonial finishing-move call, each word struck like a drum, growing to a loud end"),
'seondeok_shout':('seondeok','별빛을 따르라!',"Clear royal command carried upward at full voice"),
'seondeok_goal':('seondeok','하늘이 알려 준 골이니라!',"Certain, radiant victory call with a small smile, strong projection"),
'seondeok_hit':('seondeok','별이 흔들렸네!',"Startled exclamation, dignity kept"),
'sp_cheomseongdae_meteor':('seondeok','별똥별이여, 길을 밝혀라!',"Finishing-move incantation: starts intense and low, bursts open into a powerful call on the last word"),
'charlemagne_shout':('charlemagne','Levez les boucliers !',"Hall-filling battle order, booming"),
'charlemagne_goal':('charlemagne','Le royaume tient bon !',"Hearty booming victory cry of a proud grandfather king"),
'charlemagne_hit':('charlemagne','À mon âge, vraiment !',"Loud humorous grumble, indignant"),
'roland_shout':('roland','Durandal, frappe !',"Calls his sword by name like a thunderbolt, hard explosive finish"),
'roland_goal':('roland','Sire, ce but est pour vous !',"Glowing loyal victory cry, full voice"),
'roland_hit':('roland','Pas encore le cor !',"Stubborn defiant bark, short of breath but unbroken"),
'sp_rolands_breach':('roland','Je fends la montagne !',"Heroic finishing-move cry, one long rising line that lands like a sword blow"),
'jeanne_darc_shout':('jeanne_darc','En avant, sans peur !',"Leading the charge, bright fearless battle cry at full voice"),
'jeanne_darc_goal':('jeanne_darc',"C'est notre courage à tous !","Grateful triumphant cry, voice full of heart"),
'jeanne_darc_hit':('jeanne_darc','Je me relève !',"Determined, getting back up, strong resolve"),
'sp_orleans_dawn':('jeanne_darc',"L'aube chasse la nuit !","Finishing-move cry of hope growing louder word by word to a powerful end"),
'napoleon_shout':('napoleon',"À l'attaque !","Snapped attack order, instant, explosive"),
'napoleon_goal':('napoleon','La victoire aux plus tenaces !',"Cool imperious triumph, loud and proud"),
'napoleon_hit':('napoleon','Changeons de plan !',"Irritated sharp bark, already thinking ahead"),
'sp_toulon_cannonade':('napoleon','Pointez, feu !',"Gun drill: tense clipped first word, then an explosive fire order"),
'sp_emperors_battery':('napoleon',"Impossible n'est pas français !","Grand finishing-move declaration, slow burn on the first word, then full imperial pride, thunderous end"),
'dartagnan_shout':('dartagnan','En garde !',"Fencing challenge with playful bite, explosive"),
'dartagnan_goal':('dartagnan','Touché, un point pour moi !',"Flamboyant victory cry, a bow in the voice, quick"),
'dartagnan_hit':('dartagnan','Oh, mon chapeau !',"Mock-tragic outcry over his hat, comic"),
'sp_musketeer_lunge':('dartagnan','Un, deux, trois, touche !',"Rapid-fire fencing count, each word sharper and louder, the last one a strike"),
}
ALT={'Gideon':'1ad38ba4-9cc4-4f2f-9fde-b0fefdf67ae5','Sterling':'dc382508-c8bd-443c-8cb2-46e57b8d2e6f','Harrison':'573e5163-59b3-4926-aab1-951ef2985f81','Barrett':'d603a8cd-3fe1-55e0-9245-617a2589131e'}
DEEP=" Native {} pronunciation. One single breath, no pauses, punchy arcade fighting-game battle roar from the chest, loud but low-pitched, heavy and deep, never high or thin, not narration."
MID=' Native {} pronunciation. One single breath, no pauses, punchy arcade fighting-game shout from a king: warm, round, full chest voice in a middle-low register, powerful but never high, thin or strained, not narration.'
WARM={'sejong'}
LOW={'yi_sunsin','gwanggaeto','charlemagne'}
TAIL=" Native {} pronunciation. One single breath, no pauses, punchy arcade fighting-game shout, loud and open-throated, not narration."
def req(stem,takes,rate=0,pitch=0,alt=''):
    h,t,d=L[stem]; vid,_,lang,ident=V[h]
    if alt: vid=ALT[alt]
    st=ident+' '+d+'.'+(DEEP if h in LOW else MID if h in WARM else TAIL).format(lang)
    assert len(st)<=500,(stem,len(st))
    p=dict(model='seed_audio_1_5',prompt=t,format='wav',sample_rate=44100,voice_type='preset',voice_id=vid,voice_style=st,speech_rate=int(rate),pitch_rate=int(pitch))
    if takes>1: p['batch_size']=takes
    return p
if __name__=='__main__':
    out,takes=sys.argv[1],int(sys.argv[2]); R=[]
    keys=list(L)
    sel=sys.argv[3:] or keys
    for s in sel:
        a=s.split(':'); R.append(dict(index=keys.index(a[0]),params=req(a[0],takes,*(a[1:]))))
    json.dump(dict(requests=R),open(out,'w'),ensure_ascii=False,indent=0); print(len(R),[r['index'] for r in R],max(len(r['params']['voice_style']) for r in R))
