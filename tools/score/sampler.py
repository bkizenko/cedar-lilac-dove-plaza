from bank import *
import soxr
from scipy.signal import fftconvolve,butter,sosfilt
HP=butter(1,500,'high',fs=SR,output='sos')
OFF={'svln':0,'pno':0}
P=V+'Membranophones/Struck Membranophones/';I=V+'Idiophones/Struck Idiophones/';G=O+'VSCO 1 Percussion/drums/other/ethnic/giant/'
DR={'giant':G+'hand/*hit*','giantM':G+'mallet/*','frameL':P+'Frame Drum/HDrumL_Hit_*','frameLm':P+'Frame Drum/HDrumL_HitMuted*','frameS':P+'Frame Drum/HDrumS_Hit_*','frameSm':P+'Frame Drum/HDrumS_HitMuted*',
'darbLo':P+'Darbuka/Darbuka_1*','darbHi':P+'Darbuka/Darbuka_3*','darbT':P+'Darbuka/Darbuka_5*','clap':I+'Claps/Clap_rr*','logH':I+'Slit Drum/LogDrumHi*','logL':I+'Slit Drum/LogDrumLo*',
'shD':I+'Shaker, Large/*1D*','shU':I+'Shaker, Large/*1U*','tamb':I+'Tambourine 1/*Hit*','bd':P+'Bass Drum 1/*','cymC4':I+'Suspended Cymbal 1/susCymb1_cresc_4s*','cymS':I+'Suspended Cymbal 1/susCymb1_hit_mp1*','gongS':I+'Gong 1/gong_scrape*','gong':I+'Gong 1/gong_mf*','cymB':I+'Suspended Cymbal 1/susCymb1_bow*','bell':I+'Hand Bells, Nepalese/*'}
@functools.lru_cache(None)
def load(f):
    x,sr=sf.read(f,always_2d=True,dtype='float32')
    if x.shape[1]==1:x=np.repeat(x,2,1)
    if sr!=SR:x=soxr.resample(x,sr,SR)
    m=np.abs(x).max(1);on=max(0,int(np.argmax(m>.03*m.max()))-int(.004*SR));return x[on:].astype('f4')
@functools.lru_cache(None)
def index(k):
    d={}
    for f in files(k):
        n=note_of(f)
        if n is None:continue
        x=load(f);b=x[:int(1.5*SR)];r=float(np.sqrt((b**2).mean()))
        o,c=f0(x.mean(1),SR,n) if k in('oca','recT','recB','recA','mbira','psal','harp','strum','vln','glass','chime') else (0,0)
        if abs(c)>70:c=0
        d.setdefault(n+OFF.get(k,12),[]).append((r,f,c))
    for q in d.values():q.sort()
    return d
@functools.lru_cache(400)
def pitched(f,cents):
    x=load(f)[:int(14*SR)];r=2**(cents/1200)
    return soxr.resample(x,SR*r,SR).astype('f4') if abs(cents)>1 else x
SUST={'vlnT','vcT','psal','oca','recT','recB','recA','glass','vln','vla','vc','cb','svln','horn','tbn','fl','ob','clar','bsn'}
def pan2(x,p):
    a=(p+1)*np.pi/4;w=.55;m=x.mean(1,keepdims=True)
    y=x*w+m*(1-w);return y*np.array([[np.cos(a)*1.414,np.sin(a)*1.414]],'f4')
