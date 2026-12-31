"""bar edit → WAV ready for `audio_finish.py loop`.
edit.py in out bpm beat0 'a-b,c-d' [--post "ffmpeg filter"]   (bars a..b inclusive; list order = play order; the last bar must be followed in the source by the first bar → wrap continuous)
Writes L + 0.4 s: the 0.4 s tail is head*(1-sin)/cos so the tool's equal-power overlap returns exactly the head (no +3 dB bump)."""
import os, sys, subprocess; sys.path.insert(0,os.path.dirname(os.path.abspath(__file__)))
from music_measure import *
PRE=0.014; XF=0.012
def cutpt(k,bpm,b0): return int(round((b0+k*240/bpm-PRE)*SR))
def build(x,bpm,b0,secs,ov=None):
    # ov=(hp Hz, sec): the high part of what the source played after the cut rings on over the new section (natural tail)
    out=[]; n=int(XF*SR); t=np.linspace(0,1,n,endpoint=False)[:,None]; marks=[]
    # each section carries n extra samples BEFORE its cut for the crossfade
    pos=0; y=np.zeros((0,2))
    for i,(a,b) in enumerate(secs):
        s,e=cutpt(a,bpm,b0),cutpt(b+1,bpm,b0)
        want=int(round((b-a+1)*240/bpm*SR)); e=s+want
        seg=x[max(0,s-n):e]
        if i==0: y=x[s:e].copy()
        else:
            pre=x[s-n:s] if s>=n else np.zeros((n,2))
            y[-n:]=y[-n:]*np.cos(t*np.pi/2)+pre*np.sin(t*np.pi/2)
            seg=x[s:e].copy()
            if ov:
                o0=cutpt(secs[i-1][1]+1,bpm,b0); k=int(ov[1]*SR); w=x[o0-SR//2:o0+k+SR//10]
                w=ffx(w,'highpass=f=%g,highpass=f=%g'%(ov[0],ov[0]))[SR//2:SR//2+k]; r=np.linspace(0,1,len(w),endpoint=False)[:,None]
                a=int(.006*SR); up=np.ones((len(w),1)); up[:a]=np.linspace(0,1,a)[:,None]
                seg[:len(w)]+=w*np.cos(r*np.pi/2)**2*up*ov[2]
            marks.append(len(y)/SR); y=np.vstack([y,seg])
    return y,marks
def wrap_xf(x,y,bpm,b0,secs):
    """if the wrap itself is a splice (last bar+1 != first bar): crossfade the last XF before the end into the pre-roll of the first section"""
    n=int(XF*SR); t=np.linspace(0,1,n,endpoint=False)[:,None]; s=cutpt(secs[0][0],bpm,b0)
    pre=x[s-n:s] if s>=n else np.zeros((n,2)); y[-n:]=y[-n:]*np.cos(t*np.pi/2)+pre*np.sin(t*np.pi/2); return y
def tail(y,X=0.4):
    n=int(X*SR); t=np.linspace(0,1,n,endpoint=False)[:,None]; return np.vstack([y,y[:n]*(1-np.sin(t*np.pi/2))/np.cos(t*np.pi/2)])
def ffx(y,af,sr=SR):
    p=subprocess.run(['ffmpeg','-v','error','-f','f32le','-ar',str(sr),'-ac','2','-i','-','-af',af,'-f','f32le','-ar',str(SR),'-ac','2','-'],input=y.astype('<f4').tobytes(),capture_output=True)
    if p.stderr: print(p.stderr.decode()[:400])
    return np.frombuffer(p.stdout,np.float32).reshape(-1,2).astype(np.float64)
def save(y,p):
    subprocess.run(['ffmpeg','-v','error','-y','-f','f32le','-ar',str(SR),'-ac','2','-i','-','-c:a','pcm_f32le',p],input=y.astype('<f4').tobytes(),check=True)
def circ(y,af,pad=2.0):
    """filter with circular context so filter state does not break the seam"""
    n=int(pad*SR); z=np.vstack([y[-n:],y,y[:n]]); z=ffx(z,af); return z[n:n+len(y)]
if __name__=='__main__':
    p,o,bpm,b0,s=sys.argv[1:6]; bpm=float(bpm); b0=float(b0); secs=[tuple(map(int,q.split('-'))) for q in s.split(',')]
    ov=tuple(map(float,sys.argv[sys.argv.index('--ov')+1].split(','))) if '--ov' in sys.argv else None
    x=dec(p); y,mk=build(x,bpm,b0,secs,ov)
    if secs[-1][1]+1!=secs[0][0]: y=wrap_xf(x,y,bpm,b0,secs); print('wrap is a splice')
    if len(sys.argv)>7 and sys.argv[6]=='--post': y=circ(y,sys.argv[7])
    save(tail(y),o); print(o,'loop %.4f s'%(len(y)/SR),'bars',sum(b-a+1 for a,b in secs),'splices at',[round(m,3) for m in mk],'peak %.2f'%np.abs(y).max())
