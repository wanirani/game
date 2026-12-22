"""mat.py --raw DIR --out DIR [names]: cut one-event materials out of the raw 2 s clips, as written in tools/pipeline/sfx_layers.json (materials[*].take + cut).
Then: python3 tools/pipeline/audio_finish.py recipes --materials DIR --assets DIR --kbps 64. Needs numpy + ffmpeg. 0 credits."""
import sys, json, numpy as np, os, wave, argparse
HERE=os.path.dirname(os.path.abspath(__file__)); PIPE=os.path.abspath(os.path.join(HERE,'..','..','..')); sys.path.insert(0,PIPE)
import audio_finish as AF
SR=44100
_p=argparse.ArgumentParser(description=__doc__); _p.add_argument('--raw',default=os.path.join(PIPE,'.work/inbox/stage2b/sounds')); _p.add_argument('--out',default=os.path.join(PIPE,'.work/inbox/stage2b/sounds/mat')); _p.add_argument('names',nargs='*')
_a=_p.parse_args(); I=_a.raw+'/'; O=_a.out+'/'
os.makedirs(O,exist_ok=True)
_c={}
def raw(n):
    if n not in _c: _c[n]=AF.decode(I+n+'.mp3',1)[:,0].astype(np.float64)
    return _c[n].copy()
def filt(x,hp=0,lp=0,order=2):
    n=len(x)+4096; X=np.fft.rfft(x,n); f=np.fft.rfftfreq(n,1/SR)
    if hp: X*= 1/np.sqrt(1+(hp/np.maximum(f,1e-3))**(2*order))
    if lp: X*= 1/np.sqrt(1+(f/lp)**(2*order))
    return np.fft.irfft(X,n)[:len(x)]
def env(x,ms=2):
    k=int(ms*SR/1000); return np.sqrt(np.convolve(x**2,np.ones(k)/k,'same'))
def build(s):
    x=raw(s['src']); x=x[int(s.get('t0',0)*SR):int(s.get('t1',9)*SR)]
    if s.get('rate'):
        r=s['rate']; 
        if r>1: x=filt(x,lp=SR/2/r*.95,order=8)
        if s.get('wob'):                      # wobble: playback speed swings by depth at hz (0-credit pitch vibrato)
            d,h=s['wob']; k=np.arange(int((len(x)-1)/r)); pos=np.cumsum(r*(1+d*np.sin(2*np.pi*h*k/SR))); pos=pos[pos<len(x)-1]
        elif s.get('glide'):                  # glide: speed runs from rate to rate*glide[0] with time constant glide[1] (falling whoosh, 0 credits)
            g,tc=s['glide']; k=np.arange(int(4*SR))/SR; pos=np.cumsum(r*(g+(1-g)*np.exp(-k/tc))); pos=pos[pos<len(x)-1]
        else: pos=np.arange(0,len(x)-1,r)
        x=np.interp(pos,np.arange(len(x)),x)
    if s.get('rev'): x=x[::-1].copy()
    if s.get('hp') or s.get('lp'): x=filt(x,s.get('hp',0),s.get('lp',0),s.get('order',2))
    if s.get('eq'):                          # eq: [[Hz, dB, octaves], ...] wide bells, to give each element its own colour
        n=len(x)+4096; X=np.fft.rfft(x,n); f=np.maximum(np.fft.rfftfreq(n,1/SR),1)
        for hz,d,oc in s['eq']: X*=10**(d/20*np.exp(-.5*(np.log2(f/hz)/(oc/2))**2))
        x=np.fft.irfft(X,n)[:len(x)]
    if s.get('snap') is not None:           # start at the attack: first point above (local peak - snap dB)
        e=env(x); w=int(s.get('snapwin',.12)*SR); p=e[:w].max(); i=int(np.argmax(e[:w]>p*10**(-s['snap']/20))); i=max(0,i-int(.0015*SR)); x=x[i:]
        f=int(.0015*SR); x[:f]*=np.linspace(0,1,f)
    if s.get('fi'): f=int(s['fi']*SR); x[:f]*=np.linspace(0,1,f)**s.get('fipow',1)
    n=len(x); t=np.arange(n)/SR
    if s.get('tau'): x*=np.where(t<s.get('hold',0),1,np.exp(-(t-s.get('hold',0))/s['tau']))
    if s.get('atk'): x*=1+s['atk']*np.exp(-t/s.get('atkt',.02))
    if s.get('sw'): k=min(n,int(s['sw']*SR)); x[:k]*=s.get('swf',0)+(1-s.get('swf',0))*(np.arange(k)/k)**s.get('swp',1.5)
    fo=int(s.get('fo',.03)*SR); x[-fo:]*=np.linspace(1,0,fo)
    if s.get('drive'): p=np.abs(x).max(); x=np.tanh(x/p*s['drive'])
    if s.get('hp2') or s.get('lp2'):        # after the drive: keep only the overtones a small speaker can play
        x=filt(x,s.get('hp2',0),s.get('lp2',0),2); f=int(.001*SR); x[:f]*=np.linspace(0,1,f); x[-f:]*=np.linspace(1,0,f)
    x=x/np.abs(x).max()*.89
    l,_=AF.loudness(x[:,None].astype(np.float32),'M')
    x=x*10**((-16-l)/20)                    # equal loudness for all, so that recipe gains mean something (save() takes 12 dB more off: -28 LUFS-M)
    return x
def save(n,x):
    p=np.abs(x).max()
    with wave.open(O+n+'.wav','wb') as w:
        w.setnchannels(1); w.setsampwidth(3); w.setframerate(SR)
        # 24 bit, headroom: scale -12 dB for all so that peaky ones do not clip
        y=np.clip(x*10**(-12/20),-1,1); b=(y*8388607).astype('<i4').tobytes(); a=np.frombuffer(b,dtype=np.uint8).reshape(-1,4)[:,:3].tobytes(); w.writeframes(a)
    if p*10**(-12/20)>1: print('CLIP',n,p)
if __name__=='__main__':
    S=json.load(open(os.path.join(PIPE,'sfx_layers.json'),encoding='utf-8'))['materials']; n=0
    for k,m in S.items():
        if _a.names and k not in _a.names: continue
        save(k,build(dict(m['cut'],src=m['take']))); n+=1
    print(n,'materials ->',O)
