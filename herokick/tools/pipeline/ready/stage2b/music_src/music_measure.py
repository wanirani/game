"""music measure + spectrogram. usage: an.py out.png file [file...]  (numpy + PIL + ffmpeg)"""
import sys, subprocess, re, json, math, os
import numpy as np
from PIL import Image, ImageDraw
SR=44100
def dec(p, ch=2, sr=SR):
    r=subprocess.run(['ffmpeg','-v','error','-i',p,'-f','f32le','-ac',str(ch),'-ar',str(sr),'-'],capture_output=True)
    return np.frombuffer(r.stdout,np.float32).reshape(-1,ch).astype(np.float64)
def lufs(p):
    r=subprocess.run(['ffmpeg','-hide_banner','-i',p,'-af','ebur128=peak=true','-f','null','-'],capture_output=True,text=True).stderr
    s=r[r.rfind('Summary'):]
    g=lambda k:float(re.search(k+r':\s+(-?[\d.]+)',s).group(1))
    return g('I'),g('LRA'),g('Peak')
def stft(m,n=2048,h=512):
    w=np.hanning(n); k=1+(len(m)-n)//h
    idx=np.arange(n)[None]+h*np.arange(k)[:,None]
    return np.abs(np.fft.rfft(m[idx]*w,axis=1))
def flux(S):
    L=np.log1p(1000*S/S.max()); d=np.maximum(0,np.diff(L,axis=0)).sum(1); d=np.r_[0,d]
    k=43; loc=np.convolve(d,np.ones(k)/k,mode='same'); return np.maximum(0,d-loc)
def tempo(m,lo=70,hi=200):
    n,h=2048,256; S=stft(m,n,h); f=flux(S); fr=SR/h
    # comb over DFT of the onset envelope: strength at bpm and its 2x
    f=f-f.mean(); t=np.arange(len(f))/fr
    b=np.arange(lo,hi,0.05); 
    N=1<<18; F=np.abs(np.fft.rfft(f*np.hanning(len(f)),N)); fq=np.fft.rfftfreq(N,1/fr)
    at=lambda x:np.interp(x,fq,F)
    s=at(b/60)+0.7*at(2*b/60)+0.4*at(4*b/60)
    o=np.argsort(-s); out=[]
    for i in o:
        if all(abs(b[i]-x[0])>2 for x in out): out.append((round(float(b[i]),2),round(float(s[i]/s.max()),2)))
        if len(out)>=4: break
    return out
def bands(m):
    S=np.fft.rfft(m); P=np.abs(S)**2; f=np.fft.rfftfreq(len(m),1/SR); T=P.sum()
    e=[(0,120),(120,400),(400,1000),(1000,2500),(2500,4000),(4000,6000),(6000,10000),(10000,22050)]
    return {('%d-%d'%x):round(10*math.log10(P[(f>=x[0])&(f<x[1])].sum()/T+1e-12),1) for x in e}, round(float((f*P).sum()/T))
def spec_png(m,title,W=1500,H=360):
    n,h=4096,max(256,len(m)//W); S=20*np.log10(stft(m,n,h)+1e-6); S=S.T
    fq=np.fft.rfftfreq(n,1/SR); y=np.geomspace(40,18000,H)[::-1]
    r=np.array([np.interp(yy,np.arange(1),[0]) for yy in [0]])
    I=np.stack([S[min(len(fq)-1,int(round(v/(SR/n))))] for v in y])
    I=np.clip((I-I.max()+80)/80,0,1); 
    c=np.stack([np.clip(1.6*I,0,1),np.clip(1.8*I-0.6,0,1)**1.2,np.clip(0.45*np.sin(I*3.14)+np.clip(3*I-2.3,0,1),0,1)],-1)
    im=Image.fromarray((c*255).astype(np.uint8)); d=ImageDraw.Draw(im)
    for f in (60,120,250,500,1000,2000,4000,6000,8000,12000):
        yy=int(np.argmin(abs(y-f))); d.line([(0,yy),(8,yy)],fill='white'); d.text((10,yy-6),str(f),fill='white')
    sec=len(m)/SR; st=1 if sec<30 else 5
    for s in np.arange(0,sec,st):
        x=int(s*SR/h); d.line([(x,H-6),(x,H)],fill='white'); d.text((x+2,H-14),str(int(s)),fill='white')
    d.rectangle([60,0,60+7*len(title),14],fill='black'); d.text((62,1),title,fill='yellow')
    e=np.array([20*np.log10(np.sqrt((m[i*h:i*h+h*2]**2).mean())+1e-6) for i in range(I.shape[1])])
    en=Image.new('RGB',(I.shape[1],90),'black'); de=ImageDraw.Draw(en)
    for x,v in enumerate(e): de.line([(x,90),(x,90-int(np.clip((v+50)/50,0,1)*90))],fill=(90,200,120))
    out=Image.new('RGB',(I.shape[1],H+92)); out.paste(im,(0,0)); out.paste(en,(0,H+1)); return out
if __name__=='__main__':
    ims=[]
    for p in sys.argv[2:]:
        x=dec(p); m=x.mean(1); I,LRA,pk=lufs(p); b,c=bands(m)
        rms=20*np.log10(np.sqrt((m**2).mean())); on=np.argmax(np.abs(m)>0.05*np.abs(m).max())/SR
        w=int(.25*SR); e=np.array([np.sqrt((m[i:i+w]**2).mean()) for i in range(0,len(m)-w,w//2)]); ed=20*np.log10(e+1e-7)
        first=20*np.log10(np.sqrt((m[int(on*SR):int(on*SR)+2*SR]**2).mean()))
        corr=float((x[:,0]*x[:,1]).sum()/np.sqrt((x[:,0]**2).sum()*(x[:,1]**2).sum()+1e-12))
        clip=int((np.abs(x)>=0.999).sum())
        print(json.dumps({'f':os.path.basename(p),'sec':round(len(m)/SR,2),'LUFS':I,'LRA':LRA,'peak':pk,'crest':round(20*math.log10(np.abs(m).max())-rms,1),'onset':round(on,3),'first2s_vs_all':round(first-rms,1),'min250ms_vs_all':round(float(ed.min()-rms),1),'tempo':tempo(m),'bands_dB':b,'centroid':c,'LRcorr':round(corr,2),'clip':clip}))
        ims.append(spec_png(m,os.path.basename(p)))
    W=max(i.width for i in ims); H=sum(i.height+4 for i in ims); o=Image.new('RGB',(W,H),'gray'); y=0
    for i in ims: o.paste(i,(0,y)); y+=i.height+4
    o.save(sys.argv[1])
