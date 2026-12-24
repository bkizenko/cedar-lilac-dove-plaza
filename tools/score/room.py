"""Second playing engine for the score: real recordings, played close to the pitch they were recorded at, by players who
sit in one room. Differences from sampler.py:
 - a recording is never bent more than BEND semitones; a note that would need more is refused, so it is noticed when composing
 - several takes: the same recording is never used twice running, bows alternate, loudness layers are chosen note by note
 - attacks, bow noise and breath are kept; long string notes change bow instead of looping
 - small differences in time, tuning and strength per player; sections are several players, not one copied
 - every player has a seat; walls, distance and tail come from the same hall for all
Libraries (all CC0): VCSL, VSCO 2 CE, Karoryfer x bigcat cello, Horse Pulse tagelharpa, Cithara Barbarica, Smolken double bass,
War Tuba, Gogodze Phu bobobo drums, body percussion. Set HW_LIB to the folder that holds the clones."""
import os,re,glob,json,functools,tempfile,shutil,resource,numpy as np,soundfile as sf,soxr
from scipy.signal import fftconvolve,butter,sosfilt,lfilter
from audit_pitch import yin
SR=44100;BEND=3
L=os.environ.get('HW_LIB','/home/claude/snd/lib/');R=os.environ.get('HW_SGOSSNER','/home/claude/sgossner/')
V=R+'vcsl/';O=R+'vsco-2-ce/';CAL=os.environ.get('HW_CAL','/home/claude/snd/cal.json')
N={'C':0,'D':2,'E':4,'F':5,'G':7,'A':9,'B':11}
def midi(s):
    m=re.match(r'([A-Ga-g])(#|b)?(-?\d)$',s);return N[m[1].upper()]+(1 if m[2]=='#' else -1 if m[2]=='b' else 0)+12*(int(m[3])+1)
def named(f):
    for t in re.split(r'[_\- .]',os.path.basename(f)[:-4]):
        if re.match(r'^[A-Ga-g](#|b)?-?\d$',t):return midi(t)
