"""Signature halls for seven more peoples: Sandrill, Nilemark, Vedara, Quillan, Mekhari, Brythen, Rusvolt."""
from ages4 import *
import ages4,stone,hwkit
def tri(P,col,tag,uv=None):
    m=Mesh(P,[(0,1,2)],col);P=np.array(P,float);u=unit(P[1]-P[0]);v=unit(np.cross(np.cross(P[1]-P[0],P[2]-P[0]),u));m.uv=np.stack([(P-P[0])@u,(P-P[0])@v],-1)+3;return tg(m,tag)
def thatchroof(e0,e1,r1,r0,th,col,lod,layers=5):
    """straight thatch slope in stepped courses"""
    O=[];e0,e1,r0,r1=[np.array(p,float) for p in(e0,e1,r0,r1)];k=(layers,3,1)[lod]
    for i in range(k):
        t0,t1=i/k,(i+1)/k;a,b=e0+(r0-e0)*t0,e1+(r1-e1)*t0;c,d=e1+(r1-e1)*min(1,t1+.03),e0+(r0-e0)*min(1,t1+.03);m,_=slope(tuple(a),tuple(b),tuple(c),tuple(d),th,col*(.92+.10*(i%2)),'thatch',lift=0,nu=(12,6,2)[lod],nv=(2,1,1)[lod],under=(.10,.08,.05),utag='thatch',edge=col*.6,seed=i+3);O.append(m)
    return O
def nilemark_temple(lod):
    """pylon temple: twin battered towers, banner masts, columned court and hall"""
    M=[];c=lin('#c9bb9b');cc=lin('#bfae8a');q=R_(3)
    def pylon(x):
        O=[block((x-4.6,0,8.0),(x+4.6,12.5,11.4),c,'marble',(1.,2,4)[lod],batter=.85)];O+=[block((x-4.15,12.5,8.45),(x+4.15,12.75,10.95),c*1.05,'marble',3)];n=(5,3,2)[lod]
        for i in range(n):t=i/(n-1);r=.05+.42*t**1.8;O.append(block((x-3.95-r,12.75+.8*i/n,8.7-r),(x+3.95+r,12.75+.8*(i+1)/n+.01,10.75+r),c*1.06,'marble',4))
        if lod<2:
            for sx in(-1,1):O.append(bar((x+sx*4.62,0,11.42),(x+sx*3.82,12.5,10.62),.20,.20,c*1.08,'marble',(0,0,1)))
            # carved bands: two rows of figures in low relief
            for y0,hh in((2.2,3.2),(6.6,3.0)):
                for j in range(4):
                    xx=x-2.7+j*1.8;zz=11.42-.85*(y0/12.5);ln=-.068;f=lambda a,b,w,h:bar((xx+a,y0+b,zz+ln*b+.02),(xx+a+w,y0+b+h,zz+ln*(b+h)+.02),.24,.07,mix(lin(('#a5714f','#6f7f86','#b29352')[j%3]),c,.55),'marble',(0,0,1));s=1 if x<0 else -1
                    O+=[f(-.12*s,0,.10*s,hh*.45),f(.18*s,0,-.05*s,hh*.45),f(0,hh*.42,.02,hh*.34),f(.1*s,hh*.62,.62*s,hh*.12),tg(blob((xx+.03*s,y0+hh*.88,zz+ln*hh*.9+.03),(.17,.20,.06),mix(lin('#8d5a3f'),c,.5),8,6),'marble'),bar((xx-.18,y0+hh*.97,zz+ln*hh+.03),(xx+.2,y0+hh*1.0,zz+ln*hh+.03),.10,.08,lin('#b29352'),'marble',(0,0,1))]
            for sx in(-1.9,1.9):
                O.append(tg(tube([(x+sx,0,11.95),(x+sx,15.2,11.55)],[.14,.08],OAK*.9,(9,6)[lod]),'wood'));w=np.array([[(x+sx+.1+u*1.5,14.9-v*.8-.25*u*u,11.55+.18*math.sin(u*5+v)*u) for v in(0,.5,1)] for u in np.linspace(0,1,7)]);fl=sheet(w,lin('#a4583f') if sx<0 else lin('#b7a474'),(0,0,1));O+=[tg(fl,'cloth'),tg(Mesh(fl.v,fl.t[:,::-1],fl.c,-fl.n),'cloth')]
        return O
    M+=pylon(-6.1)+pylon(6.1)+[block((-1.75,5.6,8.4),(1.75,8.4,11.0),c*1.03,'marble',2),block((-1.7,8.4,8.3),(1.7,8.75,11.1),c*1.08,'marble',3)]+[block((s*1.75-.45,0,8.3),(s*1.75+.45,5.7,11.1),c*1.04,'marble',2) for s in(1,-1)]
    if lod<2:M.append(tg(blob((0,7.2,11.02),(.42,.42,.10),lin('#b8923f'),16,8),'plain'));M+=[bar((s*.4,7.25,11.03),(s*1.5,7.45,11.03),.10,.32,lin('#a5714f'),'marble') for s in(1,-1)]
    # court walls, colonnade, hall
    for a,b in(((8.6,8.5),(8.6,-13.5)),((-8.6,-13.5),(-8.6,8.5)),((8.6,-13.5),(-8.6,-13.5))):M.append(wall(a,b,0,6.0,c*.98,'marble',[],.8,seed=int(a[0]+30),step=1.6))
    M+=[block((s*8.6-.2 if s>0 else -8.8,6.0,-13.7),(8.8 if s>0 else s*8.6+.2,6.35,8.5),c*1.06,'marble',3) for s in(1,-1)];M+=[block((s*8.0-.6,0,-13.5),(s*8.0+.6,6.0,8.4),c*.95,'marble',3) for s in(1,-1)] if lod==2 else [block((min(s*7.9,s*8.5),0,-13.5),(max(s*7.9,s*8.5),5.95,8.4),c*.95,'marble',2,top=True) for s in(1,-1)]
    M.append(block((-8.4,0,-13.4),(8.4,.18,8.4),cc,'ashlar',3))
    def col(h,r=.52):
        n=(16,10,6)[lod];O=[lathe([(r*1.35,0),(r*1.35,.22),(r*1.0,.25),(r*1.12,.9),(r*1.05,h*.62),(r*.86,h*.76)],n,cc*1.05,'marble',flute=0),lathe([(r*.88,h*.76),(r*.95,h*.78),(r*.88,h*.80),(r*1.15,h*.86),(r*1.5,h*.94),(r*1.52,h*.965),(r*.8,h*.97)],n,lin('#a99a6a'),'marble'),block((-r*.75,h*.965,-r*.75),(r*.75,h,r*.75),cc,'marble',4)]
        if lod<2:O+=[lathe([(r*.93+.03,y),(r*.93+.03,y+.10)],n,x,'marble',cap=False) for y,x in((h*.74,lin('#a5714f')),(h*.70,lin('#6f7f86')))]
        return J(O)
    K=col(5.0);
    for s in(1,-1):
        for z in np.linspace(5.6,-1.6,(5,5,3)[lod]):M.append(K.at(s*5.9,.18,z))
        M.append(block((min(s*5.3,s*8.2),5.18,-2.4),(max(s*5.3,s*8.2),5.85,6.4),c*1.04,'marble',3))
    K2=col(6.9,.62)
    for x in(-6,-3.6,-1.7,1.7,3.6,6)[::(1,1,1)[lod]]:M.append(K2.at(x,.18,-4.2))
    M+=[block((-8.2,7.05,-13.2),(8.2,8.1,-3.5),c*1.03,'marble',3),block((-8.4,8.1,-13.4),(8.4,8.45,-3.3),c*1.08,'marble',3),block((-8.2,0,-13.2),(8.2,7.1,-6.6),c*.9,'marble',2,top=False),oakdoor((0,.18,-6.55),1.8,4.0,0,lin('#7b5638'),lod,2)]
    if lod<2: # seated guardians flanking the gate and an avenue
        st=lin('#b3a283')
        for s in(1,-1):
            x=s*3.7;z=13.4;P=[block((x-.85,0,z-1.3),(x+.85,.55,z+1.3),st,'marble',2),block((x-.75,.55,z-1.1),(x+.75,1.95,z+.35),st,'marble',2),block((x-.72,1.95,z-1.15),(x+.72,3.2,z-.85),st,'marble',2)]
            P+=[tg(tube([(x+t*.30,1.95,z-.45),(x+t*.30,2.0,z+.55),(x+t*.30,.62,z+.62)],[.27,.25,.19],st*1.04,10),'marble') for t in(1,-1)]+[tg(lathe([(.40,1.85),(.42,2.3),(.62,3.05),(.55,3.28),(.17,3.38),(.17,3.5)],14,st*1.05,'marble',(x,0,z-.5)),'marble'),tg(blob((x,3.82,z-.44),(.27,.36,.30),st*1.08,12,9),'marble')]
            P+=[tg(tube([(x+t*.60,3.1,z-.5),(x+t*.64,2.35,z-.42),(x+t*.34,2.12,z+.35)],[.15,.13,.11],st*1.05,8),'marble') for t in(1,-1)]+[lathe([(.52,3.28),(.44,3.75),(.36,4.10),(.05,4.22)],12,lin('#9b8a5c'),'marble',(x,0,z-.60)),bar((x-.35,.58,z+.75),(x+.35,.58,z+.75),.5,.16,st,'marble')]
            M+=P
    m=J(M);return grime(bake(m,2.8,(18,11,7)[lod]),1.8,.25),Mesh()
