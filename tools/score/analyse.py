"""Objective measurements of every finished piece, from the mp3 and from the written notes.
usage: python3 analyse.py <folder of mp3s> [more folders] > table.json"""
import sys,os,json,glob,subprocess,numpy as np
SR=44100
def decode(f):
    p=subprocess.run(['ffmpeg','-loglevel','error','-i',f,'-f','f32le','-ac','2','-ar',str(SR),'-'],capture_output=True,check=True)
    return np.frombuffer(p.stdout,'f4').reshape(-1,2)
def loud(f):
    e=subprocess.run(['ffmpeg','-hide_banner','-i',f,'-af','ebur128=peak=true','-f','null','-'],capture_output=True,text=True).stderr.split('Summary:')[1]
    g=lambda k:float(e.split(k)[1].split()[0]);return g('I:'),g('LRA:'),g('Peak:')
def measure(f):
    x=decode(f);m=x.mean(1);N=8192;H=4096;w=np.hanning(N);fr=np.fft.rfftfreq(N,1/SR)
    a=(12194**2*fr**4)/((fr**2+20.6**2)*np.sqrt((fr**2+107.7**2)*(fr**2+737.9**2))*(fr**2+12194**2)+1e-9);a=(a*1.2589)**2
    n=(len(m)-N)//H;P=np.empty((n,len(fr)),'f4')
    for i in range(n):P[i]=np.abs(np.fft.rfft(m[i*H:i*H+N]*w))**2
    Q=P*a;T=Q.sum(1);tot=T.sum();sh=lambda lo:10*np.log10(Q[:,fr>=lo].sum()/tot+1e-12)
    act=T>np.percentile(T,95)*1e-3
    # a thin sustained high: one narrow line above 900 Hz holds the most energy for 0.45 s or more, and carries >35% of what is heard
    b=np.where(fr>=900)[0][0];pk=Q[:,b:].argmax(1)+b;c=np.array([Q[i,max(0,p-3):p+4].sum() for i,p in enumerate(pk)])/np.maximum(T,1e-12)
    ok=(c>.35)&act;thin=np.zeros(n,bool);i=0
    while i<n:
        j=i
        while j<n and ok[j] and abs(pk[j]-pk[i])<=3:j+=1
        if (j-i)*H/SR>=.45:thin[i:j]=True
        i=max(j,i+1)
    # stereo width and tail: how alive the room is
    l,r=x[:,0],x[:,1];wid=float(np.sqrt(((l-r)**2).mean()/(((l+r)**2).mean()+1e-12)))
    I,L,pkdb=loud(f);cen=float((fr*Q.sum(0)).sum()/tot)
    return dict(sec=round(len(m)/SR),lufs=I,lra=L,peak=pkdb,over2k=round(sh(2000),1),over4k=round(sh(4000),1),over8k=round(sh(8000),1),centroid=round(cen),thinHigh=round(100*thin.sum()/max(1,act.sum()),1),width=round(wid,2))
def written():
    """Runs the composing code without making sound: which notes the leads play and how far recordings are bent."""
    import sampler as S,pieces as A,pieces2 as B
    out={}
    def note(s,k,m,b,d,v=.6,pan=0,send=.5,layer=None,leg=False,ring=1.6,jit=.01,tag='bg'):
        r=min(ROOTS(k),key=lambda q:abs(q-m));s.log.append((k,m,b,d));s.w=getattr(s,'w',[]);s.w.append((k,m,d,tag,m-r))
    import functools
    @functools.lru_cache(None)
    def ROOTS(k):
        from bank import files,note_of
        return tuple({note_of(f)+S.OFF.get(k,12) for f in files(k) if note_of(f) is not None})
    S.Score.note=note;S.Score.hit=lambda *a,**k:None
    for f in A.ALL+B.NEW:
        w=f().w;ld=[(m,d) for k,m,d,t,_ in w if t=='ld' and k not in('strum',)]
        ms=np.array([m for m,_ in ld]);ds=np.array([d for _,d in ld]);o=np.argsort(ms);cd=np.cumsum(ds[o])/ds.sum()
        q=lambda p:int(ms[o][np.searchsorted(cd,p)])
        out[f.__name__.replace('_','-')]=dict(lead=sorted({k for k,_,_,t,_ in w if t=='ld'}),lo=int(ms.min()),mid=q(.5),hi=int(ms.max()),above=round(100*ds[ms>=79].sum()/ds.sum()),bend=max(abs(x) for *_,x in w),bent=round(100*np.mean([abs(x)>3 for *_,x in w]),1))
    return out
if __name__=='__main__':
    W=written();R={}
    for d in sys.argv[1:]:
        for f in sorted(glob.glob(d+'/*.mp3')):
            n=os.path.basename(f)[:-4];R[n]={**measure(f),**W.get(n,{})};print(n,R[n],file=sys.stderr,flush=True)
    json.dump(R,sys.stdout,indent=1)
