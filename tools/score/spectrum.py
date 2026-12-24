"""Octave-band levels (dB under the total) and how often something is struck, so a new piece can be laid beside the good example."""
import sys
from analyse import *
B=[20,80,160,320,640,1250,2500,5000,10000]
def row(f):
    m=decode(f).mean(1);n=len(m)//2048;X=np.abs(np.fft.rfft(m[:n*2048].reshape(n,2048)*np.hanning(2048)))**2;fr=np.fft.rfftfreq(2048,1/SR)
    F=np.fft.rfft(m);q=np.abs(F)**2;g=np.fft.rfftfreq(len(m),1/SR);T=q[(g>20)].sum()
    b=[round(10*np.log10(q[(g>=a)&(g<c)].sum()/T+1e-12)) for a,c in zip(B,B[1:])]
    L=np.log10(X+1e-6);fl=np.maximum(0,np.diff(L,axis=0)).mean(1);pk=((fl[1:-1]>fl[:-2])&(fl[1:-1]>fl[2:])&(fl[1:-1]>fl.mean()+1.*fl.std())).sum()/(len(m)/SR)
    return b,round(float(pk),2)
print('bands from',B)
for f in sys.argv[1:]:print(os.path.basename(f)[:-4].ljust(24),*row(f))