def sandrill_tomb(lod):
    """temple front cut into a red cliff: two storeys of columns, broken pediment, round shrine, urns"""
    q=R_(9);M=[];c=lin('#ab7d64');n=(70,30,12)[lod];W,H=17.0,24.0;zf=0.
    # cliff: height sheet with a cut recess
    xs=np.linspace(-W,W,n);ys=np.linspace(-.5,H,int(n*.75));A=[]
    for x in xs:
        r=[]
        for y in ys:
            yy=y*(1-.10*abs(x/W)**3)-2.2*abs(x/W)**4*(y/H);p=np.array([[x,y,0.]]);z=-y*.09+1.35*noise(p,.22,3)[0]+.55*noise(p,.7,4)[0]+.30*math.sin(y*1.9+noise(p,.3,8)[0]*2);z+=1.6*np.clip((abs(x)-7.4)/2.5,0,1);r.append((x,yy,z-1.2 if abs(x)>7.3 or y>18.3 else -2.6))
        A.append(r)
    A=np.array(A);band=np.sin(A[...,1]*2.3+1.5*noise(A,.25,5))*.5+.5;col=mix(lin('#8f5c47'),lin('#b98a6c'),band)*(1+.15*noise(A,.9,6))[...,None];s=sheet(A,col,(0,0,1));s.uv=np.stack([A[...,0],A[...,1]],-1).reshape(-1,2);M.append(tg(s,'crag'))
    T_=[];X=np.linspace(-W,W,n);Tp=np.array([[(x,A[i,-1,1],A[i,-1,2]),(x,A[i,-1,1]-.8+1.0*float(noise(np.array([[x,1.,1.]]),.3,2)[0]),A[i,-1,2]-4),(x,A[i,-1,1]-2.4,-9.)] for i,x in enumerate(X)]);M.append(tg(sheet(Tp,lin('#a3745a'),(0,1,0)),'crag'))
    for s_ in(1,-1):Sd=np.array([[(s_*W,y,z) for y,z in((A[-1 if s_>0 else 0,j,1],A[-1 if s_>0 else 0,j,2]),(A[-1 if s_>0 else 0,j,1]*.9-.2,-9.))] for j in range(0,len(ys),2)]);M.append(tg(sheet(Sd,lin('#96654e'),(s_,0,0)),'crag'))
    # recess floor and cheeks
    M+=[block((-7.6,-.2,-3),(7.6,.5,2.4),c*1.05,'marble',2)]+[block((-6.2-.4*i,-.2,2.2),(6.2+.4*i,.5-.17*(i+1),2.75+.4*i),c*1.05,'marble',2) for i in range(2)]
    def col_(x,y,h,z,r=.48):
        k=(18,11,7)[lod];return J([lathe([(r*1.45,0),(r*1.45,.18),(r*1.15,.26),(r*1.18,.40),(r,.46),(r*.98,h*.45),(r*.84,h*.86),(r*.95,h*.875),(r*.9,h*.89),(r*1.45,h*.965)],k,c*1.08,'marble',(x,y,z)),block((x-r*1.45,y+h*.96,z-r*1.45),(x+r*1.45,y+h,z+r*1.45),c*1.06,'marble',4)])
    def leaves(x,y,h,z,r=.48):return [tg(ribbon([V(x+r*.95*math.cos(a),y+h*.885,z+r*.95*math.sin(a)),V(x+r*1.25*math.cos(a),y+h*.93,z+r*1.25*math.sin(a)),V(x+r*1.6*math.cos(a),y+h*.945,z+r*1.6*math.sin(a))],[.10,.10,.03],c*1.1),'marble') for a in np.linspace(0,TAU,10)[:-1]] if lod==0 else []
    xs1=(-6.3,-4.1,-1.75,1.75,4.1,6.3);h1=7.6;z=.35
    M+=[block((-7.4,.5,-2.7),(7.4,8.9,-1.3),c*.96,'marble',1.5)]
    for x in xs1:M+=[col_(x,.5,h1,z)]+leaves(x,.5,h1,z)
    ent=lambda x0,x1,y,z1,k=1:[block((x0,y,-2.6),(x1,y+.55*k,z1),c*1.04,'marble',3),block((x0-.05,y+.55*k,-2.6),(x1+.05,y+.95*k,z1+.02),c*.98,'marble',3),block((x0-.32,y+.95*k,-2.6),(x1+.32,y+1.25*k,z1+.36),c*1.10,'marble',3)]
    M+=ent(-7.0,7.0,8.1,1.0);
    for s_ in(1,-1):M.append(bar((s_*3.4,9.45,.55),(0,10.7,.55),1.25,.26,c*1.1,'marble'))
    M.append(tri([(-3.1,9.35,.75),(3.1,9.35,.75),(0,10.45,.75)],c,'marble'))
    M+=[block((-1.35,.5,-1.45),(1.35,5.6,-1.05),(.03,.02,.015),'plain',3),block((-1.75,.5,-1.4),(-1.35,6.0,-.8),c*1.1,'marble',3),block((1.35,.5,-1.4),(1.75,6.0,-.8),c*1.1,'marble',3),block((-1.95,5.6,-1.4),(1.95,6.2,-.6),c*1.1,'marble',3)]
    # upper storey: side aedicules with half pediments and a round shrine
    y2=9.5;h2=5.4;M.append(block((-7.0,y2-.1,-2.7),(7.0,y2+.55,.3),c*1.02,'marble',3));y2+=.5;M.append(block((-7.2,y2,-2.8),(7.2,17.6,-1.9),c*.92,'marble',2))
    for s_ in(1,-1):
        M.append(block((min(s_*3.6,s_*6.8),y2,-2.6),(max(s_*3.6,s_*6.8),y2+h2,-.9),c*.97,'marble',2))
        for x in(s_*3.95,s_*6.4):M+=[col_(x,y2,h2,-.35,.36)]+leaves(x,y2,h2,-.35,.36)
        x0,x1=sorted((s_*3.4,s_*6.95));M+=ent(x0,x1,y2+h2,.2,.75);M.append(bar((s_*7.1,y2+h2+1.0,-.35),(s_*3.4,y2+h2+2.35,-.35),1.1,.24,c*1.1,'marble'));M.append(tri([(s_*6.9,y2+h2+.9,-.05),(s_*3.4,y2+h2+.9,-.05),(s_*3.4,y2+h2+2.2,-.05)][::s_],c,'marble'))
        M.append(block((min(s_*3.4,s_*3.5),y2+h2+.9,-1),(max(s_*3.4,s_*3.5),y2+h2+2.3,-.05),c,'marble',3))
    n2=(26,16,9)[lod];M+=[lathe([(1.45,0),(1.45,h2)],n2,c*.95,'marble',(0,y2,-1.0),cap=False),lathe([(2.05,0),(2.05,.42),(2.12,.44),(2.12,.70),(2.35,.74),(2.35,.95),(2.0,1.0),(1.45,1.45),(.75,2.15),(.42,2.5),(.36,2.7)],n2,c*1.08,'marble',(0,y2+h2,-1.0)),lathe([(.22,0),(.50,.12),(.30,.3),(.22,.42),(.62,.95),(.66,1.2),(.42,1.55),(.24,1.62),(.30,1.75),(.10,1.98),(.0,2.0)],(18,12,7)[lod],c*1.12,'marble',(0,y2+h2+2.65,-1.0))]
    for a in(-1.05,-.35,.35,1.05):M+=[col_(1.85*math.sin(a),y2,h2,-1.0+1.85*math.cos(a),.27)]
    if lod<2:
        M.append(block((-.42,y2+.4,.38),(.42,y2+3.0,.52),(.03,.02,.015),'plain',2))
        for x in(-5.2,5.2):M+=[statue('lean',1.9,c*1.10,(3000,900)[lod],int(x>0)).at(x,1.1,-.55) if 0 else lathe([(.45,0),(.45,.5),(.30,.6),(.20,.8),(.42,1.3),(.45,1.6),(.26,1.95),(.32,2.05)],14,c*1.12,'marble',(x,.5,-.6))]
        M+=[tg(blob((x,.15,zz),(a,a*.6,a*.8),lin('#8f5c47'),9,6),'crag') for x,zz,a in((-10,2.8,1.0),(-12.4,3.6,.7),(10.6,3.2,.9),(13.2,3.0,1.2),(9.1,4.3,.5),(-8.6,4.4,.4))]
    m=J([x for x in M if x]);m=bake(m,2.6,(18,11,7)[lod]);return m,Mesh()