# name: (globs from soft to loud, kind, seat (x right, y away; metres), players, tone, reach). kind: bow, blow, pluck, short
EA=V+'Aerophones/Edge-blown Aerophones/';CC=V+'Chordophones/Composite Chordophones/'
I={
 'cello':([L+'karoryfer-bigcat.cello/Samples/sus/*_%s_*'%d for d in('p','mp','mf','f')],'bow',(1.2,2.6),1),
 'celloS':([L+'karoryfer-bigcat.cello/Samples/staccato/*_%s*'%d for d in('p','mp','mf','f')],'short',(1.2,2.6),2),
 'celloP':([L+'karoryfer-bigcat.cello/Samples/pizzcato/*'],'pluck',(1.2,2.6),1),
 'celli':([O+'Strings/Cello Section/susvib/*_v1_*',O+'Strings/Cello Section/susvib/*_v[23]_*'],'bow',(2.6,4.2),1),
 'celliS':([O+'Strings/Cello Section/spic/*_v1_*',O+'Strings/Cello Section/spic/*_v2_*'],'short',(2.6,4.2),1),
 'violas':([O+'Strings/Viola Section/susvib/*_v1_*',O+'Strings/Viola Section/susvib/*_v[23]_*'],'bow',(.4,4.4),1),
 'violasS':([O+'Strings/Viola Section/spic/*_v1_*',O+'Strings/Viola Section/spic/*_v2_*'],'short',(.4,4.4),1),
 'violins':([O+'Strings/Violin Section/susVib/*_v1*',O+'Strings/Violin Section/susVib/*_v[23]*'],'bow',(-2.6,4.2),1),
 'fiddle':([O+'Strings/Solo Violin/Arco Vib/*'],'bow',(-1.1,2.6),1),
 'bass':([L+'dsmolken.double-bass/arco/arco_*_%s_*'%d for d in('pp','p','mf','f','ff')],'bow',(3.2,4.8),1),
 'tagel':([L+'Karoryfer.HorsePulse/Samples/%s/*'%d for d in('p','mp','f')],'pluck',(-1.6,2.8),1),
 'lyre':([L+'cithara-barbarica/Samples/finger/*'],'pluck',(-1.0,2.4),1),
 'lyreN':([L+'cithara-barbarica/Samples/nail/*'],'pluck',(-1.0,2.4),1),
 'harp':([CC+'Folk Harp/*_v2_*',CC+'Folk Harp/*_v3_*'],'pluck',(-2.0,3.2),1),
 'strum':([CC+'Strumstick/Finger/*'],'pluck',(-1.8,2.6),1),
 'piano':([V+'Chordophones/Zithers/Grand Piano, Steinway B/Sus/*'],'pluck',(-.6,3.6),1),
 'recT':([EA+'Baroque Tenor Recorder/SusVib/*',],'blow',(.3,2.8),1),
 'recB':([EA+'Baroque Bass Recorder/SusVib/*'],'blow',(-.5,2.8),1),
 'recA':([EA+'Baroque Alto Recorder/SusVib/*'],'blow',(.8,2.8),1),
 'oca':([EA+'Ocarina, Typical/Sustains/SusVib/*'],'blow',(.2,2.8),1),
 'horn':([O+'Brass/F Horn/sus/*_v%d_*'%d for d in(1,2,3)],'blow',(-2.4,6.4),1),
 'trom':([O+'Brass/OldTrombone/Sustain/*_v%d_*'%d for d in(1,2,3)],'blow',(1.8,6.6),1),
 'tubaS':([L+'karoryfer.war-tuba/Samples/*_ss_vl%d_*_cnd*'%d for d in(1,2,3,4)],'short',(2.6,6.8),1),
 'bassoon':([O+'Woodwinds/Bassoon/vib/*_v1_*',O+'Woodwinds/Bassoon/vib/*_v[23]_*'],'blow',(1.0,4.8),1),
 'clarinet':([O+'Woodwinds/Clarinet/susLong/*_v%d_*'%d for d in(1,2,3)],'blow',(-.8,4.8),1),
 'mbira':([V+'Idiophones/Plucked Idiophones/Nyunga*/*'],'pluck',(-1.7,2.6),1),
 'marimba':([V+'Idiophones/Struck Idiophones/Marimba/*'],'pluck',(2.0,3.4),1),
}
P=V+'Membranophones/Struck Membranophones/';Q=V+'Idiophones/Struck Idiophones/';G=O+'VSCO 1 Percussion/drums/other/ethnic/giant/';B=L+'karoryfer.gogodze-phu-vol-i/Samples/bobobo/bobobo_';Y=L+'body_percussion/Samples/body/'
D={'giant':(G+'hand/*hit*',(0,4.6)),'giantM':(G+'mallet/*',(0,4.6)),'frame':(P+'Frame Drum/HDrumL_Hit_*',(.7,3.0)),'frameM':(P+'Frame Drum/HDrumL_HitMuted*',(.7,3.0)),'frameS':(P+'Frame Drum/HDrumS_Hit_*',(-.9,3.2)),'frameSm':(P+'Frame Drum/HDrumS_HitMuted*',(-.9,3.2)),
 'bobB':(B+'bass_*',(-.5,3.8)),'bobT':(B+'tenor_l_*',(-1.8,3.8)),'bobTs':(B+'tenor_s*',(-1.8,3.8)),'bobH':(B+'treble_l_*',(2.0,3.8)),'bobHs':(B+'treble_s*',(2.0,3.8)),
 'clap':(Q+'Claps/Clap_rr*',(-1.2,3.6)),'hands':(Y+'handclap_*',(1.4,3.6)),'stomp':(Y+'stomp_*',(-.4,3.4)),'chest':(Y+'chestthump_*',(.6,3.2)),'logH':(Q+'Slit Drum/LogDrumHi*',(1.6,3.4)),'logL':(Q+'Slit Drum/LogDrumLo*',(1.6,3.4)),
 'shD':(Q+'Shaker, Large/*1D*',(1.5,3.0)),'shU':(Q+'Shaker, Large/*1U*',(1.5,3.0)),'tamb':(Q+'Tambourine 1/*Hit*',(-1.5,3.4)),'bd':(P+'Bass Drum 1/*',(.3,6.8)),'swell':(Q+'Suspended Cymbal 1/susCymb1_cresc_4s*',(1.0,7.0)),'gong':(Q+'Gong 1/gong_mf*',(-2.0,7.0)),
 'tagK':(L+'Karoryfer.HorsePulse/Samples/fx/fx_perc_*',(-1.6,2.8)),'tagN':(L+'Karoryfer.HorsePulse/Samples/fx/fx_incidental_*',(-1.6,2.8)),'bowN':(L+'karoryfer-bigcat.cello/Samples/noises/stuk*',(1.2,2.6)),'air':(L+'karoryfer.war-tuba/Samples/breath*',(1.8,6.0))}
