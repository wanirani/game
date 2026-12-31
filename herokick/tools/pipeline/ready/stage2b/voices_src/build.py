"""build.py : preview mp3s + voices_list.txt + voices.json from the finished files (scratch helper, copied to ready/stage2b/voices_src)"""
import json,os,re,subprocess,sys,numpy as np
sys.path.insert(0,'/home/user/game/herokick/tools/pipeline'); import audio_finish as A
import gen,gen_r1,gen_r3,prep,cost
HK='/home/user/game/herokick'; RD=f'{HK}/tools/pipeline/ready/stage2b'; V=f'{RD}/assets/audio/voice'; PV=f'{RD}/preview'
D=json.load(open(f'{HK}/tools/pipeline/voice_lines.json')); L={l['file'].split('/')[-1][:-4]:l for l in D['lines']}
RO=json.load(open(f'{HK}/src/data/roster.json')); NAME={h['id']:h['name'] for h in RO['heroes']}; SP={s['id']:s for s in RO['specials']}
keys=list(gen.L); J={int(a):c for a,b,c in (l.split() for l in open('jobs.txt') if l.strip())}
LED=json.load(open('_l.json')); M={int(k):v for k,v in json.load(open('allm.json')).items()}; C=json.load(open('chk.json'))
T=json.load(open('_asr.json'))['T']; PR=json.load(open(f'{HK}/tools/pipeline/.work/inbox/stage2b/voices/prep/prep.json'))
F={}
for l in open('asr_final.txt'):
    p=[x.strip() for x in l.split('|')]
    if len(p)>3: F[p[0][:-4]]=p[2]
KIND=dict(shout='기합',goal='골',hit='맞음',shot='슛 필살기',ultimate='궁극기')
# rate / pitch really sent per take (from the request commands of the recording session)
SENT={}
def put(s): 
    for q in s.split():
        a=q.split(':'); SENT[int(a[0])]=(int(a[1]),int(a[2]))
