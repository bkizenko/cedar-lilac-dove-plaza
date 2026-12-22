"""Tiling surface textures, drawn from scratch: base colour (neutral, multiplied by vertex colour) and normal map. python3 textures.py <outdir>"""
import numpy as np,cv2,sys,os
N=1024;R=np.random.default_rng(5)
def fbm(f,octv=5,seed=0,ax=1.,ay=1.):
    o=np.zeros((N,N),'f4');a=1.;r=np.random.default_rng(seed);t=0
    for i in range(octv):
        gx,gy=max(1,int(f*ax*2**i)),max(1,int(f*ay*2**i));g=r.random((gy,gx)).astype('f4');g=np.pad(g,3,mode='wrap');s=cv2.resize(g,None,fx=N/gx,fy=N/gy,interpolation=cv2.INTER_CUBIC);px,py=int(3*N/gx),int(3*N/gy);s=s[py:py+N,px:px+N];o+=a*(s-.5);t+=a;a*=.55
    return o/t*2
def norm(h,k):
    dx=(np.roll(h,-1,1)-np.roll(h,1,1))*k;dy=(np.roll(h,-1,0)-np.roll(h,1,0))*k;n=np.stack([-dx,dy,np.ones_like(h)],-1);n/=np.linalg.norm(n,axis=-1,keepdims=True);return ((n*.5+.5)*255).astype('u1')
def save(out,k,c,h,s):cv2.imwrite(f'{out}/{k}_base.jpg',(np.clip(c,0,1)*255).astype('u1')[...,::-1],[1,90]);cv2.imwrite(f'{out}/{k}_normal.jpg',norm(h.astype('f4'),s)[...,::-1],[1,92])
def strands(n,l,w,spread,seed,lo=.35):
    """layered straws: later ones lie on top. returns height and per-straw tone"""
    r=np.random.default_rng(seed);H=np.zeros((N,N),'f4');T=np.full((N,N),.30,'f4')
    for i in range(n):
        x,y=r.uniform(0,N),r.uniform(0,N);a=r.normal(0,spread);L=l*r.uniform(.5,1.3);d=np.array([np.sin(a),np.cos(a)])*L;m=np.array([r.normal(0,L*.04),0]);z=.25+.75*i/n;t=r.uniform(lo,1.)*(.55+.45*i/n);ww=max(1,int(w*r.uniform(.6,1.4)))
        P=np.array([[x,y],[x+d[0]/2+m[0],y+d[1]/2],[x+d[0],y+d[1]]])
        for ox in(-N,0,N):
            for oy in(-N,0):
                q=np.int32((P+[ox,oy])*8)
                if q[:,0].max()<0 or q[:,0].min()>N*8 or q[:,1].max()<0 or q[:,1].min()>N*8:continue
                cv2.polylines(T,[q],False,float(t*.28),ww+3,cv2.LINE_AA,3);cv2.polylines(T,[q],False,float(t),ww,cv2.LINE_AA,3);cv2.polylines(H,[q],False,float(z*.55),ww+2,cv2.LINE_AA,3);cv2.polylines(H,[q],False,float(z),max(1,ww-1),cv2.LINE_AA,3)
    return H,T
def tint(t,a,b,c):
    """three-stop ramp"""
    t=np.clip(t,0,1)[...,None];a,b,c=(np.array(x,'f4') for x in(a,b,c));return np.where(t<.5,a+(b-a)*t*2,b+(c-b)*(t*2-1))
