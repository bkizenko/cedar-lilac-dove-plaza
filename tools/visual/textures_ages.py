"""Built surfaces for the later ages: cut stone, brick, roof tile, plank, plaster, shingle, marble. Same rules as textures.py. python3 textures_ages.py <outdir>"""
import sys
from textures import *
def blur(a,s):return cv2.GaussianBlur(a.astype('f4'),(0,0),s)
def cells(rows,cols,seed,jit=.18,off=.5,gap=5,rnd=9,vary=True):
    """courses of blocks: height map, per-block tone, joint mask; tiles both ways"""
    r=np.random.default_rng(seed);H=np.zeros((N,N),'f4');T=np.zeros((N,N),'f4');M=np.zeros((N,N),'f4');ys=np.linspace(0,N,rows+1);
    if vary:ys[1:-1]+=r.uniform(-.22,.22,rows-1)*N/rows
    for j in range(rows):
        n=cols if not vary else max(2,cols+r.integers(-1,2));w=r.uniform(1-jit*2,1+jit*2,n);x=np.concatenate([[0],np.cumsum(w)/w.sum()])*N+(j%2)*off*N/n+(r.uniform(0,40) if vary else 0)
        for i in range(n):
            t=r.uniform(.25,.85);tl=r.normal(0,.10,2);x0,x1,y0,y1=x[i]+gap/2,x[i+1]-gap/2,ys[j]+gap/2,ys[j+1]-gap/2
            for ox in(0,-N,N):
                a,b=int(x0+ox),int(x1+ox)
                if b<=0 or a>=N:continue
                a_,b_=max(a,0),min(b,N);yy,xx=np.mgrid[int(y0):int(y1),a_:b_].astype('f4');d=np.minimum(np.minimum(xx-a,b-xx),np.minimum(yy-y0,y1-yy));h=np.clip(d/rnd,0,1);h=np.sqrt(1-(1-h)**2);s=(slice(int(y0),int(y1)),slice(a_,b_));H[s]=h*(.8+.2*t)+tl[0]*(xx-(a+b)/2)/(b-a)+tl[1]*(yy-(y0+y1)/2)/(y1-y0);T[s]=t;M[s]=h
    return H,T,M
