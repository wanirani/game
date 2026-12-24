import re,json,sys
from beats import B
from ids import ids,dump,pre
R=open
rows=[
(210,213,'에슈빌 · tonight','seven far strokes; the book; Hadwin gives the fire-pot; the west gate opens','—',[],24),
(213,218,'서쪽 들길 · tonight','the road ends in violet fog; Sera opens it; bones stand up in the light, ghosts circle outside it','N1: 안개가 걷힌다 (the lantern parts fog) (@214)',[('road_bones',214,215),('road_ghosts',216,217)],40),
(218,222,'불탄 목장 → 요새 마당 · tonight','Greta over the embers; the first chain smith; up the slope; the ditch: the bridge has burnt twice','N2: 사슬 갈고리 (guard it, or fly along it) (@219.5)',[('ranch_chain',219.5,220.5)],62),
(222,228,'요새 마당 · 목장 · 1697','**X1**: one lamp in the great yard, Osvin; down to the ranch for the stone; the dead round the cart; back; the slab goes over','N3: 민다 (lean on a marked stone) (@226)',[('cart_corpses',223.2,225)],78),
(228,231,'요새 마당 · tonight','over the mossy slab; two smiths, one hook in the air at a time; the letter on the wall','—',[('yard_smiths',228.5,230.5)],34),
(231,235,'당번방 · tonight','the first burnt brother: black iron, glowing iron; he rises and walks back to his post; the roster stone; the still fire in the door','N4: 검은 쇠, 달아오른 쇠 (@232)',[('post_rolf',232,233.5)],40),
(235,239,'위층 · 샛문 · tonight','the look down on the captain; falling grates; Bran under the gate; a minute with his back to ours','—',[('gate_rush',236.5,238.5)],46),
(239,247,'샛문 · 큰 대장간 · 1697','**X2**: the stone under the gate; down the great stair; three blows at white heat: the clasp','—',[('side_dead',240,241),('stair_armor',242,243.3),('forge_dead',244,245.5)],84),
(247,251,'샛문 · 당번방 · tonight','Bran sits on the stone. Four bones come out of the coal passage: called for the first time, he lands and all four fall. Back to 롤프: the first relief, six strokes','N5: 브란을 부른다, 교대 (@247)',[('coal_bones',247.4,247.9),('rolf_again',249,250)],52),
(251,257,'저울방 · tonight','the twins cover one another; two plates: Bran on one, the hunter on the other','N6: 해 무늬 (Bran stands where he is put) (@254.5)',[('post_twins',252,254.5)],44),
(257,260,'위층 동쪽 · tonight','fire without a pause; the red still chain; 베른 throws coals; the look down the plate and the drop to the bell','—',[('post_bern',257.5,259)],38),
(260,268,'큰 대장간 · 1697','**X3**: three strokes to guard; the chain; the whip holds him; the open pot','—',[('chain_waves',260.8,264.8)],56),
(268,276,'위층 · 불길 회랑 · tonight — **Bran**','the whip on the cut chain, over the hole; the hammer is lent; **the player is Bran**: the ram, 로렌 thrown back, 마커스, and the last fire driven home by six shields','N7: 브란으로 걷는다 (@270) · N8: 새벽 서약 (@275.3)',[('gap_bats',268.3,269),('corridor_bones',271,271.7),('post_loren',272,273),('post_markus',274,275),('fire_bones',275.3,275.8)],76),
(276,278,'식힘방 · tonight','candle, Rook, the fallen door: the way back up stays open','—',[],30),
(278,288,'용광로의 닻 · tonight — **Bran** at the end','the seventh stroke does not fall; the clasp opens when a shield takes the charge; the handover; three charges; the bare face','N9: 돌진과 목가리개 (@278.5)',[('captain',278.5,287)],20),
(288,293,'용광로의 닻 · 1697 → tonight','**X4**: Osvin alone at the rope; the door; the player answers the oath; tonight Bran answers with the hammer','—',[('door_dead',288.8,290.5)],24),
(293,296,'서쪽 들길 · tonight','both callers in one fight: her light for the fog, his shield for the gap; the choice whom to call; the great blow full','—',[('road_dead',293.5,295.5)],22),
(296,300,'대장간 · 흑묘 여관 · tonight','the hammer comes home and rings once; five bowls; the player stands on Bran\'s post; the card','—',[],40)]
G={g['id']:g for g in ids['enemyGroups']}
KN={k:v['name'] for k,v in ids['kinds'].items()}; KN.update(skeleton_soldier='skeleton',plague_corpse='plague dead',skeleton_mage='mage',grave_ghost='grave ghost',bat='bat',gravekeeper_armor='grave armour')
def kinds(g): return ' + '.join(f'{n} {KN[k]}' for k,n in g['kinds'].items())
films={f['id']:f['secs'] for f in ids['films']}
def mn(x): 
    try: return float(x)
    except: return None