class Score:
    def __init__(s,bpm,beats,seed=1,rit=(),tail=7,rt=2.6,wet=.3,bright=5500):
        s.r=np.random.default_rng(seed);n=int(beats*64)+64
        b=np.arange(n)/64;t=1+.012*np.sin(b*2*np.pi/16)
        for at,ln,amt in rit:t*=1-amt*np.clip((b-at+ln)/ln,0,1)*(b<at+.01)
        t=np.where(b>=beats-3,t*.88,t)
        s.T=np.concatenate([[0],np.cumsum(60/(bpm*t)/64)])+.6;s.B=np.arange(n+1)/64
        s.len=int((s.t(beats)+tail)*SR);s.dry=np.zeros((s.len,2),'f4');s.snd=np.zeros((s.len,2),'f4')
        s.rt,s.wet,s.bright=rt,wet,bright;s.log=[];s.en={};s.ldg=1.0
    def t(s,b):return float(np.interp(b,s.B,s.T))
    def add(s,x,t,g,pan,send):
        i=max(0,int(t*SR));x=x[:s.len-i]
        if len(x)<=0:return
        y=pan2(x,pan)*g;s.dry[i:i+len(y)]+=y;s.snd[i:i+len(y)]+=y*send
    def note(s,k,m,b,d,v=.6,pan=0,send=.5,layer=None,leg=False,ring=1.6,jit=.010,tag='bg'):
        d_=index(k);root=min(d_,key=lambda q:(abs(q-m),q<m));ls=d_[root]
        L=ls[min(len(ls)-1,int((v if layer is None else layer)*len(ls)))]
        x=pitched(L[1],round((m-root)*100-L[2]))
        t0=s.t(b);dur=s.t(b+d)-t0;t0+=float(s.r.normal(0,jit));v=v*float(1+s.r.normal(0,.05))
        if k in SUST:
            n=int((dur+.10+.35)*SR)
            e=np.abs(x[:int(min(2.5,max(1.0,dur+.5))*SR)]).mean(1);e=np.convolve(e,np.ones(1800)/1800,'same');rise=int(np.argmax(e>.6*e.max()))
            keep=int((.045 if leg else .11)*SR);sk=max(0,rise-keep)
            y=x[sk:sk+n]
            if len(y)<n: # extend by crossfaded loop
                c=int(.5*SR);seg=x[int(len(x)*.3):int(len(x)*.75)]
                y=y[:int(len(x)*.75)-sk]
                while len(y)<n and len(seg)>2*c:
                    w=np.linspace(0,1,c,dtype='f4')[:,None];y=np.concatenate([y[:-c],y[-c:]*np.sqrt(1-w)+seg[:c]*np.sqrt(w),seg[c:]])
                y=y[:n]
            y=y.copy();N=len(y);at=int((.07 if leg else .015)*SR);y[:at]*=np.sin(np.linspace(0,np.pi/2,at))[:,None]
            R=min(N,int(.40*SR));y[-R:]*=(np.cos(np.linspace(0,np.pi/2,R))**1.5)[:,None]
            if dur>1.2:
                u=np.linspace(0,1,N);y*=(.80+.28*np.sin(np.pi*np.clip(u,0,1)**.8))[:,None]
            t0-=min(.13,(rise-sk)/SR*.7)
        else:
            n=int((dur+ring)*SR);y=x[:n].copy();R=min(len(y),int(min(ring,.9)*SR));y[-R:]*=(np.cos(np.linspace(0,np.pi/2,R)))[:,None]
        ref=float(np.sqrt((y[:int(min(1.5,max(.4,dur))*SR)]**2).mean())) if k in SUST else L[0]
        gg=.075*v**1.35/(ref+1e-6)*(s.ldg if tag=='ld' else 1);s.add(y,t0,gg,pan,send)
        z=sosfilt(HP,y[:int((dur+.1)*SR)].mean(1)*gg);c=np.add.reduceat(z**2,range(0,len(z),SR));i0=int(t0);a=s.en.setdefault((k,tag),np.zeros(400));a[i0:i0+len(c)]+=c/SR;s.log.append((k,m,b,d))
    def line(s,k,b,txt,v=.6,tr=0,leg=True,arc=.22,**kw):
        kw.setdefault('tag','ld')
        """'A4/1.5 r/1 ~D5/2' ; ~ = grace from the step below"""
        q=[w.split('/') for w in txt.replace('|',' ').split()];tot=sum(float(d) for _,d in q);c=0;first=True
        for n,d in q:
            d=float(d)
            if n!='r':
                g=n[0]=='~';m=midi(n.lstrip('~'))+tr;vv=v*(1-arc+arc*1.6*np.sin(np.pi*min(1,(c+.5)/tot)))
                if g:s.note(k,m-2,b+c-.12,.14,vv*.7,leg=leg and not first,**kw)
                s.note(k,m,b+c,d,vv,leg=leg and not first and k in SUST,**kw)
            first=n=='r';c+=d
        return b+c
    def hit(s,k,b,v=.6,pan=0,send=.4,semi=0,jit=.007,mx=6):
        fs=drums(k);i=int(np.clip(v,0,.99)*len(fs));i=int(np.clip(i+s.r.integers(-1,2),0,len(fs)-1));pk,f=fs[i]
        x=pitched(f,round(semi*100))[:int(mx*SR)]
        s.add(x,s.t(b)+float(s.r.normal(0,jit)),.42*v**1.4/pk*float(1+s.r.normal(0,.07)),pan,send)
    def render(s,name,lufs=-18):
        n=int(s.rt*1.3*SR);t=np.arange(n)/SR;r=np.random.default_rng(99);ir=np.zeros((n,2))
        for lo,hi,k in((60,250,1.0),(250,1000,1.0),(1000,3000,.72),(3000,s.bright*1.5,.42)):
            z=sosfilt(butter(2,[lo,hi],'band',fs=SR,output='sos'),r.normal(0,1,(n,2)),axis=0);ir+=z*np.exp(-6.9*t/(s.rt*k))[:,None]
        ir*=np.clip(t/.03,0,1)[:,None]
        for j in range(9):
            i=int((.011+.007*j*1.31)*SR);ir[i,j%2]+=2.2*.8**j*(-1)**j
        ir/=np.sqrt((ir**2).sum(0));w=np.stack([fftconvolve(s.snd[:,c],ir[:,c])[:s.len] for c in(0,1)],1)
        y=s.dry+w*s.wet*1.6;y=sosfilt(butter(2,32,'high',fs=SR,output='sos'),y,axis=0)
        f=int(3.5*SR);y[-f:]*=(np.cos(np.linspace(0,np.pi/2,f))**2)[:,None];y/=abs(y).max()/.9
        sf.write(name+'_raw.wav',y.astype('f4'),SR,subtype='FLOAT');return y
