"""Checks every pitched recording against the note its file name claims. Prints octave and cent offsets per instrument."""
import sys
from bank import *
def yin(x,sr,lo=25,hi=3000):
    x=x-x.mean();n=len(x);F=np.fft.rfft(x,2*n);ac=np.fft.irfft(np.abs(F)**2)[:n]
    c=np.concatenate([[0],np.cumsum(x**2)]);m=min(n//2,int(sr/lo));t=np.arange(m)
    d=(c[n-t]-c[0])+(c[n]-c[t])-2*ac[:m];cm=d.copy();cm[0]=1;cm[1:]=d[1:]*np.arange(1,m)/np.maximum(np.cumsum(d[1:]),1e-12)
    a=int(sr/hi);b=None
    for th in(.08,.15,.3):
        k=np.where(cm[a:]<th)[0]
        if len(k):
            i=a+k[0]
            while i+1<m and cm[i+1]<cm[i]:i+=1
            b=i;break
    if b is None:b=a+int(np.argmin(cm[a:]))
    if 0<b<m-1:
        p,q,r=cm[b-1],cm[b],cm[b+1];b=b+.5*(p-r)/(p-2*q+r+1e-12)
    return sr/b
if __name__=='__main__':
    for k in(sys.argv[1:] or D):
        out=[]
        for f in files(k):
            n=note_of(f)
            if n is None:continue
            i=sf.info(f);a=int(.35*i.samplerate);x,sr=sf.read(f,start=min(a,i.frames//4),frames=int(.35*i.samplerate),always_2d=True)
            x=x.mean(1)
            if len(x)<2000 or abs(x).max()<1e-5:continue
            out.append((n,69+12*np.log2(yin(x,sr)/440),os.path.basename(f)))
        if not out:print(k,'NO FILES');continue
        o=np.array([b-a for a,b,_ in out]);med=int(np.round(np.median(o)/12))*12;c=(o-med)*100;ns=sorted(set(int(a) for a,_,_ in out))
        gaps=max([b-a for a,b in zip(ns,ns[1:])] or [0])
        print(f'{k:6} files {len(out):3} named+{med:3} roots {ns[0]+med}-{ns[-1]+med} maxgap {gaps} cents med {np.median(c):+.0f} iqr {np.percentile(c,25):+.0f}..{np.percentile(c,75):+.0f} off>60c {int((abs(c)>60).sum())} rr {len(out)/len(ns):.1f}',flush=True)