def ls(p):return sorted(f for f in glob.glob(p.replace('[','[[]').replace('[[][23]','[23]') if '[23]' not in p else p) if f.lower().endswith(('.wav','.flac')))
try:_cal=json.load(open(CAL))
except Exception:_cal={}
def _save():json.dump(_cal,open(CAL,'w'))
@functools.lru_cache(24)
def load(f):
    x,sr=sf.read(f,always_2d=True,dtype='float32');x=x.mean(1)
    if sr!=SR:x=soxr.resample(x,sr,SR)
    return x[:int(9*SR)].astype('f4').copy()
def onset(x):
    e=np.abs(x);w=int(.004*SR);e=np.sqrt(np.convolve(e**2,np.ones(w)/w,'same')+1e-14);p=e[:int(3*SR)].max()
    return int(np.argmax(e>.06*p)),int(np.argmax(e>.55*p))
def info(f,k):
    c=_cal.get(f)
    if c:return c
    x=load(f);a,r=onset(x);s=x[r:r+int(.45*SR)] if len(x)-r>int(.2*SR) else x[a:a+int(.45*SR)]
    n=named(f);m=69+12*np.log2(yin(s.astype('f8'),SR,30,2500)/440) if n is not None and len(s)>3000 else None
    b=x[a:a+int(1.2*SR)];c=dict(on=a,rise=r,rms=float(np.sqrt((b**2).mean())),pk=float(np.abs(x).max()),len=len(x),name=n,m=None if m is None else float(m))
    _cal[f]=c;return c
@functools.lru_cache(None)
def bank(k):
    out=[];q=I[k][0]
    for li,p in enumerate(q):
        for f in ls(p):
            c=info(f,k)
            if c['m'] is not None and c['rms']>1e-5:out.append(dict(c,f=f,layer=li))
    assert out,k
    off=int(np.round(np.median([c['m']-c['name'] for c in out])/12))*12;good=[]
    for c in out:
        r=c['name']+off;d=c['m']-r
        if abs(d-12*round(d/12))>.6:d=0 # estimator slipped: trust the name
        else:d-=12*round(d/12)
        good.append(dict(c,root=r,cents=100*d))
    if len(q)==1: # layers by measured strength when the names do not say
        by={}
        for c in good:by.setdefault(c['root'],[]).append(c)
        for v in by.values():
            v.sort(key=lambda c:c['rms'])
            for i,c in enumerate(v):c['layer']=i/max(1,len(v))
    _save();return good
@functools.lru_cache(None)
def hits(k):
    q=[(info(f,k)['pk'],f) for f in ls(D[k][0])];assert q,k;_save();return sorted(q)
@functools.lru_cache(60)
def bent(f,c):
    x=load(f);return x if abs(c)<1 else soxr.resample(x,SR*2**(c/1200),SR).astype('f4')
SHADE={'violins':(2600,-3.5),'fiddle':(2600,-4),'lyre':(4200,-2),'lyreN':(3800,-3),'strum':(3600,-3),'piano':(4000,-2),'oca':(3200,-3),'tamb':(5000,-6),'shD':(5000,-4),'shU':(5000,-4),'swell':(4000,-6)}
def shelf(x,f,db):
    A=10**(db/40);w=2*np.pi*f/SR;c,s=np.cos(w),np.sin(w)/2*np.sqrt(2);q=2*np.sqrt(A)*s
    b=[A*((A+1)+(A-1)*c+q),-2*A*((A-1)+(A+1)*c),A*((A+1)+(A-1)*c-q)];a=[(A+1)-(A-1)*c+q,2*((A-1)-(A+1)*c),(A+1)-(A-1)*c-q]
    return lfilter(np.array(b)/a[0],np.array(a)/a[0],x)