def main(out):
    os.makedirs(out,exist_ok=True)
    H,T=strands(5200,210,5,.10,1);T=T*(1+.35*fbm(5,4,2));save(out,'thatch',tint(T,(.10,.085,.065),(.50,.44,.35),(.98,.90,.74)),cv2.GaussianBlur(H,(0,0),1.1),7)
    # wood: bark streaks, splits, knots
    g=fbm(26,5,3,1,.10);sp=np.clip(1-np.abs(fbm(18,4,4,1,.07))*9,0,1);h=.5+.5*g-.8*sp;c=np.clip(.52+.38*g-.42*sp+.14*fbm(4,4,6),0,1);save(out,'wood',tint(c,(.12,.095,.075),(.52,.45,.38),(.95,.88,.78)),cv2.GaussianBlur(h.astype('f4'),(0,0),1.2),6)
    # hide: wrinkles, stains, short hair patches
    w=np.clip(1-np.abs(fbm(7,5,7))*6,0,1);w2=np.clip(1-np.abs(fbm(13,4,8,1,.6))*7,0,1);st=fbm(3,6,9);Hh,Th=strands(3800,46,2,.5,10,.5);hp=np.clip((fbm(3,4,12)-.02)*5,0,1);c=np.clip(.60+.55*st-.34*w-.20*w2+.12*fbm(60,3,13),0,1)*(1-hp*.6)+hp*.6*Th;h=-.7*w-.45*w2+.4*st+hp*.35*Hh;save(out,'hide',tint(c,(.11,.08,.06),(.50,.42,.34),(.96,.87,.76)),cv2.GaussianBlur(h.astype('f4'),(0,0),1.6),7)
    # daub: cracks, straw flecks, water stains
    cr=np.clip(1-np.abs(fbm(6,5,14))*30,0,1);b=fbm(8,6,15);Hs,Ts=strands(260,40,2,3,16,.6);fl=(Hs>0)*.35;c=np.clip(.66+.42*b-.32*cr+.10*fbm(80,3,17),0,1)*(1-fl)+fl*Ts;save(out,'daub',tint(c,(.16,.12,.09),(.58,.50,.42),(.94,.88,.80)),cv2.GaussianBlur((b*.8-cr*.7+fl*.3).astype('f4'),(0,0),1.3),9)
    r1=fbm(5,7,18);cr=np.clip(1-np.abs(fbm(5,5,19))*10,0,1);li=np.clip((fbm(6,5,21)-.12)*5,0,1)[...,None];c=tint(np.clip(.5+.6*r1-.4*cr,0,1),(.16,.155,.15),(.50,.49,.47),(.88,.87,.84));c=c*(1-.45*li)+np.array([.44,.46,.30])*.45*li;save(out,'rock',c,cv2.GaussianBlur((r1*1.2-cr*.6).astype('f4'),(0,0),1.2),10)
    # trodden earth: clods, pebbles, bits of straw
    b=.45*fbm(5,5,22)+.6*fbm(28,5,28);P=np.zeros((N,N),'f4');r=np.random.default_rng(23)
    for _ in range(520):
        x,y,s=r.integers(0,N),r.integers(0,N),r.uniform(2,8)
        for ox in(-N,0,N):
            for oy in(-N,0,N):cv2.ellipse(P,(int(x+ox),int(y+oy)),(int(s),max(1,int(s*.7))),r.uniform(0,180),0,360,float(r.uniform(.5,1)),-1,cv2.LINE_AA)
    Hs,Ts=strands(420,42,2,3,24,.6);c=np.clip(.46+.55*b+.10*fbm(70,3,25),0,1);c=np.where(P>.1,.45+.5*P,c);c=np.where(Hs>.0,.35*c+.65*Ts,c);save(out,'earth',tint(c,(.16,.14,.115),(.47,.42,.355),(.86,.81,.73)),cv2.GaussianBlur((b*.9+P*.5+Hs*.25).astype('f4'),(0,0),1.2),9)
    H,T=strands(9000,74,3,.75,26,.30);c=tint(T*(1+.5*fbm(6,5,27)),(.07,.08,.045),(.35,.365,.215),(.76,.73,.50));save(out,'grass',c,cv2.GaussianBlur(H,(0,0),1.),6)
if __name__=='__main__':main(sys.argv[1])