@functools.lru_cache(None)
def drums(k):
    q=[(float(abs(load(f)).max()),f) for f in glob.glob(DR[k].replace('[','[[]')) if f.endswith('.wav')];assert q,k;return sorted(q)
CH={'m':(0,3,7),'':(0,4,7),'sus':(0,7,14),'m7':(0,3,7,10),'maj7':(0,4,7,11),'5':(0,7),'7':(0,4,7,10),'sus4':(0,5,7)}
def chord(c):
    b=None
    if '/' in c:c,b=c.split('/')
    m=re.match(r'([A-G][#b]?)(.*)$',c);r=midi(m[1]+'0')%12;return [(r+i)%12 for i in CH[m[2]]],(midi(b+'0')%12 if b else r)
def pads(s,prog,b,voices,v=.4,**kw):
    """prog: [('Dm',4),...]; voices: [(inst,centre,pan,gain)] first = bass. nearest-tone voice leading, all chord tones covered"""
    prev=[c for _,c,_,_ in voices]
    for name,d in prog:
        tones,bass=chord(name);used=[]
        for i,(k,c,pn,g) in enumerate(voices):
            opts=[bass] if i==0 else ([t for t in tones if t not in used] or tones)
            cand=[p for p in range(c-7,c+8) if p%12 in opts] or [p for p in range(c-7,c+8) if p%12 in tones]
            p=min(cand,key=lambda q:abs(q-prev[i])+.25*abs(q-c));prev[i]=p
            if i:used.append(p%12)
            s.note(k,p,b,d,v*g,pan=pn,leg=False,jit=.02,**kw)
        b+=d
    return b