def vedara_temple(lod):
    """curved tower temple: moulded base, porch hall with stepped roof, ribbed tower and ring crown"""
    M=[];c=lin('#9a7352');cr=lin('#ab8a66');n=0
    def plan(r,off=0.): # stepped square with projecting centres
        a=r;p=[(1,.42),(.93,.42),(.93,.68),(.82,.68),(.82,.82),(.68,.82),(.68,.93),(.42,.93),(.42,1.)];o=[]
        for k in range(4):
            t=k*math.pi/2;cs,sn=math.cos(t),math.sin(t);o+=[(a*(x*cs-y*sn),a*(x*sn+y*cs)) for x,y in p]
        return np.array(o)
    P0=plan(1.)
    if lod==2:P0=P0[::2]
    def loft(prof,c0,col,tag,z0=0.,x0=0.,cap=True):
        N=len(P0);O=[]
        for (r0,y0),(r1,y1) in zip(prof,prof[1:]):
            Q=[];U=[]
            for i in range(N):
                a,b=P0[(i+1)%N],P0[i];Q.append(((x0+a[0]*r0,y0,z0+a[1]*r0),(x0+b[0]*r0,y0,z0+b[1]*r0),(x0+b[0]*r1,y1,z0+b[1]*r1),(x0+a[0]*r1,y1,z0+a[1]*r1)));L=math.hypot(*(a-b))*max(r0,.3);U.append([(i,y0+r0),(i+L,y0+r0),(i+L,y1+r1),(i,y1+r1)])
            O.append(flatq(Q,col,tag,U))
        if cap:
            r,y=prof[-1];O.append(tg(lathe([(r,0),(.01,.01)],8,col,tag,(x0,y,z0),cap=False),tag))
        return O
    # platform
    M+=[block((-8.2,0,-9.2),(8.2,1.5,12.2),c*.92,'ashlar',2,batter=.15),block((-8.45,1.5,-9.45),(8.45,1.8,12.45),cr,'marble',3)]+[block((-1.9,0,12.2+.0),(1.9,1.8-.26*(i+1),12.8+.42*i),cr*1.02,'marble',3) for i in range(6)]
    zt=-3.2;R=5.0;Y=1.8
    prof=[(R*1.08,Y),(R*1.08,Y+.35),(R*1.0,Y+.40),(R*1.0,Y+.65),(R*1.06,Y+.72),(R*1.06,Y+.95),(R*.94,Y+1.0),(R*.94,Y+4.1),(R*1.02,Y+4.25),(R*1.02,Y+4.5),(R*.94,Y+4.6),(R*.94,Y+4.85),(R*1.06,Y+5.0),(R*1.06,Y+5.3)];M+=loft(prof,0,c,'ashlar' if lod>1 else 'marble',zt)
    # ribbed tower
    H=12.5;y0=Y+5.3;ks=(26,14,5)[lod];tp=[]
    for i in range(ks):
        t0,t1=i/ks,(i+1)/ks;f=lambda t:R*(.96-.60*t**1.9-.06*t);tp+=[(f(t0),y0+H*t0),(f(t0)*.995,y0+H*(t0+(t1-t0)*.62)),(f(t0)*.94,y0+H*(t0+(t1-t0)*.68)),(f(t1)*.94,y0+H*(t1-.002))]
    M+=loft(tp,0,cr,'marble',zt);yt=y0+H;rt=R*.30
    M.append(lathe([(rt*.8,0),(rt*.8,.4)],16,c,'marble',(0,yt,zt)));k=(28,16,10)[lod]
    ring_=lathe([(rt*.9,0),(rt*1.32,.22),(rt*1.45,.55),(rt*1.32,.88),(rt*.8,1.08),(.01,1.25)],k*(2 if lod==0 else 1),cr*1.08,'marble',(0,yt+.4,zt),flute=(24,14,0)[lod],fd=.10);M+=[ring_,lathe([(.25,0),(.52,.25),(.55,.5),(.25,.8),(.18,.9),(.30,1.05),(.06,1.6),(0,1.9)],(14,9,6)[lod],lin('#b8954a'),'plain',(0,yt+1.6,zt))]
    # mini towers on the faces
    if lod<2:
        for a in range(4):
            for s,h,r in((0,5.4,1.35),):
                X,Z=math.sin(a*math.pi/2)*R*.82,math.cos(a*math.pi/2)*R*.82;pp=[]
                kk=(9,5)[lod]
                for i in range(kk):t0,t1=i/kk,(i+1)/kk;f=lambda t:r*(1-.62*t**1.8-.05*t);pp+=[(f(t0),y0-.1+h*t0),(f(t0),y0-.1+h*(t0+(t1-t0)*.62)),(f(t0)*.90,y0-.1+h*(t0+(t1-t0)*.7)),(f(t1)*.90,y0-.1+h*t1)]
                M+=loft(pp,0,cr*.97,'marble',zt+Z,X);M.append(lathe([(r*.38,0),(r*.52,.18),(r*.38,.38),(.05,.5),(.03,.8)],12,cr*1.1,'marble',(X,y0-.1+h,zt+Z)))
        for a in range(4): # niches with figures
            t=a*math.pi/2;X,Z=math.sin(t)*R*.945,math.cos(t)*R*.945
            if a!=0:
                b=J([block((-.62,Y+1.35,-.1),(.62,Y+3.6,.06),(.05,.032,.022),'plain',3),block((-.85,Y+1.1,-.1),(-.62,Y+3.7,.24),cr*1.1,'marble',3),block((.62,Y+1.1,-.1),(.85,Y+3.7,.24),cr*1.1,'marble',3),block((-1.,Y+3.6,-.1),(1.,Y+3.85,.34),cr*1.1,'marble',3),block((-1.,Y+1.0,-.1),(1.,Y+1.25,.34),cr*1.1,'marble',3),tg(statue('stand' if 0 else 'lean',1.9,cr*1.2,(1800,500)[lod],a),'marble').at(0,Y+1.25,.05) if 0 else lathe([(.30,Y+1.25),(.34,Y+1.7),(.24,Y+2.2),(.34,Y+2.55),(.12,Y+2.7),(.18,Y+2.95),(.12,Y+3.15),(0,Y+3.3)],10,cr*1.2,'marble')]);M.append(b.xf(trs((X*1.0,0,zt+Z*1.0),t)))
    # hall: open pillared porch with stepped pyramid roof
    zh=6.2;w=4.6
    M+=[block((-w-.3,Y,zh-w-.6),(w+.3,Y+.7,zh+w),c,'marble',2)]+[block((-1.4,Y,zh+w),(1.4,Y+.7-.23*(i+1),zh+w+.35+.35*i),cr,'marble',3) for i in range(2)]
    pil=J([block((-.36,0,-.36),(.36,.5,.36),cr,'marble',4),lathe([(.30,.5),(.30,1.2),(.36,1.25),(.27,1.35),(.27,2.4),(.36,2.5),(.42,2.7),(.30,2.8)],(14,9,6)[lod],cr*1.06,'marble'),block((-.50,2.8,-.50),(.50,3.1,.50),cr,'marble',4)])
    for x in np.linspace(-w+.4,w-.4,4):
        for z in np.linspace(zh-w+.4,zh+w-.5,4):
            if abs(x)>w-1 or abs(z-zh)>w-1.1:M.append(pil.at(x,Y+.7,z))
    if lod<2:M+=[block((min(a,b),Y+.7,zh+w-.75),(max(a,b),Y+1.55,zh+w-.45),c*1.03,'marble',2) for a,b in((-w+.6,-1.6),(w-.6,1.6))]+[block((s*(w-.25)-.15,Y+.7,zh-w+.5),(s*(w-.25)+.15,Y+1.55,zh+w-.6),c*1.03,'marble',2) for s in(1,-1)]
    y=Y+3.8;M.append(block((-w-.55,y,zh-w-.6),(w+.55,y+.35,zh+w+.35),cr,'marble',3));y+=.35;kr=(9,7,4)[lod]
    for i in range(kr):
        t=i/kr;r=(w+.35)*(1-.86*t);h=3.9/kr;M+=[block((-r,y,zh-r),(r,y+h*.62,zh+r),cr*(1.02 if i%2 else .95),'marble',3),block((-r+.16,y+h*.62,zh-r+.16),(r-.16,y+h,zh+r-.16),c*.85,'marble',3)];y+=h
    M.append(lathe([(.62,0),(.92,.22),(.62,.5),(.2,.62),(.32,.85),(.04,1.4)],(16,10,6)[lod],cr*1.08,'marble',(0,y,zh)))
    M.append(block((-2.6,Y,zt+R*.8),(2.6,Y+4.4,zh-w),c,'marble',2))
    m=J([x for x in M if x]);return grime(bake(m,2.6,(16,10,7)[lod]),1.6,.28),Mesh()