def main(out):
    os.makedirs(out,exist_ok=True)
    # cut stone, hand-dressed, uneven courses
    H,T,M=cells(7,5,61,.22,.5,9,16);f=fbm(10,6,62);p=fbm(60,4,63);st=fbm(3,5,64);c=np.clip(.30+.40*T+.26*f+.12*p+.18*st,0,1)*(.42+.58*M)+.0;save(out,'ashlar',tint(c,(.17,.155,.135),(.52,.485,.43),(.90,.86,.78)),blur(H*1.1+.30*f+.16*p,1.1),10)
    # rubble: small irregular field stone in earth mortar
    H,T,M=cells(13,9,65,.34,.5,8,13);c=np.clip(.26+.46*T+.30*f+.12*p,0,1)*(.40+.60*M);save(out,'rubble',tint(c,(.17,.15,.125),(.50,.465,.41),(.88,.84,.76)),blur(H*1.2+.35*f+.15*p,1.2),10)
    # mud or fired brick
    H,T,M=cells(18,6,67,.03,.5,6,6,False);c=np.clip(.30+.36*T+.22*f+.14*p+.10*st,0,1)*(.52+.48*M)+.10*(1-M);save(out,'brick',tint(c,(.20,.15,.11),(.55,.46,.37),(.90,.82,.70)),blur(H*.9+.25*f+.2*p,1.),8)
    # curved clay roof tile, overlapping down the slope (v runs up the roof)
    y,x=np.mgrid[0:N,0:N].astype('f4');nc,nr=10,8;r=np.random.default_rng(68);u=x*nc/N;ci=np.floor(u).astype(int);fu=u-ci;v=(y*nr/N+r.uniform(-.05,.05,nc)[ci%nc])%nr;ri=np.floor(v).astype(int)%nr;fv=v-np.floor(v);tone=r.uniform(.2,.9,(nr,nc))[ri,ci%nc];crown=np.sin(np.pi*np.clip((fu-.16)/.68,0,1))**.7;pan=(fu<.16)|(fu>.84);h=crown*.8+fv*.42;edge=np.clip(1-(1-fv)*14,0,1);c=np.clip(.22+.38*tone+.24*f+.10*p,0,1)*(.45+.55*np.where(pan,.25,.35+.65*crown))*(1-.55*np.clip(1-fv*9,0,1));save(out,'tile',tint(c,(.17,.13,.10),(.55,.46,.38),(.95,.88,.78)),blur(h+.12*f,1.2),13)
    # sawn planks, vertical, gaps and nail marks
    r=np.random.default_rng(70);n=9;xs=np.linspace(0,N,n+1);xs[1:-1]+=r.uniform(-14,14,n-1);g=fbm(30,5,71,1,.06);k=fbm(5,4,72,1,.25);c=np.zeros((N,N),'f4');h=np.zeros((N,N),'f4')
    for i in range(n):
        a,b=int(xs[i]),int(xs[i+1]);d=np.minimum(np.arange(a,b)-a,b-1-np.arange(a,b))[None];e=np.clip(d/7,0,1);t=r.uniform(.35,.75);rl=int(r.integers(0,N));c[:,a:b]=np.clip(t+.34*np.roll(g,rl,0)[:,a:b]+.20*np.roll(k,rl,0)[:,a:b],0,1)*(.30+.70*np.clip(d/4,0,1));h[:,a:b]=np.sqrt(1-(1-e)**2)*(.8+.3*r.random())+.28*np.roll(g,rl,0)[:,a:b]
    save(out,'plank',tint(c,(.12,.095,.07),(.50,.43,.35),(.92,.84,.73)),blur(h,1.),8)
    # lime plaster: trowel sweeps, hairline cracks, damp stains
    cr=np.clip(1-np.abs(fbm(4,5,74))*46,0,1)*(fbm(3,3,75)>.05);sw=fbm(9,4,76,1,.4);s2=fbm(3,6,77);c=np.clip(.66+.20*s2+.13*sw+.07*p-.36*cr,0,1);save(out,'plaster',tint(c,(.25,.22,.18),(.60,.565,.50),(.93,.90,.84)),blur(.5*sw+.2*p-.5*cr+.35*s2,1.3),6)
    # split-wood shingles, v runs up the roof
    H=np.zeros((N,N),'f4');C=np.zeros((N,N),'f4');r=np.random.default_rng(78);nr=11;hh=N/nr
    for j in range(nr):
        x0=r.uniform(0,40);y0=j*hh
        while x0<N+40:
            w=r.uniform(38,86);t=r.uniform(.25,.85);dp=r.uniform(-9,9)
            for ox in(0,-N):
                a,b=int(max(0,x0+ox)),int(min(N,x0+w-4+ox))
                if b<=a:continue
                ya,yb=int(y0+dp),int(y0+hh+dp)
                for oy in(0,N,-N):
                    p0,p1=max(0,ya+oy),min(N,yb+oy)
                    if p1<=p0:continue
                    v=((np.arange(p0,p1)-oy-ya)/hh)[:,None];H[p0:p1,a:b]=.25+.75*v;C[p0:p1,a:b]=t*(.55+.45*np.clip(v*7,0,1))
            x0+=w
    gr=fbm(44,4,79,1,.12);c=np.clip(C*.8+.10+.34*gr+.12*st,0,1);save(out,'shingle',tint(c,(.11,.10,.085),(.48,.44,.385),(.88,.84,.76)),blur(H+.22*gr,1.1),9)
    # pale marble: soft veins, rain streaks
    vn=np.clip(1-np.abs(fbm(3,6,81,1,.6)+.25*fbm(12,4,82))*13,0,1);c=np.clip(.72+.16*s2+.06*p-.09*vn+.10*fbm(16,3,83,1,.08),0,1);save(out,'marble',tint(c,(.32,.30,.28),(.66,.64,.60),(.96,.94,.90)),blur(.25*s2+.12*p-.15*vn,1.5),4)


    # weathered standing stone: broad stains, pits, faint grain, nothing that repeats loudly
    a=fbm(2,7,91);pt=np.clip(fbm(46,4,92)-.22,0,1)*2;gr=fbm(20,5,93,1,.35);lc=np.clip((fbm(9,6,94)-.20)*4,0,1);c=np.clip(.56+.22*a+.12*gr-.10*pt+.16*lc+.10*fbm(5,6,95),0,1);save(out,'crag',tint(c,(.22,.21,.19),(.56,.545,.505),(.90,.885,.84)),blur(.5*a+.45*gr-.35*pt+.15*lc,1.6),9)
if __name__=='__main__':main(sys.argv[1])
