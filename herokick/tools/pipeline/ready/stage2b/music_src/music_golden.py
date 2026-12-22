"""golden.mp3 from match_a take 1: bars 33-49,4-23,32 → +1 semitone (resample) and 140 → 156 bpm (rubberband). music_golden.py <raw match_a> <out.wav>"""
import os, sys; sys.path.insert(0,os.path.dirname(os.path.abspath(__file__)))
from music_edit import *
P=sys.argv[1]
secs=[(33,49),(4,23),(32,32)]; x=dec(P); y,mk=build(x,140,0.0832,secs,(250,0.9,0.8))
y=circ(y,"highpass=f=32,equalizer=f=2400:t=q:w=0.7:g=-3,highshelf=f=7000:g=-3:t=q:w=0.7")
bar=int(round(240/140*SR)); z=np.vstack([y[-2*bar:],y,y[:2*bar]])
semi=2**(1/12); tot=156/140
af='asetrate=%d,aresample=%d:resampler=soxr:precision=28,rubberband=tempo=%.8f:transients=crisp:detector=compound:phase=laminar:window=short:pitchq=quality:channels=together'%(round(SR*semi),SR,tot/(round(SR*semi)/SR))
w=ffx(z,af)
if len(w)==0: w=ffx(z,af.replace(':resampler=soxr:precision=28',''))
print('stretched',len(w),'expect',len(z)/tot)
L=int(round(38*240/156*SR)); s0=int(round(2*bar/tot))
# align: compare onset envelopes of stretched vs time-scaled source
def env(m,h):
    k=len(m)//h; e=np.sqrt((m[:k*h].reshape(k,h)**2).mean(1)); return np.maximum(0,np.diff(np.log(e+1e-4)))
a=env(w.mean(1),44); src=z.mean(1); i=np.interp(np.arange(0,len(src)/tot)*tot,np.arange(len(src)),src); b=env(i,44); n=min(len(a),len(b)); a=a[:n]-a[:n].mean(); b=b[:n]-b[:n].mean()
c=[(float((a[200:-200]*b[200+d:n-200+d]).sum()),d) for d in range(-100,101)]; d=max(c)[1]; print('latency offset ms',-d*44/SR*1000,'corr',max(c)[0]/np.sqrt((a**2).sum()*(b**2).sum()))
s0-=d*44; g=w[s0:s0+L]
save(tail(g),sys.argv[2]); print('golden',len(g)/SR,'splices',[m/tot for m in mk],'peak',np.abs(g).max())