def quillan_hall(lod):
    """fitted-stone hall on a terrace: many-sided blocks, leaning doorways and niches, steep grass thatch"""
    q=R_(12);M=[];c=lin('#8d8a80');th=lin('#8b7a52')
    def fitted(a,b,y0,y1,lean_,holes,seed,rows=5):
        """wall face of interlocking pillowed stones with trapezoid openings"""
        r=R_(seed);A=V(a[0],0,a[1]);B=V(b[0],0,b[1]);D_=unit(B-A);N_=np.cross(D_,V(0,1,0));L=np.linalg.norm(B-A);O=[];P=lambda s,y,o=0:A+D_*s+V(0,y,0)+N_*(o-lean_*(y-y0))
        def half(cc,w,lo,hi,y):return w*(1-.16*(y-lo)/(hi-lo))
        O.append(pane(P(0,y0,-.62),P(L,y0,-.62),P(L,y1,-.62),P(0,y1,-.62),c*.10,'plain',2))
        ys=np.linspace(y0,y1,rows+1)+np.r_[0,r.normal(0,.05,rows-1),0]
        for i in range(rows):
            hy=ys[i+1]-ys[i];k=max(2,int(round(L/(hy*(1.55 if lod<2 else 2.6)))));xs=np.linspace(0,L,k+1);xs[1:-1]+=r.uniform(-.22,.22,k-1)*L/k;sl=r.normal(0,.10,k+1);sl[[0,-1]]=0
            for j in range(k):
                x0,x1=xs[j],xs[j+1];mid=(ys[i]+ys[i+1])/2;segs=[(x0,x1)]
                for cc,w,lo,hi in holes:
                    if lo-.05<mid<hi+.05:
                        W=half(cc,w,lo,hi,mid)+.02;ns_=[]
                        for u,v in segs:
                            if v<=cc-W or u>=cc+W:ns_.append((u,v))
                            else:
                                if u<cc-W:ns_.append((u,cc-W))
                                if v>cc+W:ns_.append((cc+W,v))
                        segs=ns_
                for u,v in segs:
                    if v-u<.12:continue
                    g=.022;y_0,y_1=ys[i]+g,ys[i+1]-g;s0=sl[j] if u==x0 else 0;s1=sl[j+1] if v==x1 else 0;co=[(u+g-s0*hy/2,y_0),(v-g-s1*hy/2,y_0),(v-g+s1*hy/2,y_1),(u+g+s0*hy/2,y_1)];col=c*r.uniform(.86,1.12)*np.array([1,r.uniform(.98,1.01),r.uniform(.95,1.02)])
                    if lod==2:O.append(flatq([tuple(tuple(P(x,y,.03)) for x,y in co)],col,'crag',[[(x,y) for x,y in co]]));continue
                    ins=.07;cx,cy=np.mean(co,0);ic=[(x+(ins if x<cx else -ins),y+(ins if y<cy else -ins)) for x,y in co];Q=[tuple(tuple(P(x,y,.07)) for x,y in ic)];U=[[(x+seed,y) for x,y in ic]]
                    for e in range(4):f=(e+1)%4;Q.append((tuple(P(*co[e],-.03)),tuple(P(*co[f],-.03)),tuple(P(*ic[f],.07)),tuple(P(*ic[e],.07))));U.append([(co[e][0]+seed,co[e][1]),(co[f][0]+seed,co[f][1]),(ic[f][0]+seed,ic[f][1]),(ic[e][0]+seed,ic[e][1])])
                    O.append(flatq(Q,col,'crag',U))
        for cc,w,lo,hi in holes:
            d=.55 if lo<=y0+.05 else .28;Wt=w*.84;p=[P(cc-w,lo,.03),P(cc+w,lo,.03),P(cc+Wt,hi,.03),P(cc-Wt,hi,.03)];i_=[x-N_*d for x in p];dk=c*.62
            O.append(flatq([tuple(map(tuple,(i_[0],i_[1],i_[2],i_[3])))],(.02,.018,.016) if d>.5 else c*.5,'plain'))
            for e in range(4):f=(e+1)%4;O.append(flatq([tuple(map(tuple,(i_[e],i_[f],p[f],p[e])))][::1],dk,'crag'));O.append(flatq([tuple(map(tuple,(p[e],p[f],i_[f],i_[e])))],dk,'crag'))
            if lo<=y0+.05:O.append(bar(P(cc-Wt-.45,hi+.18,.05),P(cc+Wt+.45,hi+.18,.05),.30,.36,c*1.1,'crag'))
        return O
    # terraces
    for t,(w,z0,z1,y0,y1) in enumerate(((13.5,-8.5,12.5,0,1.7),(11.8,-7.8,8.2,1.7,3.4))):
        R4=ring4(-w,w,z0,z1)
        for i,(a,b) in enumerate(R4):M+=fitted(a,b,y0,y1,.10,[],40+t*4+i,(3,3,2)[lod])
        M.append(block((-w+.18,y1-.12,z0+.18),(w-.18,y1+.01,z1-.18),lin('#6b6a4c') if t==0 else lin('#8b7d66'),'grass' if t==0 else 'earth',2))
    ks=(9,9,5)[lod]
    for t,(z,y0,y1) in enumerate(((12.5,0,1.7),(8.2,1.7,3.4))):M+=[block((-1.7,y0,z-.2),(1.7,y0+(y1-y0)*(1-i/ks),z+.05+.30*(i+.5)),c*1.06,'crag',2,seed=i) for i in range(ks)]
    y=3.4;w,d=8.2,4.6;h=3.9;ho=[(16.4*.5,.78,y,y+2.55)]+[(8.2+s*3.2,.62,y,y+2.3) for s in(1,-1)]+[(8.2+x,.30,y+1.15,y+2.05) for x in(-6.4,-4.9,-1.7,1.7,4.9,6.4)]
    for i,(a,b) in enumerate(ring4(-w,w,-d,d)):
        L=math.dist(a,b);M+=fitted(a,b,y,y+h,.085,ho if i==0 else [(L*(j+.5)/5,.30,y+1.15,y+2.05) for j in range(5)],60+i,(6,6,3)[lod])
    b=h*.085;yh=y+h;w2,d2=w-b,d-b;ap=yh+6.4
    for s in(1,-1):M.append(tri([(s*w2,yh,s*d2),(s*w2,yh,-s*d2),(s*w2,ap-.55,0)],c*.95,'crag'));M+=thatchroof((-s*(w2+.75),yh-.55,s*(d2+.75)),(s*(w2+.75),yh-.55,s*(d2+.75)),(s*(w2+.75),ap,0),(-s*(w2+.75),ap,0),.42,th,lod,6)
    M.append(tg(tube([(-w2-.8,ap+.12,0),(0,ap+.08,0),(w2+.8,ap+.12,0)],.30,th*.85,(9,7,4)[lod]),'thatch'))
    if lod<2:
        for x in np.linspace(-w2-.3,w2+.3,9):M.append(tg(tube([(x,ap-.7,.75),(x,ap+.46,0),(x,ap-.7,-.75)],.045,OLDOAK,5),'wood'))
        for s in(1,-1):
            M+=[log((s*(w2+.5),yh-.35,t*(d2+.55)),(s*(w2+.5),ap+.75,-t*.35),.09,OLDOAK,q,6,3,1,CUT) for t in(1,-1)]
            for x in np.linspace(-w2+1,w2-1,7):M.append(log((x,yh-.02,s*(d2-.15)),(x,yh-.72,s*(d2+.50)),.07,OLDOAK,q,6,2,1,CUT))
        M+=[jar((x,1.7,10.6),.8,TERRA*.95,lod) for x in(-5.5,-4.6,6.2)]
    m=J([x for x in M if x]);m=grime(bake(m,2.,(14,9,7)[lod]),1.2,.25);i=m.k==hwkit.TAGS.index('thatch');m.c[i]=np.maximum(m.c[i],th*.50);return m,Mesh()