class Room:
    """A timber hall. Each seat gets its own early reflections by mirror images; the tail is shared in character."""
    def __init__(s,w=11.,d=17.,h=6.5,rt=1.7,wet=1.,warm=1.):s.w,s.d,s.h,s.rt,s.wet,s.warm=w,d,h,rt,wet,warm
    def ir(s,seat,seed):
        n=int(s.rt*1.25*SR);r=np.random.default_rng(seed);y=np.zeros((n,2));mx,my,mz=s.w/2,3.2,2.0;sx,sy,sz=s.w/2+seat[0],my+seat[1],1.2
        d0=np.hypot(np.hypot(sx-mx,sy-my),sz-mz)
        for ch,ear in((0,-.16),(1,.16)):
            for i in range(-3,4):
                for j in range(-2,3):
                    for l in range(-1,2):
                        X=(2*i*s.w+sx) if True else 0
                        for fx in(0,1):
                            for fy in(0,1):
                                for fz in(0,1):
                                    px=2*i*s.w+(-sx if fx else sx);py=2*j*s.d+(-sy if fy else sy);pz=2*l*s.h+(-sz if fz else sz)
                                    b=abs(2*i-fx)+abs(2*j-fy)+abs(2*l-fz)
                                    if b>4:continue
                                    dx,dy,dz=px-(mx+ear),py-my,pz-mz;q=np.sqrt(dx*dx+dy*dy+dz*dz);t=(q-d0+.35)/343*SR
                                    if t>=n-2:continue
                                    ang=np.arctan2(dx,dy);side=np.cos(ang-(-.75 if ch==0 else .75));g=(.55+.45*side)*(d0/q)*.66**b
                                    if b:g*=float(r.uniform(.75,1.1))*(-1 if r.random()<.35 else 1)
                                    k=int(t);fr=t-k;y[k,ch]+=g*(1-fr);y[k+1,ch]+=g*fr
        # walls dull what bounces: keep the direct sound, soften the rest
        k0=int(.004*SR);dr=y[:k0].copy();y[:k0]=0;y=lfilter([.62*s.warm],[1,-(1-.62*s.warm)],y,axis=0);y[:k0]+=dr
        t=np.arange(n)/SR;tail=np.zeros((n,2))
        for lo,hi,k,g,co in((55,220,1.1,1.,.9),(220,900,1.,1.,.55),(900,2600,.82,.72,.25),(2600,7000,.55,.42,.1)):
            z=r.normal(0,1,(n,2));z=z*(1-co)+co*z.mean(1,keepdims=True)*1.41;tail+=g*sosfilt(butter(2,[lo,hi],'band',fs=SR,output='sos'),z,axis=0)*np.exp(-6.9*t/(s.rt*k))[:,None]
        tail*=np.clip((t-.018)/.045,0,1)[:,None];tail/=np.sqrt((tail**2).sum(0));far=.20+.045*np.hypot(*seat)
        return y+tail*far*s.wet*np.sqrt((dr**2).sum()/2+1e-9)*1.05