put('0:0:0 1:0:0 50:0:0 51:0:0 90:0:0 91:0:0 120:0:0 121:0:0 160:0:0 161:0:0 200:0:0 201:0:0 230:0:0 231:0:0 270:0:0 271:0:0 310:0:0 311:0:0 360:0:0 361:0:0')
put('2:0:-4 3:0:0 52:0:-5 53:0:0 312:0:-3 362:0:2')
put('10:0:-3 11:0:-3 20:10:-3 21:10:-3 30:0:-3 31:0:-3 40:0:-3 41:0:-3 60:0:-4 61:0:-4 70:10:-4 71:10:-4 80:0:-4 81:0:-4 100:0:0 101:0:0 110:10:0 111:10:0 130:0:1 131:0:1 140:10:1 141:10:1 150:0:1 151:0:1 170:0:0 171:0:0 180:10:0 181:10:0 190:0:0 191:0:0 210:0:0 211:0:0 220:10:0 221:10:0 240:0:0 241:0:0 250:10:0 251:10:0 260:0:0 261:0:0 280:0:0 281:0:0 290:10:0 291:10:0 300:0:0 301:0:0 320:0:-3 321:0:-3 330:10:-3 331:10:-3 340:0:-3 341:0:-3 350:0:-3 351:0:-3 370:0:2 371:0:2 380:10:2 381:10:2 390:0:2 391:0:2 4:0:-3 5:0:-3 54:0:-4 55:0:-4 124:0:1 125:0:1 314:0:-3 364:0:2')
put('172:5:0 173:5:0 392:25:2 393:25:2 126:0:-2 127:0:-2 136:0:-2 137:0:-2 146:0:-2 147:0:-2 156:0:-2 157:0:-2 138:25:-1 139:25:-1')
assert set(SENT)==set(J)
def req(i):
    s=keys[i//10]; r,p=SENT[i]
    if i in (3,53): return gen_r3.req(s,1,r,p,'Sterling' if i==3 else 'Gideon')
    g=gen_r1 if i%10<2 and s.endswith('_shout') else gen if s in ('sejong_shout','sejong_goal','sejong_hit','sp_hunmin_28') and i%10>5 else gen_r3
    return g.req(s,1,r,p)
def led(i): return next(e for e in LED if J[i] in (e['job_id'] or '').split(','))
WHY=json.load(open('why.json'))
def main():
    rows=[]; times={}; txt=['영웅 목소리 미리 듣기 (2단계 b, 2026-12-22)','게임 파일을 그대로 이어 붙이고 전체를 7 dB 키웠다 (게임 안의 크기는 목소리 음량으로 정한다). 줄 사이는 0.6초.',
      '? 표시: 받아쓰기가 흔들렸거나 재 본 값이 걸리는 줄. 귀로 꼭 확인할 것.','']
    for team,lang,fn in(('대한민국','Korean','voices_kor'),('프랑스','French','voices_fra')):
        out=[np.zeros(int(.3*A.SR))]; t=.3; txt+= [f'[{fn}.mp3] {team}','시각    영웅          쓰임        대사  →  뜻(화면 자막)']
        for s in keys:
            h=gen.L[s][0]
            if gen.V[h][2]!=lang: continue
            x=A.decode(f'{V}/{s}.mp3',1)[:,0]; l=L[s]; times[s]=(fn,round(t,2)); q='? ' if WHY[s].get('ear') else '  '
            txt.append(f"{int(t//60)}:{t%60:04.1f} {q}{NAME[h]:<7s} {KIND[l['kind']]:<5s} {('['+SP[l['specialId']]['name']+'] ') if l.get('specialId') else ''}{l['line']}"+(f"  →  {l['subtitle']}" if lang=='French' else '')+(f"   ({WHY[s]['earKo']})" if WHY[s].get('ear') else ''))
            out+= [x,np.zeros(int(.6*A.SR))]; t+=len(x)/A.SR+int(.6*A.SR)/A.SR
        y=np.concatenate(out)*10**(7/20); assert abs(y).max()<.98,abs(y).max()
        A.encode_mp3(y[:,None].astype('<f4'),f'{PV}/{fn}.mp3',96); txt+= [f'전체 {len(y)/A.SR:.1f}초','']; print(fn,round(len(y)/A.SR,1),'s peak',round(A.db(abs(y).max()),1))
    open(f'{PV}/voices_list.txt','w',encoding='utf-8').write('\n'.join(txt))
    for s in keys:
        i=keys.index(s)*10+prep.TAKE[s]; h=gen.L[s][0]; l=L[s]; p=req(i); c=C[s]; tk=[n for n in sorted(J) if keys[n//10]==s]
        assert p['prompt']==l['line'] and p['voice_id']==gen.V[h][0]
        rows.append(dict(file=f'tools/pipeline/ready/stage2b/assets/audio/voice/{s}.mp3',gamePath=f'assets/audio/voice/{s}.mp3',heroId=h,kind=l['kind'],**({'specialId':l['specialId']} if l.get('specialId') else {}),line=l['line'],subtitle=l['subtitle'],
          prompt=p['prompt'],model=p['model'],params={k:v for k,v in p.items() if k not in('model','prompt')},job=J[i],credits=round(cost.unit(s),2),ledger=led(i)['id'],take=i,raw=f'tools/pipeline/.work/inbox/stage2b/voices/raw/{i:03d}.wav',
          why=WHY[s]['why'],otherTakes=[dict(take=n,job=J[n],credits=round(cost.unit(s),2),ledger=led(n)['id'],speechRate=SENT[n][0],pitchRate=SENT[n][1]) for n in tk if n!=i],
          sec=c['sec'],limitSec=c['limit'],lufsM=c['lufsM'],peakDb=c['peakDb'],kbps=48,bytes=c['bytes'],medianPitchHz=round(M[i]['f0med']),pausesShortened=PR[s]['gaps'],
          heard=dict(rawTurbo=(re.split(r' \| ',T[str(i)][0])[3] if str(i) in T else None),finalSmall=F.get(s)),status=WHY[s].get('status','good'),**({'ear':WHY[s]['ear']} if WHY[s].get('ear') else {}),preview=dict(file=times[s][0]+'.mp3',at=times[s][1])))
    v=[e for e in LED if e['args'].startswith('stage2b voices')]; tot=round(sum(e['charged'] for e in v),2)
    cast={h:dict(preset=gen.V[h][1],voiceId=gen.V[h][0],pitchRate=sorted({SENT[r['take']][1] for r in rows if r['heroId']==h}),speechRate=sorted({SENT[r['take']][0] for r in rows if r['heroId']==h}),medianPitchHz=int(np.median([r['medianPitchHz'] for r in rows if r['heroId']==h]))) for h in gen.V}
    doc=dict(part='voices',date='2026-12-22',cap=25,credits=tot,ledger=[e['id'] for e in v],
      ledgerCheck=f'{len(J)} recording jobs + 6 engine trials = {len(J)+6} jobs, each in exactly one charged ledger line of phase 2, charged = quoted. The provider list of transactions was compared only for the six trials (0.64); the rest was not compared again because this part ran without any provider call.',
      engineTest=[dict(take=e['args'].split(': ')[1],model=e['model'],job=e['job_id'],credits=e['charged'],ledger=e['id']) for e in v if ' trial ' in e['args']],
      engineWhy='seed_audio_1_5: real shout energy, a style text per voice, 44.1 kHz wav, 0.08 per 15 letters; elevenlabs_v4 was equally clear but cost 3 times as much; qwen_audio_tts sounded flat by its pitch track and clipped 5 samples',
      casting=cast,castingTried=[dict(heroId='yi_sunsin',preset='Sterling',take=3),dict(heroId='gwanggaeto',preset='Gideon',take=53)],
      build=['prep.py: stereo to mono, pauses inside a line longer than 0.20 s shortened to 0.18 s (6 lines), nothing else removed, no time-stretch','audio_finish.py one <wav> --key audio/voice/<name>.mp3 --assets tools/pipeline/ready/stage2b/assets --target -25.6','build.py: previews, list and this file'],
      loudness=dict(target=-25.6,unit='LUFS-M max',spread=round(max(r['lufsM'] for r in rows)-min(r['lufsM'] for r in rows),1)),totalSec=round(sum(r['sec'] for r in rows),1),totalKB=round(sum(r['bytes'] for r in rows)/1024,1),
      speechCheck='rawTurbo = large-v3-turbo on the raw take (earlier session), finalSmall = small model on the finished mp3 (this computer). Number words may come back as digits; cor and corps sound the same in French.',
      files=rows,wiring=json.load(open('wiring.json')))
    json.dump(doc,open(f'{RD}/voices.json','w',encoding='utf-8'),ensure_ascii=False,indent=1); print(len(rows),'rows',tot,'credits',doc['totalSec'],'s',doc['totalKB'],'KB'); print(json.dumps(cast,ensure_ascii=False))
    print('\n'.join(txt))
if __name__=='__main__': main()