def mekhari_hall(lod):
    """stilt meeting hall: great swept saddle roof with leaning gables, bamboo and woven walls, long ladder porch"""
    q=R_(8);M=[];bam=lin('#9a8355');th=lin('#77684a');L=9.0;w=3.3;yf=2.9;red=lin('#83503a')
    for x in np.linspace(-6.6,6.6,(7,7,4)[lod]):
        for z in np.linspace(-w+.2,w-.2,(4,4,2)[lod]):M.append(log((x,-.1,z),(x,yf,z),.20,OLDOAK*q.uniform(.9,1.15),q,(9,7,5)[lod],2,.95,CUT));M.append(block((x-.35,-.05,z-.35),(x+.35,.18,z+.35),STN*.45,'crag',2)) if lod<2 else 0
    for z in np.linspace(-w+.2,w-.2,4)[::(1,1,3)[lod]]:M.append(log((-7.6,yf-.05,z),(7.6,yf-.05,z),.17,OLDOAK,q,7,3,.97,CUT))
    if lod<2:
        for z in(-w+.2,w-.2):
            for x0,x1 in zip(np.linspace(-6.6,6.6,7)[:-1],np.linspace(-6.6,6.6,7)[1:]):M.append(log((x0,.4,z),(x1,yf-.4,z),.07,OAK,q,6,2,1,CUT))
    M.append(block((-8.0,yf,-w-.5),(8.0,yf+.16,w+.5),bam*.95,'plank',2,bottom=True));hh=2.3
    for i,(a,b) in enumerate(ring4(-6.6,6.6,-w,w)):
        LL=math.dist(a,b);ho=[(LL*(j+.5)/5,.62,yf+.95,yf+1.8) for j in range(5) if not(i==0 and j==2)]+([(LL/2,.8,yf+.16,yf+2.15)] if i==0 else []) if i%2==0 else [(LL/2,.85,yf+.16,yf+2.15)];M.append(wall(a,b,yf+.16,yf+.16+hh,bam*1.05,'cloth',ho,.14,seed=i,step=1));A=V(a[0],0,a[1]);D_=unit(V(b[0],0,b[1])-A);N_=np.cross(D_,V(0,1,0));k=(16,10,4)[lod] if i%2==0 else (9,6,3)[lod]
        for j in range(k+1):
            s=LL*j/k
            if any(abs(s-cc)<ww-.03 for cc,ww,_,_ in ho):continue
            M.append(log(A+D_*s+N_*.07+V(0,yf,0),A+D_*s+N_*.07+V(0,yf+hh+.2,0),.075,bam*q.uniform(.85,1.15),q,(7,5,4)[lod],2,1,CUT))
        for y_ in(.35,.90,1.85,2.4)[::(1,1,3)[lod]]:M.append(bar(A+N_*.10+V(0,yf+y_,0),A+D_*LL+N_*.10+V(0,yf+y_,0),.08,.07,red,'wood'))
    # saddle roof: ridge sweeps up and out past the eaves
    n=(26,13,6)[lod];S=(9,5,2)[lod];ye=yf+2.15;U_=np.linspace(-1,1,n+1);rid=lambda u:np.array([u*(L+2.6*abs(u)**2.2),yf+6.6+3.4*abs(u)**2.3,0]);eav=lambda u,s:np.array([u*(L-1.0),ye-.45+1.25*abs(u)**2.6,s*(w+1.55-.35*abs(u)**2)])
    for s in(1,-1):
        for lay in range((4,3,1)[lod]):
            Ly=(4,3,1)[lod];t0,t1=lay/Ly,min(1,(lay+1)/Ly+.03);G_=np.array([[(lambda t:eav(u,s)*(1-t)+rid(u)*t+V(0,-1.25*math.sin(math.pi*t)*.55,0)+V(0,.14*(1-(t-t0)/(t1-t0)),s*.10*(1-(t-t0)/(t1-t0))))(t0+(t1-t0)*e) for e in np.linspace(0,1,max(2,S//Ly+2))] for u in U_]);col=th*(.92+.11*(lay%2));m=sheet(G_,col,(0,.6,s));LL=np.linalg.norm(np.diff(G_,axis=1),axis=-1);v=np.concatenate([np.zeros((n+1,1)),np.cumsum(LL,1)],1);m.uv=np.stack([G_[...,0],v],-1).reshape(-1,2)+5;m.c*=(1+.16*noise(m.v,.9,lay))[:,None];M.append(tg(m,'thatch'))
            e0=G_[:,0];M.append(tg(sheet(np.stack([e0+V(0,-.24,-s*.05),e0],1),col*.6,(0,-.2,s)),'thatch'))
        G_=np.array([[eav(u,s)*(1-t)+rid(u)*t+V(0,-1.25*math.sin(math.pi*t)*.55-.10,0) for t in np.linspace(0,1,5)] for u in U_[::(2,2,1)[lod]]]);m=sheet(G_,th*.45,(0,-1,-s*.3));M.append(tg(m,'thatch'))
    R=[rid(u)+V(0,.12,0) for u in U_];M.append(tg(tube(np.array(R),.26,th*.8,(9,7,4)[lod]),'thatch'))
    for s in(1,-1):
        E0=[eav(s,1)*(1-t)+rid(s)*t+V(0,-1.25*math.sin(math.pi*t)*.55+.10,0) for t in np.linspace(0,1,(9,6,3)[lod])]
        for sg in(1,-1):
            P=[p*[1,1,sg]+V(s*.06,0,0) for p in E0];M+=[bar(a,b,.14,.34,red,'wood',(0,1,0)) for a,b in zip(P,P[1:])]
        # painted gable, set back under the overhang
        g=[(s*7.2,ye+.3,w+.35),(s*7.2,ye+.3,-w-.35),(s*9.6,yf+7.4,0)];M.append(tri(g if s>0 else [g[1],g[0],g[2]],bam*.9,'cloth'))
        if lod<2:
            for k in range(1,6):t=k/6.5;zz=(w+.35)*(1-t);xx=s*(7.2+2.4*t+.06);yy=ye+.3+(yf+7.1-ye)*t;M.append(bar((xx,yy,-zz),(xx,yy,zz),.12,.10,red if k%2 else lin('#c3a768'),'wood'))
            for z_ in(-1.6,0,1.6):M.append(bar((s*7.28,ye+.4,z_),(s*(7.2+2.4*(1-abs(z_)/3.7)+.08),ye+.3+(yf+7.1-ye)*(1-abs(z_)/3.7),z_*.98),.10,.08,red,'wood',(s,0,0)))
        # king post holding the ridge tip
        M.append(log((s*8.3,-.1,0),(s*10.6,yf+8.7,0),.20,OLDOAK,q,(9,7,5)[lod],4,.8,CUT))
        if lod<2:
            for k in range(9):M.append(tg(tube([(s*(8.42+.155*k),.9+.62*k,.16),(s*(8.62+.155*k),1.15+.62*k,.30),(s*(8.92+.155*k),1.42+.62*k,.30)],[.07,.06,.015],lin('#b8ab90'),5),'plain'))
    # porch and ladder
    M+=[block((-2.4,yf-.5,w+.5),(2.4,yf-.34,w+3.0),bam,'plank',2,bottom=True)]+[log((x,-.1,w+2.8),(x,yf+.55,w+2.8),.13,OLDOAK,q,7,2,1,CUT) for x in(-2.2,-.9,.9,2.2)];M+=[bar((s*.75,-.05,w+5.4),(s*.75,yf-.4,w+2.95),.14,.24,OAK,'wood') for s in(1,-1)]
    for k in range((8,8,4)[lod]):t=(k+.5)/(8,8,4)[lod];M.append(bar((-.8,(yf-.4)*t,w+5.4-2.45*t),(.8,(yf-.4)*t,w+5.4-2.45*t),.26,.07,OAK*1.05,'plank'))
    if lod<2:M+=[bar((a,yf+.35,w+2.8),(b,yf+.35,w+2.8),.09,.09,OAK) for a,b in((-2.2,-.9),(.9,2.2))]+[jar((x,yf-.34,w+1.1),.55,TERRA,lod) for x in(-1.9,1.8)]+[stone.basket((3.6,0,w+1.4),.36,.42,q,lod),stone.basket((4.5,0,w+1.7),.30,.35,q,lod)]
    m=J([x for x in M if x]);return bake(m,2.4,(16,10,7)[lod]),Mesh()
def brythen_great_round(lod):
    """chief's roundhouse: wattle wall, ring of posts, tall layered cone of thatch, porch and shields"""
    q=R_(21);M=[];R=6.6;h=1.9;th=lin('#8c7a50');n=(48,28,14)[lod];M.append(roundwall(R,R,0,h,lin('#a08c6c'),'daub',[(0,1.05,0,1.85)],n,.3,seed=3));k=(34,20,10)[lod]
    for i in range(k):
        a=TAU*(i+.5)/k
        if abs(math.remainder(a,TAU))>.20:M.append(log((R*1.012*math.sin(a),-.1,R*1.012*math.cos(a)),(R*1.012*math.sin(a),h+.15,R*1.012*math.cos(a)),.10,OLDOAK*q.uniform(.9,1.2),q,(7,5,4)[lod],2,.95,CUT))
    if lod<2:
        for y in np.arange(.12,.75,.09):
            a=np.linspace(.22,TAU-.22,90);M.append(tg(tube(np.stack([(R+.07+.05*np.sin(a*17+y*35))*np.sin(a),y+0*a,(R+.07+.05*np.sin(a*17+y*35))*np.cos(a)],-1),.036,OAK*q.uniform(.75,1.05),4,False),'wood'))
    Ly=(9,6,3)[lod];ap=8.9;r0=R+1.35;ye=1.05
    for i in range(Ly):
        t0,t1=i/Ly,min(1,(i+1)/Ly+.02);f=lambda t:(max(r0*(1-t),.10),ye+(ap-ye)*t-.35*math.sin(math.pi*t));a,b=f(t0),f(t1);nn=(72,40,16)[lod];A=np.linspace(0,TAU,nn+1);j_=1+.012*np.sin(A*23+i)+.010*np.sin(A*41+2*i);j_[-1]=j_[0];P=[(a[0]-.05,a[1]-.20),(a[0]+.02,a[1]+.0),(a[0],a[1]+.12),((a[0]+b[0])/2,(a[1]+b[1])/2+.10),(b[0],b[1]+.05)];G_=np.array([[(r*jj*math.sin(x),y,r*jj*math.cos(x)) for r,y in P] for x,jj in zip(A,j_)]);m=sheet(G_,th*(.90+.12*(i%2)),G_*[1,0,1]+V(0,3,0));m.uv=np.stack([np.repeat(A*max(a[0],1.5),len(P)),np.tile([p[1]*1.2 for p in P],nn+1)],-1)+4;m.c*=(1+.18*noise(m.v,.8,i))[:,None];M.append(tg(m,'thatch'))
    u=lathe([(r0-.1,ye-.15),(2.,6.2)],(36,20,10)[lod],th*.35,'thatch',cap=False);u.t=u.t[:,::-1];u.n=-u.n;M.append(u)
    M+=[lathe([(.70,ap-.85),(.55,ap-.2),(.34,ap+.12),(.05,ap+.3)],(14,9,6)[lod],th*.75,'thatch',cap=False)]+([tg(tube([(.45*math.cos(a),ap-.5,.45*math.sin(a)),(-.25*math.cos(a),ap+.95,-.25*math.sin(a))],[.05,.03],OLDOAK,5),'wood') for a in(0,1.1,2.2)] if lod<2 else [])
    # porch
    z0,z1=R-.4,R+3.0
    M+=[log((s*1.45,-.1,z),(s*1.45,2.45,z),.18,OLDOAK*1.1,q,(9,7,5)[lod],3,.95,CUT) for s in(1,-1) for z in(z1-.25,R+.9)]+[log((-1.75,2.45,z1-.25),(1.75,2.45,z1-.25),.15,OLDOAK,q,8,3,1,CUT)]
    for s in(1,-1):M+=thatchroof((s*2.15,2.05,z1+.35 if s>0 else z0-1.3),(s*2.15,2.05,z0-1.3 if s>0 else z1+.35),(0,4.0,z0-1.3 if s>0 else z1+.35),(0,4.0,z1+.35 if s>0 else z0-1.3),.30,th*1.02,lod,3);M.append(bar((s*2.1,1.92,z1+.38),(-s*.18,4.12,z1+.38),.16,.12,OLDOAK*1.15,'wood',(0,0,1)))
    M+=[tg(tube([(0,4.12,z1+.4),(0,4.12,z0-1.2)],.17,th*.8,(8,6,4)[lod]),'thatch'),oakdoor((0,0,R-.02),1.7,1.8,0,lin('#6d5138'),lod,2)]
    if lod<2:
        for s in(1,-1):
            for z in(z1-.25,):
                P=[(s*1.45,1.5,z+.19)];d=lathe([(0,.10),(.12,.10),(.15,.05),(.42,.0),(.44,-.03)],16,lin('#7a4232') if s>0 else lin('#a08a52'),'plank',cap=False).xf(trs((0,0,0),0,math.pi/2)).at(*P[0]);M.append(d)
        M+=[tg(blob((x,.10,z),(q.uniform(.2,.4),.14,q.uniform(.2,.35)),STN*.42,7,5),'crag') for x,z in((-1.9,z1+.6),(-1.2,z1+.9),(.1,z1+1.0),(1.3,z1+.8),(2.0,z1+.4))]
        for i in range(12):a=2.0+i*.13;M.append(log(((R+.55)*math.sin(a),.12+.2*(i%2),(R+.55)*math.cos(a)),((R+.55)*math.sin(a+.12),.12+.2*(i%2),(R+.55)*math.cos(a+.12)),.10,OAK,q,6,2,1,CUT))
        M.append(stone.basket((3.0,0,z1-.8),.34,.40,q,lod))
    m=J(M);return grime(bake(m,2.,(20,12,8)[lod]),.8,.3),Mesh()
def rusvolt_church(lod):
    """log church: notched log walls, stacked barrel gables, shingled onion domes, covered stair"""
    q=R_(14);M=[];lg=lin('#7d6a53');sh=lin('#8a8478');r=.17
    def logbox(x0,x1,z0,z1,y0,y1,doors=()):
        O=[];n=int((y1-y0)/(2*r*.93));
        if lod==2:return [block((x0,y0,z0),(x1,y1,z1),lg,'plank',2)]
        for i in range(n):
            y=y0+r+i*2*r*.93;ex=.38
            for ax in(0,1):
                yy=y+(r*.93 if ax else 0)
                if yy>y1:continue
                for s in(0,1):
                    if ax==0:p,q_=(x0-ex,yy,(z0,z1)[s]),(x1+ex,yy,(z0,z1)[s])
                    else:p,q_=((x0,x1)[s],yy,z0-ex),((x0,x1)[s],yy,z1+ex)
                    seg=[(0.,1.)]
                    for side,cc,ww,lo,hi in doors:
                        if side==(ax,s) and lo<yy<hi:
                            LL=math.dist(p,q_);u=(cc-(p[0] if ax==0 else p[2]))/LL;seg=[(0.,u-ww/LL),(u+ww/LL,1.)]
                    for a,b in seg:P,Q_=V(*p),V(*q_);O.append(log(P+(Q_-P)*a,P+(Q_-P)*b,r,lg*q.uniform(.82,1.18),q,(8,5)[lod],2,1.,CUT))
        O.append(block((x0+.05,y0,z0+.05),(x1-.05,y1,z1-.05),lg*.35,'plank',4));return O
    def onion(c,R,lod_=lod,drum=1.3):
        n=(24,14,8)[lod];x,y,z=c;p=[(R*.62,0),(R*.62,drum),(R*.78,drum+.06),(R*.70,drum+.14)];b=drum+.12;o=[(R*.62,b),(R*.90,b+R*.28),(R*1.0,b+R*.62),(R*.95,b+R*.95),(R*.72,b+R*1.32),(R*.42,b+R*1.68),(R*.18,b+R*2.05),(.05,b+R*2.5)];return [lathe(p,n,lg*1.1,'plank',(x,y,z)),lathe(o,n,sh,'shingle',(x,y,z),cap=False),tg(blob((x,y+b+R*2.55,z),.10*R+.04,lin('#a88f56'),8,6),'plain'),bar((x,y+b+R*2.5,z),(x,y+b+R*2.5+.9*R**.5+.3,z),.07,.07,OLDOAK*1.2,'wood',(0,0,1)),bar((x-.26*R**.5,y+b+R*2.5+.75*R**.5,z),(x+.26*R**.5,y+b+R*2.5+.75*R**.5,z),.07,.07,OLDOAK*1.2,'wood')]
    def keel(x,z,y,w,dp,ax,col=sh):
        """bulging pointed barrel gable (bochka)"""
        k=(12,8,4)[lod];p=[]
        for t in np.linspace(0,1,k+1):p.append((w*(1+.16*math.sin(t*math.pi*.95))*(1-t**2.1)**.75 if t<1 else 0,1.75*w*t))
        O=[]
        for s in(1,-1):
            G_=np.array([[(s*a,b,e) for a,b in p] for e in(-dp,dp)]);m=sheet(G_,col,(s,.6,0));L_=np.r_[0,np.cumsum(np.hypot(*np.diff(np.array(p),axis=0).T))];m.uv=np.stack([np.repeat([-dp,dp],k+1),np.tile(L_,2)],-1)+6;O.append(tg(m,'shingle'))
        for e,sg in((dp,1),(-dp,-1)):
            Pp=[(a,b) for a,b in p]+[(-a,b) for a,b in p[::-1][1:]];V_=[(0,0,e*.93)]+[(a*.96,b*.97,e*.93) for a,b in Pp];T_=[(0,i,i+1) if sg>0 else (0,i+1,i) for i in range(1,len(Pp))];m=Mesh(V_,T_,lg*1.05,np.tile([0,0,sg],(len(V_),1)));m.uv=np.array(V_)[:,:2]+3;O.append(tg(m,'plank'))
            if lod<2:
                E_=[V(a,b,e) for a,b in Pp];O+=[bar(a_,b_,.12,.16,OLDOAK*1.25,'wood',(0,0,1)) for a_,b_ in zip(E_,E_[1:]) if np.linalg.norm(a_-b_)>.02]
        return J(O).xf(trs((x,y,z),0 if ax=='z' else math.pi/2))
    M.append(block((-6.4,0,-7.6),(6.4,.9,6.2),STN*.72,'rubble',2,batter=.05));b=4.3;y0=.9
    M+=logbox(-b,b,-b,b,y0,8.6,[((0,1),0,.95,0,3.2)])+logbox(-2.8,2.8,-7.4,-b-.1,y0,5.2)+logbox(-3.2,3.2,b+.1,7.9,y0,4.4,[((0,1),0,.8,0,3.1)])
    M+=[keel(0,-5.9,5.2,2.95,1.9,'z'),keel(0,6.2,4.4,3.35,2.1,'z')]
    # flared cornice and tiers of keel gables under the domes
    M.append(block((-b-.55,8.5,-b-.55),(b+.55,8.8,b+.55),lg*1.15,'plank',2))
    for ax in('z','x'):M.append(keel(0,0,8.7,2.55,b+.25,ax))
    for sx in(1,-1):
        for sz in(1,-1):M.append(block((sx*3.0-1.35,8.7,sz*3.0-1.35),(sx*3.0+1.35,10.2,sz*3.0+1.35),lg*1.05,'plank',2));M+=onion((sx*3.0,10.2,sz*3.0),1.25,drum=1.5)
    M.append(block((-2.0,8.8,-2.0),(2.0,13.0,2.0),lg*1.05,'plank',2))
    for ax in('z','x'):M.append(keel(0,0,12.6,1.55,2.2,ax))
    M+=onion((0,13.6,0),2.05,drum=2.6)+onion((0,9.2,-6.1),.85,drum=.9)
    for i,(p,q_) in enumerate((((-b,0),0),((b,0),0))):
        x=p[0]
        for z in(-1.9,1.9):
            s=1 if x>0 else -1;M+=[block((min(x,x+s*.24),3.6,z-.42),(max(x,x+s*.24),5.1,z+.42),(.02,.018,.016),'plain',3)]
            if lod<2:M+=[bar((x+s*.26,3.45,z-.62),(x+s*.26,3.45,z+.62),.18,.16,OAK*1.15),bar((x+s*.26,5.2,z-.62),(x+s*.26,5.2,z+.62),.18,.20,OAK*1.15)]+[bar((x+s*.26,3.5,z+t*.52),(x+s*.26,5.2,z+t*.52),.18,.14,OAK*1.15,'wood',(s,0,0)) for t in(1,-1)]+[bar((x+s*.24,3.6,z),(x+s*.24,5.1,z),.05,.06,OAK,'wood',(s,0,0)),bar((x+s*.24,4.35,z-.42),(x+s*.24,4.35,z+.42),.05,.06,OAK)]
    M.append(oakdoor((0,y0,8.05),1.6,2.3,0,lin('#6d5138'),lod,2))
    M+=[block((-1.7,0,8.0),(1.7,.9*(1-i/4.),8.9+.38*i),OAK*.95,'plank',2) for i in range(4)]
    if lod<2:M+=[log((s*1.5,0,9.9),(s*1.5,3.1,9.9),.13,OLDOAK*1.1,q,8,2,1,CUT) for s in(1,-1)];
    for s in(1,-1):m,_=slope((s*2.0,3.0,10.3 if s>0 else 8.0),(s*2.0,3.0,8.0 if s>0 else 10.3),(0,4.35,8.0 if s>0 else 10.3),(0,4.35,10.3 if s>0 else 8.0),.12,sh,'shingle',nu=(6,4,2)[lod],nv=2,edge=sh*.7);M.append(m)
    m=J([x for x in M if x]);return grime(bake(m,2.4,(16,10,7)[lod]),1.2,.2),Mesh()
ages4.ALLB.update(nilemark_temple=nilemark_temple,sandrill_tomb=sandrill_tomb,vedara_temple=vedara_temple,quillan_hall=quillan_hall,mekhari_hall=mekhari_hall,brythen_great_round=brythen_great_round,rusvolt_church=rusvolt_church)
ALLB=ages4.ALLB