class Score:
    def __init__(s,name,bpm,beats,seed=1,rit=(),tail=5,room=None,sway=.012,swing=0,air=0.):
        s.swing=swing;s.air=air;s.tail=tail;s.name=name;s.r=np.random.default_rng(seed);n=int(beats*64)+64;b=np.arange(n)/64
        t=1+sway*np.sin(b*2*np.pi/16)+sway*.6*np.sin(b*2*np.pi/37+1)
        for at,ln,amt in rit:t=t*(1-amt*np.clip((b-at+ln)/ln,0,1)*(b<at+.01))
        s.T=np.concatenate([[0],np.cumsum(60/(bpm*t)/64)])+.5;s.B=np.arange(n+1)/64;s.len=int((s.t(beats)+tail)*SR);s.room=room or Room()
        s.bus={};s.tmp=tempfile.mkdtemp(prefix='hwscore');s.last={};s.w=[];s.lev={};s.en={}
    def t(s,b):
        if s.swing and abs(b%1-.5)<.02:b+=s.swing # the off-beat eighth falls late
        return float(np.interp(b,s.B,s.T))
    def _put(s,k,x,t):
        i=int(t*SR);x=x[max(0,-i):];i=max(0,i);x=x[:s.len-i]
        if not len(x):return
        p=s.bus.get(k)
        if p is None: # each part lives in its own file, so a long piece never sits in memory
            p=s.bus[k]=f'{s.tmp}/{len(s.bus)}.f32'
            with open(p,'wb') as h:h.truncate(s.len*4)
        with open(p,'r+b') as h:
            h.seek(i*4);y=np.fromfile(h,'f4',len(x));y+=x;h.seek(i*4);y.tofile(h)
    def pick(s,k,m,v,avoid=()):
        B_=bank(k);nl=len(I[k][0]);best=[]
        for c in B_:
            d=abs(m-c['root'])
            if d>BEND:continue
            want=v*(nl-1)*1.15 if nl>1 else v;lay=abs(c['layer']-want)*(1. if nl>1 else 1.6)
            best.append((d*.55+lay*1.1+(4 if c['f'] in avoid else 0)+float(s.r.uniform(0,.8)),c))
        if not best:raise ValueError(f'{s.name}: {k} has no recording within {BEND} semitones of {m}')
        return min(best,key=lambda q:q[0])[1]
    def note(s,k,m,b,d,v=.6,leg=False,tag='bg',players=None,ring=None,lean=0.,late=0.):
        if isinstance(m,str):m=midi(m)
        kind=I[k][1];n_=players or I[k][3]
        if kind=='bow' and s.t(b+d)-s.t(b)>4.6: # a real arm runs out of bow
            h=round(d)/2 if d>=2 else d/2;s.note(k,m,b,h,v,leg,tag,players,ring,lean,late);s.note(k,m,b+h,d-h,v*.97,True,tag,players,ring,lean,late);return
        s.w.append((k,m,b,d,tag))
        for p in range(n_):
            av=s.last.setdefault(k,[]);c=s.pick(k,m,v*float(1+s.r.normal(0,.06)),av);av.append(c['f']);del av[:-3]
            ct=(m-c['root'])*100-c['cents']+float(s.r.normal(0,3.5 if n_==1 else 8));x=bent(c['f'],round(ct,1));q=2**(-ct/1200)
            on=int(c['on']*q);rise=int(c['rise']*q);t0=s.t(b);dur=s.t(b+d)-t0;t0+=late+float(s.r.normal(0,.007 if kind in('pluck','short') else .011))+(float(s.r.uniform(0,.018)) if p else 0)
            vv=v*float(1+s.r.normal(0,.055))
            if kind in('bow','blow'):
                pre=int(.012*SR);wait=max(0,rise-on)
                skip=max(0,on-pre,rise-int((.05 if leg else .16)*SR)) # keep the start of the bow, or join from the last note
                rel=.30 if kind=='bow' else .16;ln=int((dur+rel)*SR);y=x[skip:skip+ln].copy()
                if len(y)<ln:
                    if len(y)<dur*SR*.98: # still short: a second breath or bow, joined under the first
                        c2=int(.22*SR);z=x[rise+int(.10*SR):];z=z[:ln-len(y)+c2]
                        if len(z)>c2:
                            w=np.sin(np.linspace(0,np.pi/2,c2));y=np.concatenate([y[:-c2],y[-c2:]*w[::-1]+z[:c2]*w,z[c2:]])
                    ln=len(y)
                N_=len(y);at=int((.055 if leg else .006)*SR);y[:at]*=np.sin(np.linspace(0,np.pi/2,at))
                rl=min(N_,int((rel+.05)*SR));y[-rl:]*=np.cos(np.linspace(0,np.pi/2,rl))**1.4
                u=np.linspace(0,1,N_)
                if dur>.9:y*=.84+.24*np.sin(np.pi*np.clip(u*1.08,0,1)**(.75+.5*lean))
                if k=='cello' and dur>.55:y=vib(y,s.r)
                t0-=min(.12,(rise-skip)/SR*.75);ref=float(np.sqrt((y[int(.1*SR):int(max(.35,min(1.4,dur))*SR)]**2).mean()))
            else:
                skip=max(0,on-int(.003*SR));rg=ring if ring is not None else(1.4 if kind=='pluck' else .5);ln=int((dur+rg)*SR);y=x[skip:skip+ln].copy();rl=min(len(y),int(min(rg,.7)*SR))
                if rl>1:y[-rl:]*=np.cos(np.linspace(0,np.pi/2,rl))
                ref=.6*c['rms']+.4*c['pk']*.12
            g=.075*vv**1.3/(ref+1e-6)/np.sqrt(n_)*(1.45 if tag=='ld' else 1)
            s._put(('L:' if tag=='ld' else 'B:')+k,y*g,t0)
    def line(s,k,b,txt,v=.6,tr=0,leg=True,arc=.22,tag='ld',**kw):
        """'A3/1.5 r/1 ~D4/2': ~ is a grace note from below, > leans on the note, . is short"""
        q=[w.split('/') for w in txt.replace('|',' ').split()];tot=sum(float(d) for _,d in q);c=0;first=True
        for n,d in q:
            d=float(d)
            if n!='r':
                f=re.match(r'[~>.]*',n)[0];m=midi(n[len(f):])+tr;vv=v*(1-arc+arc*1.6*np.sin(np.pi*min(1,(c+.5)/tot)))*(1.18 if '>' in f else 1)
                if '~' in f:s.note(k,m-2,b+c-.13,.15,vv*.7,leg=leg and not first,tag=tag,**kw)
                s.note(k,m,b+c,d*(.55 if '.' in f else 1),vv,leg=leg and not first and I[k][1] in('bow','blow'),tag=tag,**kw)
            first=n=='r' or '.' in n[:3];c+=d
        return b+c
    def hit(s,k,b,v=.6,semi=0.,jit=.008,ring=None):
        q=hits(k);n=len(q);i=int(np.clip(v,0,.99)*n);av=s.last.setdefault(k,[])
        for _ in range(6):
            j=int(np.clip(i+s.r.integers(-max(1,n//7),max(1,n//7)+1),0,n-1))
            if j not in av:break
        av.append(j);del av[:-2]
        pk,f=q[j];x=bent(f,round(100*semi+float(s.r.normal(0,9)),0));y=x[max(0,int(_cal[f]['on']*2**(-semi/12))-int(.004*SR)):]
        if ring:
            y=y[:int(ring*SR)].copy();r=min(len(y),int(.25*SR));y[-r:]*=np.cos(np.linspace(0,np.pi/2,r))
        s._put('D:'+k,y*(.40*v**1.4/pk*float(1+s.r.normal(0,.08))),s.t(b)+float(s.r.normal(0,jit)))
    def beat(s,k,b,bars,pt,v,step=.5,vary=.0,**kw):
        """X strong, x plain, o soft, g ghost, . rest"""
        n=len(pt)*step
        for i in range(int(bars)):
            for j,c in enumerate(pt):
                if c!='.' and s.r.random()>=vary:s.hit(k,b+i*n+j*step,v*{'X':1.2,'x':.86,'o':.56,'g':.34}[c],**kw)
    def roll(s,k,b,n,v0,v1,step=.25):
        for j in range(n):s.hit(k,b+j*step,v0+(v1-v0)*j/n)
    def mix(s,**g):s.lev.update(g)
    def balance(s,step=10):
        """How far the tune stands above the rest, in A-weighted dB, every ten seconds; and what each part adds overall."""
        z=butter(1,[500,6000],'band',fs=SR,output='sos');n=s.len//(step*SR);e={}
        for k,x in s.bus.items():y=sosfilt(z,np.fromfile(x,'f4')).astype('f4')*np.float32(s.lev.get(k[2:],1.));e[k]=np.array([(y[i*step*SR:(i+1)*step*SR]**2).sum() for i in range(n)])
        l=sum((v for k,v in e.items() if k[0]=='L'),np.zeros(n));b=sum((v for k,v in e.items() if k[0]!='L'),np.zeros(n));T=(l+b).sum()
        r=[int(round(10*np.log10(p/q))) if p>1e-4 and q>1e-9 else '-' for p,q in zip(l,b)]
        return r,{k:round(float(10*np.log10(v.sum()/T+1e-9)),0) for k,v in sorted(e.items(),key=lambda q:-q[1].sum())}
    def render(s,out,lufs=-17.):
        s.len=min(s.len,int((s.t(max(b+d for _,_,b,d,_ in s.w))+s.tail)*SR));y=np.zeros((s.len,2),'f4');seats={};C=8*SR # no long silence at the end
        for k in s.bus:seats.setdefault((D if k[:2]=='D:' else I)[k[2:]][1 if k[:2]=='D:' else 2],[]).append(k)
        for i,(seat,ks) in enumerate(seats.items()):
            h=s.room.ir(seat,7+i).astype('f4');x=np.zeros(s.len,'f4')
            for k in ks:
                q=np.fromfile(s.bus[k],'f4',s.len);n=k[2:];x+=(shelf(q,*SHADE[n]).astype('f4') if n in SHADE else q)*np.float32(s.lev.get(n,1.))
            for j in range(0,s.len,C):
                p=x[j:j+C]
                if not p.any():continue
                for c in(0,1):
                    w=fftconvolve(p,h[:,c])[:s.len-j];y[j:j+len(w),c]+=w
        s.bus.clear();shutil.rmtree(s.tmp,ignore_errors=True)
        for c in(0,1):
            if s.air:y[:,c]=shelf(y[:,c],2200,s.air)
        y=sosfilt(butter(2,34,'high',fs=SR,output='sos'),y,axis=0).astype('f4');f=int(2.5*SR);y[-f:]*=(np.cos(np.linspace(0,np.pi/2,f))**2)[:,None].astype('f4')
        finish(y,out,s.name,lufs)
def vib(y,r):
    """Finger movement on a held note: starts late, never quite regular, a few cents wide."""
    n=len(y);t=np.arange(n)/SR;rate=5.1+float(r.normal(0,.25));w=np.cumsum(rate+.35*np.sin(2*np.pi*.7*t+r.uniform(0,6)))/SR
    depth=float(r.uniform(5,9))*np.clip((t-.28)/.5,0,1);dev=np.cumsum((2**(depth*np.sin(2*np.pi*w)/1200)-1));p=np.arange(n)+dev
    i=np.clip(p.astype(int),1,n-3);f=(p-i);a,b,c,d=y[i-1],y[i],y[i+1],y[i+2]
    return (b+.5*f*(c-a+f*(2*a-5*b+4*c-d+f*(3*(b-c)+d-a)))).astype('f4')
def finish(y,out,title,lufs):
    import subprocess
    y=y/np.abs(y).max()*.8;sf.write(out+'.tmp.wav',y,SR,subtype='FLOAT')
    e=subprocess.run(['ffmpeg','-hide_banner','-i',out+'.tmp.wav','-af','ebur128','-f','null','-'],capture_output=True,text=True).stderr
    i=float(e.split('Summary:')[1].split('I:')[1].split()[0])
    subprocess.run(['ffmpeg','-loglevel','error','-y','-i',out+'.tmp.wav','-af',f'volume={lufs-i:.2f}dB,alimiter=limit=0.84:level=false:attack=8:release=140','-ar','44100','-c:a','libmp3lame','-q:a','5','-metadata',f'title={title}','-metadata','album=Hearthwild Original Score',out+'.mp3'],check=True);os.remove(out+'.tmp.wav')
CH={'m':(0,3,7),'':(0,4,7),'sus':(0,7,14),'m7':(0,3,7,10),'5':(0,7),'sus4':(0,5,7),'sus2':(0,2,7)}
def chord(c):
    b=None
    if '/' in c:c,b=c.split('/')
    m=re.match(r'([A-G][#b]?)(.*)$',c);r=midi(m[1]+'0')%12;return [(r+i)%12 for i in CH[m[2]]],(midi(b+'0')%12 if b else r)
def pads(s,prog,b,voices,v=.4,tag='bg'):
    """voices [(inst,centre,gain)], first is the bass; each voice walks to the nearest free chord tone"""
    prev=[c for _,c,_ in voices]
    for name,d in prog:
        tones,bass=chord(name);used=[]
        for i,(k,c,g) in enumerate(voices):
            o=[bass] if i==0 else ([t for t in tones if t not in used] or tones);can=[p for p in range(c-7,c+8) if p%12 in o] or [p for p in range(c-7,c+8) if p%12 in tones]
            p=min(can,key=lambda q:abs(q-prev[i])+.3*abs(q-c));prev[i]=p
            if i:used.append(p%12)
            s.note(k,p,b,d,v*g,leg=b>0,tag=tag,late=float(s.r.uniform(0,.03)))
        b+=d
    return b
def peak():return round(resource.getrusage(resource.RUSAGE_SELF).ru_maxrss/1024)
def prog(t,d=4):return [(c.split(':')[0],float(c.split(':')[1]) if ':' in c else d) for c in t.split()]
