"""prep.py rawdir outdir : chosen takes → mono 44.1 kHz float wav, silences inside a line longer than 0.20 s shortened to 0.18 s (nothing else is removed)"""
import sys,os,subprocess,json,numpy as np
sys.path.insert(0,os.path.dirname(os.path.abspath(__file__))); sys.dont_write_bytecode=True; import gen
SR=44100; keys=list(gen.L)
TAKE=dict(yi_sunsin_shout=4,yi_sunsin_goal=0,yi_sunsin_hit=0,sp_uldolmok_whirlpool=0,sp_turtle_ship_charge=1,gwanggaeto_shout=4,gwanggaeto_goal=0,gwanggaeto_hit=1,sp_earth_cleaver=0,
 gang_gamchan_shout=2,gang_gamchan_goal=3,gang_gamchan_hit=3,sejong_shout=6,sejong_goal=9,sejong_hit=7,sp_hunmin_28=6,seondeok_shout=0,seondeok_goal=2,seondeok_hit=0,sp_cheomseongdae_meteor=1,
 charlemagne_shout=0,charlemagne_goal=1,charlemagne_hit=1,roland_shout=0,roland_goal=0,roland_hit=0,sp_rolands_breach=0,jeanne_darc_shout=1,jeanne_darc_goal=1,jeanne_darc_hit=1,sp_orleans_dawn=0,
 napoleon_shout=4,napoleon_goal=0,napoleon_hit=0,sp_toulon_cannonade=0,sp_emperors_battery=0,dartagnan_shout=2,dartagnan_goal=1,dartagnan_hit=0,sp_musketeer_lunge=2)
# review VOI-2: take 113 starts with 0.5 s of breath and is a little long for a hit line: cut there, 7 % faster, pitch kept
FIX=dict(gang_gamchan_hit=['-ss','0.49','-af','rubberband=tempo=1.07:formant=preserved:pitchq=quality:transients=mixed'])
def load(p,extra=()):
    b=subprocess.run(['ffmpeg','-v','error','-nostdin','-i',p,*extra,'-ar',str(SR),'-f','f32le','-'],capture_output=True).stdout
    return np.frombuffer(b,'<f4').reshape(-1,2).mean(1).astype(np.float64)
def tighten(x,keep=.18,minlen=.20,thr=-42):
    h=int(.005*SR); n=len(x)//h; r=np.sqrt((x[:n*h].reshape(n,h)**2).mean(1)); r=20*np.log10(r/r.max()+1e-9)
    on=np.where(r>thr)[0]; cuts=[]; i=on[0]
    q=r<=thr; j=on[0]
    while j<on[-1]:
        if q[j]:
            k=j
            while q[k]: k+=1
            if (k-j)*.005>minlen: cuts.append((j*h,k*h))
            j=k
        else: j+=1
    out=[];p=0;f=int(.008*SR); info=[]
    for a,b in cuts:
        drop=(b-a)-int(keep*SR); 
        m0=a+int(keep*SR*.45); m1=m0+drop       # the cut sits inside the silence, away from the decay before and the onset after
        y=x[p:m0+f].copy(); y[-f:]*=np.linspace(1,0,f)
        if out: y[:f]*=1
        out.append((y,f)); info.append((float(round((a-on[0]*h)/SR,2)),float(round((b-a)/SR,3)),keep)); p=m1
        x=x.copy(); x[p:p+f]*=np.linspace(0,1,f)
    z=np.zeros(0)
    for y,f_ in out:
        if len(z): z=np.concatenate([z[:-f],z[-f:]+y[:f],y[f:]])
        else: z=y
    y=x[p:]
    z=np.concatenate([z[:-f],z[-f:]+y[:f],y[f:]]) if len(z) else y
    return z,info
if __name__=='__main__':
    raw,outd=sys.argv[1:3]; os.makedirs(outd,exist_ok=True); rep={}
    for s in keys:
        i=keys.index(s)*10+TAKE[s]; x,info=tighten(load(f'{raw}/{i:03d}.wav',FIX.get(s,())))
        subprocess.run(['ffmpeg','-v','error','-y','-f','f32le','-ar',str(SR),'-ac','1','-i','-','-c:a','pcm_f32le',f'{outd}/{s}.wav'],input=x.astype('<f4').tobytes())
        rep[s]=dict(take=i,gaps=info,**({'fix':FIX[s]} if s in FIX else {}))
        if info: print(s,i,info)
    json.dump(rep,open(f'{outd}/prep.json','w'))