out=['| min | place · night | the player does | new (N#) | fight | story beats | flags set | hand (s) |','|---|---|---|---|---|---|---|---|']
W=T=F=0
for k,(a,b,pl,do,new,fi,w) in enumerate(rows):
    bs=[x for x in B if mn(x[1]) is not None and a<=mn(x[1])<b or (k==len(rows)-1 and mn(x[1])==b)]
    t=sum(sum(1.2+0.085*len(l) for l in x[7].splitlines()) for x in bs)
    for x in bs:
        for f in re.findall(r'\*film\* `(\w+)`',x[5]): t+=films[f]
    t=round(t); f=sum(G[g]['aim'] for g,_,_ in fi); W+=w;T+=t;F+=f
    fg=' · '.join(f'@{x}–{y} `{g}` {kinds(G[g])}' for g,x,y in fi) or '—'
    fl=' '.join(f'`{pre(z)}`' for x in bs for z in x[6]) or '—'
    out.append(f"| {a}–{b} | {pl} | {do} | {new} | {fg} | {' '.join('`'+x[0]+'`' for x in bs)} | {fl} | w{w} t{t} F{f} |")
out.append(''); out.append(f'Sum by hand: walking {W} s, talk and film {T} s, fights {F} s = **{round((W+T+F)/60)} minutes** at best speed; with looking about, falls and the candle about 45; a first visit about 70. (The table is written by adding up lines, films and aims; to be measured in round 5.)')
MIN='\n'.join(out)
new=[]
for r in rows:
    for m in re.findall(r'N(\d): ([^(@]+)',r[4]): new.append(m[1].strip())
grp=['| group | where · when | who | how they come | aim (s) | stands while |','|---|---|---|---|---|---|']
for r in rows:
    for g,x,y in r[5]:
        q=G[g]; grp.append(f"| `{g}` | `{q['area']}` · {x} | {kinds(q)} | {q['arrive']} | {q['aim']} | {'`'+pre(q['stands'])+'`' if 'stands' in q else '—'} |")
