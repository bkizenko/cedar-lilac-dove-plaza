"""Brythen gate, castle keep, tower mill, longship, cotton mill."""
from ages2 import *
import ages2
def roundwall(r0,r1,y0,y1,col,tag,holes=(),n=36,depth=.5,seed=1,step=.8):
    """tapering round tower with openings: (angle, half width in metres, bottom, top)"""
    A=np.linspace(0,TAU,n+1);R=lambda y:r0+(r1-r0)*(y-y0)/(y1-y0);cut=sorted({y0,y1}|{v for h in holes for v in h[2:4]});ys=[]
    for a,b in zip(cut,cut[1:]):k=max(1,int(math.ceil((b-a)/step)));ys+=list(np.linspace(a,b,k+1)[:-1])
    ys.append(y1);P=lambda a,y,o=0:V((R(y)+o)*math.sin(a),y,(R(y)+o)*math.cos(a));ins=[]
    for h in holes:
        i=int(round(h[0]%TAU/TAU*n-.5))%n;k=max(1,int(round(2*h[1]/(TAU*R(h[2])/n))));ins.append((i-(k-1)//2,k,h[2],h[3]))
    M=[];Q=[];U=[]
    def hole(i,y):return any((i-a)%n<k and lo-1e-4<=y<hi-1e-4 for a,k,lo,hi in ins)
    for i in range(n):
        for ya,yb_ in zip(ys,ys[1:]):
            if not hole(i,ya):Q.append((P(A[i],ya),P(A[i+1],ya),P(A[i+1],yb_),P(A[i],yb_)));U.append([(A[i]*r0,ya),(A[i+1]*r0,ya),(A[i+1]*r0,yb_),(A[i]*r0,yb_)])
    m=flatq(Q,col,tag,U);an=np.arctan2(m.v[:,0],m.v[:,2]);sl=(r0-r1)/(y1-y0);m.n=unit(np.stack([np.sin(an),0*an+sl,np.cos(an)],1));m.c*=(1+.10*noise(m.v,.7,seed)+.07*noise(m.v,2.3,seed+1))[:,None];M.append(m)
    for a,k,lo,hi in ins:
        a0,a1=A[a%n],A[a%n]+TAU*k/n;d=-depth;c=np.array(col)*.8;M+=[pane(P(a0,lo,d),P(a0,lo),P(a0,hi),P(a0,hi,d),c,tag),pane(P(a1,lo),P(a1,lo,d),P(a1,hi,d),P(a1,hi),c,tag),pane(P(a0,hi),P(a1,hi),P(a1,hi,d),P(a0,hi,d),c,tag),pane(P(a0,lo,d),P(a1,lo,d),P(a1,lo),P(a0,lo),c*1.2,tag),pane(P(a0,lo,d),P(a1,lo,d),P(a1,hi,d),P(a0,hi,d),(.012,.01,.008),'plain',3)]
    return J(M)
def brythen_gate(lod):
    """earth bank faced with timber and stone, pointed palisade, gate passage under a fighting deck"""
    q=R_(7);M=[];F=[];T=OAK*.95
    for s in(1,-1):
        X=np.linspace(2.35,13.5,(26,12,5)[lod]);prof=[(4.6,-.05),(3.3,.9),(2.35,2.0),(1.75,2.55),(-1.6,2.6),(-3.0,1.7),(-5.2,-.05)];A=np.array([[(s*x,max(-.05,y*(1-.10*((x-2.35)/11.2)**2)+.13*noise(np.array([[x*s,y,z]]),.6,3)[0]*(y>.3)),z) for z,y in prof] for x in X]);C=np.array([[mix(SOD*1.05,EARTH*1.15,np.clip(.35+.6*noise(np.array([p]),.5,9)[0]+(.5 if 0<j<3 else 0),0,1)) for j,p in enumerate(row)] for row in A]);m=sheet(A,C,(0,1,.15));M.append(tg(m,'earth'))
        # stone and timber face beside the passage
        M.append(block((min(s*2.0,s*2.75),0,-2.8),(max(s*2.0,s*2.75),3.0,3.3),STN*.92,'rubble',.8,seed=4+s))
        n=int(11.0/(.30,.42,.9)[lod])
        for i in range(n):
            x=2.6+11.0*i/n;h=4.55+q.uniform(-.14,.14)-.45*((x-2.35)/11.2)**2;r=(.150,.2,.42)[lod]*q.uniform(.9,1.1);M.append(log((s*x,1.7,1.35+q.normal(0,.02)),(s*x+q.normal(0,.02),h,1.35),r,T*q.uniform(.82,1.2),q,(8,6,4)[lod],2,.97,CUT));M.append(tg(lathe([(r*.96,0),(r*.5,.20),(.01,.36)],(8,6,4)[lod],CUT*.9,'wood',(s*x,h-.02,1.35)),'wood'))
        if lod<2:
            for y in(2.95,3.95):M.append(bar((s*2.4,y,1.12),(s*13.2,y-.35,1.12),.13,.16,T*.85))
            for i in range((20,9)[lod]):x=q.uniform(3,13);M.append(rock((s*x,.15+.0*x,q.uniform(3.6,4.7)),q.uniform(.15,.36),q))
            for i in range((7,3)[lod]):x=3.3+i*(1.5,3.2)[lod];M.append(log((s*x,.5,3.5),(s*(x+.1),1.5,4.9),.075,T,q,6,2,.7,CUT));M.append(tg(tube([(s*(x+.1),1.5,4.9),(s*(x+.12),1.72,5.2)],[.055,.006],CUT,6),'wood'))
    # gate tower
    W=2.15;H=6.0;D=1.7
    for x in(-W,W):
        for z in(-D,0,D):M.append(log((x,-.1,z),(x,H+(.0 if z else 0),z),.21,OLDOAK*q.uniform(.95,1.2),q,(10,7,5)[lod],3,.92,CUT))
    for z in(-D,0,D):M.append(log((-W-.7,3.55,z),(W+.7,3.55,z),.19,OLDOAK*1.1,q,(9,6,4)[lod],2,.95,CUT))
    M.append(bar((0,3.80,-D-.5),(0,3.80,D+.75),2*W+1.2,.12,OAK,'plank',(0,1,0),.02))
    def rail(a,b,h0,h1,out):
        a,b=V(*a),V(*b);L=np.linalg.norm(b-a);n=int(L/(.26,.40,.9)[lod]);O=[]
        for i in range(n+1):p=a+(b-a)*i/n;O.append(bar(p+V(0,h0,0),p+V(0,h1+q.uniform(-.05,.05),0),(.22,.34,.8)[lod],.07,OAK*q.uniform(.8,1.2),'wood',out))
        O.append(bar(a+V(0,h0+.25,0)-V(*out)*.09,b+V(0,h0+.25,0)-V(*out)*.09,.10,.12,OLDOAK));O.append(bar(a+V(0,h1-.22,0)-V(*out)*.09,b+V(0,h1-.22,0)-V(*out)*.09,.10,.12,OLDOAK));return O
    M+=rail((-W-.55,3.85,D+.7),(W+.55,3.85,D+.7),0,1.15,(0,0,1))+rail((W+.55,3.85,D+.7),(W+.55,3.85,-D-.3),0,1.0,(1,0,0))+rail((-W-.55,3.85,D+.7),(-W-.55,3.85,-D-.3),0,1.0,(-1,0,0))
    # thatched roof
    for z in(-D,D):M+=[bar((-W-.3,H-.05,z),(W+.3,H-.05,z),.18,.2,OLDOAK),bar((0,H,z),(0,H+1.65,z),.14,.14,OLDOAK)]
    for s in(1,-1):
        M.append(bar((s*W,H+.05,-D-.6),(s*W,H+.05,D+.6),.18,.18,OLDOAK));f=lambda u,v,s=s:(s*(W+.85-(W+.85)*v),H-.38+(2.25)*np.maximum(v,0)**.94,(u-.5)*2*(D+1.0)*(1 if s>0 else -1))
        try:t,fl=thatch(lambda u,v:np.stack(f(u,v),-1) if hasattr(u,'shape') else f(u,v),(5,3,1)[lod],(44,18,6)[lod],q,lod,.20,False);M.append(t);F.append(fl)
        except Exception as e:m,_=slope((s*(W+.85),H-.38,s*(D+1.0)),(s*(W+.85),H-.38,-s*(D+1.0)),(0,H+1.87,-s*(D+1.0)),(0,H+1.87,s*(D+1.0)),.26,THATCH*1.15,'thatch',sag=.12,edge=THATCH*.6,utag='thatch');M.append(m)
    M.append(tg(tube([(0,H+1.95,-D-1.05),(0,H+1.90,0),(0,H+1.95,D+1.05)],.20,OLDTH*1.15,(9,6,4)[lod]),'thatch'))
    # leaves of the gate, one standing open
    M.append(oakdoor((-.96,.05,D-.25),1.9,3.2,0,OAK*.9,lod,1));M.append(oakdoor((W-.25,.05,D-1.2),1.9,3.2,-1.25,OAK*.9,lod,1))
    if lod<2:
        for x in(-W,W):M.append(skull((x,2.75,D+.25),.62,0,lod))
        M+=[campfire(lod)[0].at(4.9,0,6.6)] if 0 else []
        path=pane((-2.0,.02,-6),(-2.0,.02,7),(2.0,.02,7),(2.0,.02,-6),lin('#8b7558'),'earth',1.2);M.append(path)
    return grime(bake(J(M),2.2,(22,14,8)[lod]),.7,.25),J(F) if F else Mesh()
def castle_keep(lod):
    """square great tower on a battered foot with corner turrets, entrance stair and hoarding"""
    M=[];q=R_(8);c=STN;w=6.2;H=17.0;t=.9
    M.append(block((-w-1.1,0,-w-1.1),(w+1.1,2.2,w+1.1),c*.95,'ashlar',1.2,batter=.75,seed=1))
    for i,(a,b) in enumerate(ring4(-w,w,-w,w)):
        H_=[(w+x_,.16,y_,y_+1.5) for x_ in(-2.6,2.6) for y_ in(5.6,)]+[(w+x_,.42,y_,y_+1.7) for x_ in(-2.4,2.4) for y_ in(9.6,13.0)]
        if i==0:H_=[(w+2.4,.42,9.6,11.3),(w-2.4,.42,9.6,11.3),(w+2.4,.42,13,14.7),(w-2.4,.42,13,14.7),(w+3.0,.8,4.3,6.9)]
        M.append(wall(a,b,2.2,H,c,'rubble',H_,.7,seed=3+i,step=1.0))
        A=V(a[0],0,a[1]);D_=unit(V(b[0],0,b[1])-A);N_=np.cross(D_,V(0,1,0))
        for s in(0,2*w*.5,2*w):
            if s in(0,2*w) or i!=0:M.append(bar(A+D_*s+V(0,2.0,0)+N_*.12,A+D_*s+V(0,H,0)+N_*.12,1.5 if s==w else 1.1,.45,c*1.04,'ashlar',N_,.03))
        if lod<2:
            for h_ in H_:
                x_,hw_,lo,hi=h_
                if hw_>.3:M+=[bar(A+D_*(x_-hw_-.14)+V(0,hi+.10,0)+N_*.05,A+D_*(x_+hw_+.14)+V(0,hi+.10,0)+N_*.05,.16,.24,c*1.12,'ashlar'),bar(A+D_*(x_-hw_-.12)+V(0,lo-.07,0)+N_*.06,A+D_*(x_+hw_+.12)+V(0,lo-.07,0)+N_*.06,.18,.14,c*1.12,'ashlar')]
    for y in(8.6,H-.15):M.append(block((-w-.24,y,-w-.24),(w+.24,y+.24,w+.24),c*1.08,'ashlar',2))
    def battle(x0,x1,z0,z1,y,m_=1.05,h0=.9,h1=.95):
        O=[]
        for i,(a,b) in enumerate(ring4(x0,x1,z0,z1)):
            A=V(a[0],0,a[1]);D_=unit(V(b[0],0,b[1])-A);N_=np.cross(D_,V(0,1,0));L=math.dist(a,b);O.append(bar(A+D_*.5+V(0,y+h0/2,0)-N_*.25,A+D_*L+V(0,y+h0/2,0)-N_*.25,.5,h0,c*1.02,'ashlar',(0,1,0),.03));n=max(1,int(round((L-m_)/(m_*1.75))))
            for k in range(n):
                s=m_/2+(L-m_)*k/n;p=A+D_*s-N_*.25;O.append(bar(p+V(0,y+h0,0),p+V(0,y+h0+h1,0),m_,.5,c*1.03,'ashlar',N_,.03))
                if lod<2:O.append(bar(p-D_*(m_/2+.04)+V(0,y+h0+h1+.06,0),p+D_*(m_/2+.04)+V(0,y+h0+h1+.06,0),.60,.13,c*1.12,'ashlar'))
        return O
    M+=battle(-w-.1,w+.1,-w-.1,w+.1,H)+[pane((-w,H+.05,w),(w,H+.05,w),(w,H+.05,-w),(-w,H+.05,-w),c*.7,'ashlar',2)]
    for sx,sz in((-1,-1),(1,-1),(1,1),(-1,1)):
        x,z=sx*(w-.3),sz*(w-.3);k=1.55;M.append(block((x-k,H-2.6,z-k),(x+k,H+3.6,z+k),c*1.0,'rubble',1.,seed=int(9+sx+2*sz)));M+=battle(x-k-.12,x+k+.12,z-k-.12,z+k+.12,H+3.6,.72,.55,.7)
        if lod<2:M+=[block((x+sx*(k-.02)-.10,H+.9,z-.10),(x+sx*(k-.02)+.10,H+2.2,z+.10),(.015,.012,.01),'plain'),block((x-.10,H+.9,z+sz*(k-.02)-.10),(x+.10,H+2.2,z+sz*(k-.02)+.10),(.015,.012,.01),'plain')]
    # low lead roof and flag
    for s in(1,-1):m,_=slope((s*4.6,H+.9,s*4.4),(s*4.6,H+.9,-s*4.4),(0,H+2.7,-s*4.4),(0,H+2.7,s*4.4),.12,SLATE,'shingle',nu=(6,3,1)[lod],nv=(3,2,1)[lod]);M.append(m)
    x,z=w-.3,w-.3;M.append(tg(tube([(x,H+4,z),(x,H+9.6,z)],[.06,.035],OLDOAK,6),'wood'));fl=np.array([[(x+.05+2.3*u,H+9.4-.10*u-1.25*v+.10*math.sin(5*u+1),z+.22*math.sin(u*5.5)*u) for v in np.linspace(0,1,4)] for u in np.linspace(0,1,(12,6,3)[lod])]);f=sheet(fl,lin('#6d2f28'),(0,0,1));f2=Mesh(f.v,f.t[:,::-1],f.c,-f.n);F=J([tg(f,'plain'),tg(f2,'plain')])
    # entrance stair to the first floor
    xs=w-3.0-w+w;xd=-w+(w+3.0);n=(17,9,4)[lod];zz=w+1.35
    for i in range(n):
        a=4.3*(i+1)/n;x0=xd-5.6+4.6*i/n;M.append(block((x0,0,w-.1),(xd+1.35 if i==n-1 else x0+4.6/n+.02,a,zz+.55),c*1.02,'ashlar',1.2,seed=2))
    M.append(oakdoor((xd,4.3,w-.55),1.6,2.55,0,OLDOAK*1.2,lod,1));M.append(tg(tube([(xd+.95*math.cos(a),6.85+.62*math.sin(a),w+.08) for a in np.linspace(0,math.pi,(11,7,4)[lod])],.16,c*1.12,(6,5,4)[lod]),'ashlar'))
    if lod<2: # timber hoarding on one side
        y=H-1.7;M+=[log((x_,y,-w+.1),(x_,y,-w-1.55),.13,OLDOAK,q,7,2,.95,CUT) for x_ in np.linspace(-3.8,3.8,5)]+[bar((-4.2,y+.18,-w-.85),(4.2,y+.18,-w-.85),1.4,.1,OAK,'plank',(0,1,0)),bar((-4.2,y+1.15,-w-1.5),(4.2,y+1.15,-w-1.5),.08,1.9,OAK*.95,'plank',(0,1,0))];m,_=slope((4.4,y+1.9,-w-1.9),(-4.4,y+1.9,-w-1.9),(-4.4,y+2.75,-w-.1),(4.4,y+2.75,-w-.1),.08,OAK*.8,'shingle',nu=5,nv=2);M.append(m)
    return grime(bake(J(M),2.8,(22,14,8)[lod]),2.4,.28),F
def tower_mill(lod):
    """tapered stone windmill, boarded cap that turns, four lattice sails with cloth, gallery"""
    M=[];q=R_(3);H=9.4;r0,r1=3.5,2.35;c=LIME*.98;M.append(roundwall(r0+.12,r0+.02,0,1.0,STN*.95,'rubble',[(0,.62,0,1.0)],(40,24,12)[lod],.4))
    M.append(roundwall(r0,r1,1.0,H,c,'plaster',[(0,.62,1.0,2.15),(0,.36,4.2,5.2),(0,.34,6.9,7.8),(math.pi*.5,.36,3.0,4.0),(math.pi*1.5,.36,5.4,6.4),(math.pi,.36,3.8,4.8)],(40,24,12)[lod],.4))
    M.append(oakdoor((0,0,r0-.42),1.15,2.12,0,lin('#5d5a48'),lod,1))
    if lod<2:
        a=np.linspace(0,TAU,33);y=2.95;n=(16,10)[lod]
        def rr(y_):return r0+(r1-r0)*(y_-1)/(H-1)
        for k in range(n):t=TAU*k/n;s,k_=math.sin(t),math.cos(t);R=rr(y);M+=[bar(((R-.1)*s,y,(R-.1)*k_),((R+1.25)*s,y,(R+1.25)*k_),.12,.14,OLDOAK),bar(((R)*s,y-1.05,(R)*k_),((R+1.0)*s,y-.08,(R+1.0)*k_),.10,.10,OLDOAK),bar(((R+1.15)*s,y,(R+1.15)*k_),((R+1.15)*s,y+1.05,(R+1.15)*k_),.08,.08,OLDOAK,'wood',(s,0,k_))]
        R=rr(y);ds=[]
        for i in range(32):p=lambda r_,t:(r_*math.sin(t),y+.12,r_*math.cos(t));ds.append((p(R+1.3,a[i]),p(R+1.3,a[i+1]),p(R-.05,a[i+1]),p(R-.05,a[i])))
        M.append(flatq(ds,OAK*.95,'plank'));M.append(flatq([(d[3],d[2],d[1],d[0]) for d in (np.array(ds)-[0,.09,0]).tolist()],OLDOAK*.7,'plank'))
        for h in(.55,1.05):M.append(tg(tube(np.stack([(R+1.15)*np.sin(a),y+h+0*a,(R+1.15)*np.cos(a)],1),.045,OLDOAK*1.1,5,False),'wood'))
    # cap: boat-shaped
    cr=r1+.38;n=(22,12,6)[lod];U=np.linspace(-1,1,n+1);VV=np.linspace(0,1,(8,5,3)[lod]);A=[]
    for u in U:
        w=cr*math.sqrt(max(0,1-abs(u)**3.2))+.02;A.append([(w*math.cos(math.pi*v),H+.15+2.35*math.sin(math.pi*v)**.85*(1-.28*u*u),u*(cr+.35)) for v in np.linspace(0,1,2*len(VV)-1)])
    A=np.array(A);m=sheet(A,lin('#847c70'),(0,1,0));mm=A.shape[1];m.uv=np.stack([np.repeat((U*(cr+.35))[:,None],mm,1),np.repeat((np.linspace(0,4.2,mm))[None],n+1,0)],-1).reshape(-1,2)+9;m.c*=(1+.14*noise(m.v,.8,4))[:,None];M.append(tg(m,'shingle'));M.append(lathe([(r1+.05,0),(cr+.05,.02),(cr+.05,.24),(cr-.1,.26)],(32,18,10)[lod],OLDOAK*1.1,'wood',(0,H-.02,0)))
    zf=cr+.33;M.append(tg(blob((0,H+1.1,zf-.10),(1.05,1.0,.22),OAK*.9,(18,10,6)[lod],(8,5,3)[lod]),'plank'))
    # tail pole
    M+=[bar((0,H+.9,-cr+.1),(0,1.4,-r0-4.6),.20,.20,OLDOAK*1.1),bar((-1.5,H+.4,-cr*.7),(0,1.7,-r0-4.3),.12,.12,OLDOAK),bar((1.5,H+.4,-cr*.7),(0,1.7,-r0-4.3),.12,.12,OLDOAK)]
    hub=V(0,H+1.25,zf+.62);M.append(tg(tube([(0,H+1.1,zf-.2),tuple(hub),(0,hub[1]+.03,hub[2]+.35)],[.24,.24,.16],OLDOAK*.8,(10,7,5)[lod]),'wood'));F=[];Ls=7.2
    for k in range(4):
        t=math.radians(24)+k*math.pi/2;d=V(math.sin(t),math.cos(t),0);s=V(math.cos(t),-math.sin(t),0);P=lambda a_,b_,o=0:hub+d*a_+s*b_+V(0,0,.02+o+.10*b_);M.append(bar(P(-.3,0),P(Ls,0),.20,.17,OLDOAK*1.15,'wood',(0,0,1)))
        for b_ in(1.62,.82):M.append(bar(P(1.2,b_),P(Ls-.1,b_),.05,.05,OAK,'wood',(0,0,1)))
        for i in range((17,8,3)[lod]):a_=1.2+(Ls-1.3)*i/((17,8,3)[lod]-1);M.append(bar(P(a_,-.32),P(a_,1.66),.05,.05,OAK*q.uniform(.9,1.15),'wood',(0,0,1)))
        nn=(9,5,2)[lod];C=np.array([[P(1.35+(Ls-1.6)*u*(1 if k!=2 else .62),.06+1.5*v,.06+.13*math.sin(math.pi*v)) for v in np.linspace(0,1,5)] for u in np.linspace(0,1,nn)]);f=sheet(C,lin('#c3b594'),(0,0,1));f.c*=(1+.10*noise(f.v,1.1,k))[:,None];b=Mesh(f.v,f.t[:,::-1],f.c*.8,-f.n);f.uv=f.v[:,[0,1]]+20;b.uv=f.uv.copy();F+=[tg(f,'cloth'),tg(b,'cloth')]
    if lod<2:
        for i,(x_,z_) in enumerate(((2.0,4.4),(2.6,4.1),(2.3,4.9))):sk=blob((x_,.36,z_),(.30,.40,.25),lin('#b9a27a')*q.uniform(.9,1.1),10,7);sk.v+=sk.n*(.03*noise(sk.v*4,1.,i))[:,None];M+=[tg(sk,'plaster'),tg(tube([(x_,.70,z_),(x_,.86,z_)],[.06,.10],lin('#a08a64'),7),'plaster')]
        ms=lathe([(.72,-.14),(.75,0),(.72,.14)],24,STN,'crag');M.append(ms.xf(trs((-2.2,.72,3.5),.5,math.pi/2-.22)))
    return grime(bake(J(M),2.2,(22,14,8)[lod]),1.3,.35),J(F)
def longship(lod):
    """clinker-built sail and oar ship: lapped planks, carved stem, shields, striped wool sail"""
    q=R_(6);M=[];F=[];L=10.4;ns=(40,20,9)[lod];S=(9,6,3)[lod];X=np.linspace(-1,1,ns+1)
    hb=lambda u:2.35*(1-abs(u)**2.6)**.92+.02;keel=lambda u:-.72+2.9*abs(u)**4.2;gun=lambda u:.62+3.05*abs(u)**3.6
    def pt(u,v,o=0.):
        b=hb(u);k,g=keel(u),gun(u);sec=math.sin(v*math.pi/2)**.72;return V(u*L,k+(g-k)*(v**1.55),b*sec+o)
    for s in(1,-1):
        for j in range(S):
            v0,v1=j/S,(j+1)/S;A=np.array([[pt(u,v0)*[1,1,s]+V(0,-.035,s*.045) if e==0 else pt(u,v1)*[1,1,s] for e in(0,1)] for u in X]);col=OAK*(.72 if j<S//2 else .92)*q.uniform(.92,1.08);m=sheet(A,col,(0,-.2,s));m.uv=np.stack([np.repeat(X[:,None]*L,2,1),np.repeat(np.array([[0,.30]])+j*.3,ns+1,0)],-1).reshape(-1,2)[:,::-1]+3;M.append(tg(m,'wood'));B=A*[.985,1,.955]+V(0,.05,0);inn=sheet(B,OLDOAK*.8,(0,.4,-s));inn.uv=m.uv.copy();M.append(tg(inn,'wood'))
            if lod==0:
                e=A[:,0]
                M.append(flatq([(a-V(0,0,s*.05),b-V(0,0,s*.05),b,a) if s>0 else (b-V(0,0,s*.05),a-V(0,0,s*.05),a,b) for a,b in zip(e[:-1],e[1:])],OLDOAK*.5,'wood'))
        P=[pt(u,1)*[1,1,s] for u in X];M+=[bar(a,b,.13,.10,OLDOAK*1.15) for a,b in zip(P,P[1:])]
    kl=[V(u*L,keel(u)-.06,0) for u in X];M+=[bar(a,b,.16,.24,OLDOAK*.9) for a,b in zip(kl,kl[1:])]
    for s in(1,-1):
        o=V(s*L,gun(1)-.65,0);sp=[V(s*(L-.55),1.9,0),o+V(0,.2,0),o+V(s*.42,1.1,0),o+V(s*.35,2.0,0),o+V(-s*.15,2.55,0)];rd=[.17,.17,.15,.13,.13]
        if s>0:sp+=[o+V(.15,3.0,0),o+V(.62,3.05,0),o+V(1.02,2.80,0)];rd+=[.17,.13,.05];hd=o+V(.15,3.0,0)
        else:sp+=[o+V(.55,2.75,0),o+V(.75,2.35,0),o+V(.42,2.2,0)];rd+=[.11,.09,.03]
        M.append(tg(tube(np.array(sp),rd,OLDOAK*1.1,(10,7,4)[lod],True,.6),'wood'))
        if s>0 and lod<2:M+=[tg(tube([hd+V(-.05,.10,z*.06),hd+V(-.22,.34,z*.12),hd+V(-.42,.36,z*.13)],[.05,.035,.01],OLDOAK,5),'wood') for z in(-1,1)]+[tg(tube([hd+V(.05,-.14,0),hd+V(.45,-.24,0),hd+V(.78,-.30,0)],[.06,.05,.02],OLDOAK,6),'wood')]
    # deck, thwarts
    A=np.array([[(u*L,.05+.55*abs(u)**3,z*hb(u)*.80) for z in(-1,-.33,.33,1)] for u in np.linspace(-.80,.80,(16,8,4)[lod])]);dk=sheet(A,OAK*.85,(0,1,0));dk.uv=dk.v[:,[2,0]]+20;M.append(tg(dk,'plank'))
    if lod<2:
        for u in np.linspace(-.66,.66,(11,6)[lod]):
            if abs(u)>.05:M.append(bar((u*L,.42+.45*abs(u)**3,-hb(u)*.84),(u*L,.42+.45*abs(u)**3,hb(u)*.84),.26,.07,OAK,'wood',(0,1,0)))
    C=[lin(x) for x in('#7d3a2c','#b49a62','#3a3733')];ks=(15,11,7)[lod]
    for s in(1,-1):
        for i in range(ks):
            u=-.66+1.32*i/(ks-1);p=pt(u,1)*[1,1,s]+V(0,-.10,s*.16);c=C[i%3];d=lathe([(0,.10),(.10,.10),(.13,.045),(.40,.0),(.43,-.025)],(18,10,6)[lod],c,'plank',cap=False).xf(trs((0,0,0),0,math.pi/2 if s>0 else -math.pi/2)).at(*p);M.append(d)
            if lod==0:M.append(tg(blob(tuple(p+V(0,0,s*.09)),(.10,.10,.07),IRON*2.6,8,5),'plain'))
            if lod<2 and i%2==0:
                a=pt(u,.86)*[1,1,s];e=a+V(-.5,-1.35,s*4.0);b=a+V(.12,.40,-s*1.2);M.append(tg(tube([b,a,e],.045,OAK*1.1,(6,4)[lod]),'wood'));dd=unit(e-a);M.append(bar(e-dd*.1,e+dd*1.0,.20,.03,OAK*1.1,'wood',(0,1,0)))
    # mast, yard, sail
    M.append(tg(tube([(0,-.4,0),(0,9.6,0)],[.17,.09],OAK*.95,(10,7,5)[lod]),'wood'));yd=8.7;M.append(tg(tube([(.18,yd,-4.4),(.18,yd+.06,0),(.18,yd,4.4)],[.06,.10,.06],OAK,(8,6,4)[lod]),'wood'));nz=(24,12,6)[lod];ny=(14,8,3)[lod];Z=np.linspace(-1,1,nz+1);Y=np.linspace(0,1,ny+1);A=np.array([[(.28+1.55*math.sin(math.pi*(.12+.78*v))*(1-.55*z*z)-.0,yd-.06-6.35*v+.35*z*z*v,z*(4.2+.12*v)) for v in Y] for z in Z]);st=np.array([[(lin('#7d4a40') if int((z+1)*4.999)%2==0 else lin('#c9bda0'))*(1-.14*v)*(1+.08*noise(np.array([[z*4,v*6,0]]),1.,3)[0]) for v in Y] for z in (Z[:-1].tolist()+[.999])]);f=sheet(A,st,(1,0,0));f.uv=f.v[:,[2,1]]+30;b=Mesh(f.v-V(.02,0,0),f.t[:,::-1],f.c*.75,-f.n,uv=f.uv);F+=[tg(f,'cloth'),tg(b,'cloth')]
    if lod<2:
        rp=lin('#9a8562');ln=[((0,9.3,0),(L*.93,3.3,0)),((0,9.3,0),(-L*.90,3.0,0))]+[((0,9.1,0),tuple(pt(u,1)*[1,1,s])) for s in(1,-1) for u in(-.12,-.24)]+[((.45,yd-6.3,s*4.1),tuple(pt(-.42,1)*[1,1,s])) for s in(1,-1)]
        for a,b in ln:M.append(tg(tube([a,b],.02,rp,4,False),'plain'))
        a=pt(-.86,.95)*[1,1,1];M.append(bar(a+V(-.1,.6,.18),a+V(-.35,-2.0,.25),.55,.09,OAK,'wood',(1,0,0)))
    m=J(M);m=bake(m,1.6,(22,14,8)[lod],ground=False);f=J(F);return m,f
def cotton_mill(lod):
    """five-storey brick mill, iron-framed windows, stair tower, engine house and chimney"""
    M=[];br=lin('#93776a');w,d=15.5,6.6;fh=3.5;n=5;H=fh*n+.6;tr=STN*1.05;nb=(12,12,12)[lod];ps=2*w/nb
    def win(P,x,y,ww,hh,N_,D_):
        O=[bar(P(x-ww-.12,y-.08,.05),P(x+ww+.12,y-.08,.05),.16,.16,tr,'marble')]
        for k in range(-2,3):O.append(bar(P(x+ww*k/2.5*1.0,y,-.12),P(x+ww*k/2.5,y+hh,-.12),.045,.05,IRON*3.2,'plain',N_)) if lod==0 or k in(-1,1) else 0
        for k in range(1,(5,3)[lod]):O.append(bar(P(x-ww,y+hh*k/(5,3)[lod],-.12),P(x+ww,y+hh*k/(5,3)[lod],-.12),.045,.05,IRON*3.2,'plain'))
        a=np.linspace(0,math.pi,(8,5)[lod]);O.append(tg(tube([P(x+(ww+.10)*math.cos(t),y+hh+.02+.20*math.sin(t),.03) for t in a],.10,br*1.18,5),'brick'));O=[o for o in O if o];return O
    for i,(a,b) in enumerate(ring4(-w,w,-d,d)):
        L=math.dist(a,b);k=nb if i%2==0 else 5;p=L/k;ho=[(p*(j+.5),.72 if i%2==0 else .62,.95+fh*f,.95+fh*f+1.95) for j in range(k) for f in range(n) if not(i==0 and j in(5,6))];M.append(wall(a,b,0,H,br,'brick',ho,.26,seed=i+2,step=1.5));A=V(a[0],0,a[1]);D_=unit(V(b[0],0,b[1])-A);N_=np.cross(D_,V(0,1,0));P=lambda s,y,o=0:A+D_*s+V(0,y,0)+N_*o
        for c,ww,lo,hi in ho:
            M.append(pane(P(c-ww,lo,-.16),P(c+ww,lo,-.16),P(c+ww,hi,-.16),P(c-ww,hi,-.16),lin('#5f6d70')*(.7+.5*((int(c*7)+int(lo*3))%5)/5),'plain',3))
            if lod<2:M+=win(P,c,lo,ww,hi-lo,N_,D_)
        for j in range(k+1):
            if lod<2:M.append(bar(P(min(max(j*p,.3),L-.3),0,.07),P(min(max(j*p,.3),L-.3),H,.07),.52,.16,br*1.06,'brick',N_,.02))
    for f in range(1,n):M.append(block((-w-.10,fh*f+.25,-d-.10),(w+.10,fh*f+.40,d+.10),tr*.95,'marble',4,top=False))
    M+=[block((-w-.35,H,-d-.35),(w+.35,H+.35,d+.35),tr,'marble',3),block((-w-.05,H+.35,-d-.05),(w+.05,H+.95,d+.05),br,'brick',2,top=False)]
    for s in(1,-1):m,_=slope((-w*s,H+.5,s*(d-.2)),(w*s,H+.5,s*(d-.2)),(w*s,H+2.7,0),(-w*s,H+2.7,0),.12,SLATE*1.15,'shingle',nu=(10,5,2)[lod],nv=2,edge=SLATE*.6);M.append(m)
    # stair tower in the middle of the front
    t=2.45;zt=d+2.2;Ht=H+4.2
    for i,(a,b) in enumerate(ring4(-t,t,d-.5,zt)):M.append(wall(a,b,0,Ht,br*1.04,'brick',([(t,1.15,0,3.1)]+[(t,.62,fh*f+1.6,fh*f+3.7) for f in range(1,n)]) if i==0 else [],.3,seed=9+i,step=1.5))
    M+=[block((s*t-.3 if s>0 else -t-.12,0,zt-.42),(s*t+.12 if s>0 else -t+.3,Ht,zt+.14),br*1.1,'brick',2) for s in(1,-1)]+[block((-t-.4,Ht,d-.7),(t+.4,Ht+.4,zt+.4),tr,'marble',2),block((-t-.1,Ht+.4,d-.6),(t+.1,Ht+1.3,zt+.1),br*1.04,'brick',2)]
    for f in range(1,n):
        y=fh*f+1.6;M.append(pane((-.62,y,zt-.18),(.62,y,zt-.18),(.62,y+2.1,zt-.18),(-.62,y+2.1,zt-.18),lin('#5f6d70'),'plain',3))
        if lod<2:M+=win(lambda s,yy,o=0:V(s,yy,zt+o),0,y,.62,2.1,V(0,0,1),V(1,0,0))
    M.append(oakdoor((0,0,zt-.22),2.2,3.0,0,lin('#47564c'),lod,2));cz=zt+.02;M.append(tg(lathe([(1.02,0),(1.02,.02)],(28,16,8)[lod],lin('#e0dac8'),'plaster').xf(trs((0,Ht-1.6,cz),0,math.pi/2)),'plaster'));M.append(tg(tube(np.stack([1.08*np.cos(np.linspace(0,TAU,29)),Ht-1.6+1.08*np.sin(np.linspace(0,TAU,29)),cz+.02+0*np.linspace(0,1,29)],1),.10,tr,6,False),'marble'));M+=[bar((0,Ht-1.6,cz+.06),(0,Ht-.85,cz+.06),.07,.03,IRON,'plain',(0,0,1)),bar((0,Ht-1.6,cz+.06),(.5,Ht-1.9,cz+.06),.08,.03,IRON,'plain',(0,0,1))]
    # engine house and stack
    ex=w+3.6;
    for i,(a,b) in enumerate(ring4(w-.1,w+7.2,-4.2,3.6)):M.append(wall(a,b,0,6.2,br*.97,'brick',[(1.9,.75,1.2,4.6),(5.3,.75,1.2,4.6)] if i%2==0 else [(3.9,.75,1.2,4.6)],.3,seed=14+i,step=1.5))
    M+=[block((w-.1,6.2,-4.45),(w+7.45,6.5,3.85),tr,'marble',3)]
    for s in(1,-1):a,b=(w-.1,6.45,s*4.0-.3),(w+7.4,6.45,s*4.0-.3);a,b=(a,b) if s>0 else (b,a);m,_=slope(a,b,(b[0],8.5,-.3),(a[0],8.5,-.3),.12,SLATE*1.1,'shingle',nu=4,nv=2);M.append(m)
    for s in(1,):T_=Mesh([(w+7.2,6.4,3.5),(w+7.2,6.4,-4.1),(w+7.2,8.4,-.3)],[(0,1,2)],br);T_.uv=np.array([(0,0),(7.6,0),(3.8,2)])+.01;M.append(tg(T_,'brick'))
    cx,cz_=w+4.0,-8.6;ch=31.0;M+=[block((cx-1.9,0,cz_-1.9),(cx+1.9,4.4,cz_+1.9),br*1.02,'brick',1.6),block((cx-2.1,4.4,cz_-2.1),(cx+2.1,4.8,cz_+2.1),tr,'marble',3),lathe([(1.62,4.8),(1.35,ch*.55),(1.12,ch-2.2),(1.32,ch-1.7),(1.36,ch-.9),(1.15,ch-.7),(1.15,ch)],(24,12,8)[lod],br*.95,'brick',(cx,0,cz_),cap=False),lathe([(1.0,ch-1.5),(1.1,ch-.01)],(24,12,8)[lod],(.02,.017,.014),'plain',(cx,0,cz_))]
    if lod<2:
        for y in np.arange(8,ch-3,4.2):r_=1.62-(1.62-1.12)*(y-4.8)/(ch-7);a=np.linspace(0,TAU,25);M.append(tg(tube(np.stack([cx+(r_+.03)*np.cos(a),y+0*a,cz_+(r_+.03)*np.sin(a)],1),.05,IRON*1.8,4,False),'plain'))
        M+=[barrel((-9.0+.75*i,0,d+1.4+.2*(i%2)),lod=lod) for i in range(4)]
        q=R_(2)
        for i in range(8):x=6.2+1.05*(i%4);y=.42+.84*(i//4);M.append(block((x-.48,y-.40,d+1.25),(x+.48,y+.40,d+1.95),lin('#c9bea6')*q.uniform(.92,1.05),'cloth',.5));M+=[block((x+o-.03,y-.41,d+1.24),(x+o+.03,y+.41,d+1.96),OLDOAK,'plain',3) for o in(-.25,.25)]
    return grime(bake(J(M),2.6,(16,10,6)[lod]),2.0,.3),Mesh()
ages2.ALLB.update(brythen_gate=brythen_gate,castle_keep=castle_keep,tower_mill=tower_mill,longship=longship,cotton_mill=cotton_mill)
ALLB=ages2.ALLB