films_t='\n'.join(f"| `{f['id'].split('@')[0]}` | {f['secs']} | `shots.{f['id']}` in §9 | {f['falls']} |" if '@' not in f['id'] else f"| years over `{f['id'].split('@')[1]}` | {f['secs']} | the built film: leaves, snow, moss, the bell stays | {f['falls']} |" for f in ids['films'])
less='\n'.join(f"| `{k}` | {p['label']} | {p['tip']} | `{p['until']}` |" for k,p in ids['prompts'].items())
S={'wood_crack_far':'dry crack, low pass 1.8 kHz, long room','iron_groan':'two detuned low saws bending down 6 %, 1.4 s','horse_breath':'noise through 300–900 Hz, two puffs','furnace':'brown noise loop, slow swell 0.3 Hz','bellows':'noise swell in 0.9, out 1.3, leather creak','quench':'white hiss 1.2 s falling from 6 to 1.5 kHz','plates_rattle':'five short tin clicks, random','slab_slide':'grain noise 120–700 Hz rising, end thud 60 Hz','thaw_fire':'reversed flame, then a soft burst','portcullis':'chain clicks at 14 a second, end clang','grate_fall':'chain run 0.3 s, iron clang 220 Hz','big_chain':'link row at 9 a second, pitch 0.6','valve':'long squeal, then the fire falls in pitch','plate_turn':'one small silver ring 1.9 kHz, 0.5 s','hook_throw':'whistle rising 0.7 s, chain run','hook_shield':'clang and slack chain','iron_dull':'clang low passed at 700 Hz, 0.12 s','iron_glow':'bright clang 2.4 kHz with sizzle','molten_drop':'three tiny hisses','heat_rise':'thin rising tone 0.6 s','shield_set':'thud 55 Hz, iron ring 180 Hz','shield_bash':'clang 0.7, sub, thud','shield_ram':'steps, then the bash row with rubble','ray_light':'five notes of one scale, by count','gust_warn':'breath in, 0.5 s','gust':'flame roar 1.6 s, splits left and right on the shield','clasp_open':'one clear high bell note over a spring','clasp_shut':'dry click','axe_stick':'deep chop into stone, shaking iron','charge_scrape':'iron on stone, twice','dawn_line':'drawn low string','dawn_note':'six bell notes','dawn_wall':'many feet, one step','dawn_fall':'anvil stroke with the seventh note, long room','relief_note':'low bronze note and a breath out'}
assert set(S)==set(ids['newSounds']),set(S)^set(ids['newSounds'])
snd='All by formula (no file is bought). '+' · '.join(f'`{k}` {v}' for k,v in S.items())+'. Seven dawn notes and the seven strokes use one scale: whoever listens hears the brothers in both.'
a=R('a.md').read(); c=R('c.md').read(); d=R('d.md').read()
# 8.1
s8=[f"## 8. The story beats\n\n### 8.1 The sequences ({len(B)}; ids `ev6_*`)\n\nForms as in PIECE2 §8.1. `on` uses the names of DATA_FORMAT; `play.<x>` are the rules' events with one plain object. Once each unless the row says \"not once\". `gotoArea` and `bellCross` are always last. A scene at a bell starts on `section.enter`. \"wakes\" = the group stands up after the last line. Films and camera wishes: §8.4 and `shots`. Objectives, notices, lessons by id: §9.\n",'| # | id | min | on · condition | where | who speaks | what happens | flags |','|---|---|---|---|---|---|---|---|']
for i,x in enumerate(B,1):
    fl=' '.join(f'`{pre(z)}`' for z in x[6]) or '—'
    s8.append(f"| {i} | `{x[0]}` | {x[1]} | {pre(x[2])} | {x[3]} | {x[4]} | {pre(x[5])} | {fl} |")
s8.append("\n### 8.2 The words, whole\n\n`｜` breaks the line inside one page. 카엘 in round brackets = his thought. Nothing here is a sample: these are the lines.\n\n```ko")
for x in B:
    if x[7]: s8.append(f"[{x[0]}]\n{x[7]}\n")
s8[-1]=s8[-1].rstrip(); s8.append('```')
md=a.replace('@@MINUTES@@',MIN).replace('@@NEWLIST@@',' · '.join(new)).replace('@@GROUPS@@','\n'.join(grp))+'\n'+'\n'.join(s8)+'\n'
md+=c.replace('@@FILMS@@',films_t).replace('@@SOUNDS@@',snd)
md+='\n## 9. The ids\n\nThe tables are written from this block (`node tools/v2/piece2_tables.mjs --piece 4`), never typed. Extra keys of this piece: `shutIf` / `says` on exits and hot spots (§10.1), `knights`, `stillFires`, `suns`, `leans`, `plates`, `grates`, `flames` (the world and the rules read them), `changedExits` (rows of piece 1 that get a new goal), `modelsNamed` (new bodies whose names already stand in `char3d/standins.js`), `tables`, `check` (what the two tools need).\n\n```json ids\n'+dump(ids)+'\n```\n'
md+=d.replace('all 86 sequences',f'all {len(B)} sequences')
assert '@@' not in md, re.findall('@@.*',md)
R('/home/user/game/docs/v2/PIECE4.md','w').write(md)
print(len(md.encode()),'bytes',len(B),'beats; hand',W,T,F)
