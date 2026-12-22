"""Landmark and town buildings for the later ages. Each takes lod 0..2, returns (solid, foliage). python3 ages.py <texdir> <outdir> [names]"""
from built import *
OAK=lin('#85705a');OLDOAK=lin('#6d5c4a');GREYW=lin('#8b8170');LIME=lin('#d2cab8');STN=lin('#b3ad9e');TERRA=lin('#a0735c');SLATE=lin('#5f6468');MARB=lin('#c6bfae');MUDB=lin('#b08d64');IRON=lin('#2c2a28');SOD=lin('#5c6238')
R_=lambda s:np.random.default_rng(s)
def oakdoor(c,w,h,ry=0,col=None,lod=0,leaves=2,seed=1):
    """planked leaves, ledges, iron straps and ring, in local XY facing +Z"""
    col=OLDOAK if col is None else col;q=R_(seed);M=[];lw=w/leaves
    for l in range(leaves):
        x0=-w/2+l*lw;n=max(2,int(lw/.2))
        for i in range(n):a=x0+lw*i/n+.008;b=x0+lw*(i+1)/n-.008;M.append(bar(((a+b)/2,0,0),((a+b)/2,h,0),b-a,.07,col*q.uniform(.8,1.2),'wood',(0,0,1)))
        if lod<2:
            for y in(.18*h,.80*h):M.append(bar((x0+.03,y,.05),(x0+lw-.03,y,.05),.03,.075,IRON*1.6,'plain',(0,1,0)))
            if lod==0:a=np.linspace(0,TAU,13);sx=x0+(lw*.86 if l==0 and leaves>1 else lw*.14);M.append(tg(tube(np.stack([sx+.075*np.cos(a),.47*h+.075*np.sin(a),.075+0*a],1),.013,IRON*2,5,False),'plain'))
    return J(M).at(*c,ry=ry)
def jar(c,h=.6,col=None,lod=0,seed=1):
    k=h;return lathe([(.16*k,0),(.33*k,.28*k),(.36*k,.52*k),(.24*k,.80*k),(.17*k,.88*k),(.22*k,1.*k),(.19*k,1.*k),(.14*k,.86*k)],(16,10,6)[lod],TERRA*.9 if col is None else col,'daub',c,cap=False)
def barrel(c,r=.32,h=.85,lod=0,lie=None):
    m=lathe([(r*.82,0),(r*.97,h*.25),(r,h*.5),(r*.97,h*.75),(r*.82,h),(r*.76,h),(r*.76,h*.95)],(16,10,6)[lod],OAK,'plank')
    if lod<2:m=J([m]+[tg(tube(np.stack([(r*k+.006)*np.cos(a),h*y+0*a,(r*k+.006)*np.sin(a)],1),.014,IRON*1.7,4,False),'plain') for y,k in((.12,.90),(.33,.985),(.67,.985),(.88,.90)) for a in[np.linspace(0,TAU,17)]])
    return m.at(*c) if lie is None else m.xf(trs((0,-h/2,0))).xf(trs((c[0],c[1]+r,c[2]),lie,0,math.pi/2))
def shutters(c,w,h,ry,col,lod):
    M=[];
    for s in(-1,1):
        M.append(bar((s*w*.77,0,.04),(s*w*.77,h,.04),w*.5,.045,col,'plank',(0,0,1)))
        if lod==0:M+=[bar((s*w*.55,y,.075),(s*w*.99,y,.075),.03,.06,col*.8,'wood') for y in(.2*h,.8*h)]
    return J(M).at(*c,ry=ry)
def ridgecap(a,b,r,col,lod,sag=0,tag='tile'):
    a,b=np.array(a,float),np.array(b,float);n=(12,6,3)[lod];u=np.linspace(0,1,n+1)[:,None];p=a+(b-a)*u-V(0,1,0)*(np.sin(np.pi*u)*sag);m=tube(p,r,col,(8,6,4)[lod],True,1.,smooth=True);return tg(m,tag)
# ------------------------------------------------------------------ Iron Age: Skoldar great hall
def skoldar_hall(lod):
    """boat-shaped timber hall: bowed plank walls, shingle roof with a sprung ridge, raking posts, carved gable beasts"""
    q=R_(5);M=[];L=9.0;W0,W1=3.7,2.75;hw=2.35;hr=6.7;n=(18,10,5)[lod];X=np.linspace(-L,L,n+1);wd=lambda x:W1+(W0-W1)*(1-(x/L)**2);rh=lambda x:hr+.75*(abs(x)/L)**2.2;ey=2.15
    for s in(1,-1):
        for i in range(n):
            a,b=(X[i],s*wd(X[i])),(X[i+1],s*wd(X[i+1]));a,b=(a,b) if s>0 else (b,a);mid=(X[i]+X[i+1])/2;door_=s>0 and abs(mid)<L/n and lod<3 and i==n//2
            M.append(pane((a[0],.35,a[1]),(b[0],.35,b[1]),(b[0],hw+.25,b[1]),(a[0],hw+.25,a[1]),OAK*.92,'plank',.8,(X[i],0),seed=3))
        # stone footing and turf bank
        for i in range((26,13,0)[lod]):x=q.uniform(-L,L);M.append(rock((x,.12,s*(wd(x)+.18)),q.uniform(.22,.40),q))
        for i in range(n+1):
            x=X[i];z=s*wd(x)
            if lod<2 and not(s>0 and abs(x)<1.3):M.append(bar((x,-.1,z+s*1.35),(x,2.25,z+s*.10),.20,.20,OLDOAK*q.uniform(.85,1.2),'wood',(1,0,0)))
            if lod<2:M.append(bar((x,0,z+s*.03),(x,hw+.2,z+s*.03),.22,.16,OLDOAK*q.uniform(.9,1.2),'wood',(0,0,1)))
        P=[(X[i],hw+.12,s*(wd(X[i])+.04)) for i in range(n+1)]
        for a,b in zip(P,P[1:]):M.append(bar(a,b,.2,.24,OLDOAK,'wood'))
    # gable walls
    for s in(1,-1):
        z=W1;M.append(pane((s*L,.2,s*z),(s*L,.2,-s*z),(s*L,hw+.3,-s*z),(s*L,hw+.3,s*z),OAK*.9,'plank',.8,seed=5));T_=Mesh([(s*L,hw+.2,s*z),(s*L,hw+.2,-s*z),(s*L,rh(L)-.15,0)],[(0,1,2)],OAK*.84);T_.uv=np.array([(0,2.4),(2*z,2.4),(z,rh(L))])+.01;M.append(tg(T_,'plank'))
        if lod<2:
            for zz in(-1.5,0,1.5):M.append(bar((s*(L+.05),0,zz),(s*(L+.05),hw+(rh(L)-hw)*(1-abs(zz)/z)-.25,zz),.2,.16,OLDOAK,'wood',(1,0,0)))
            M.append(bar((s*(L+.08),hw+.35,-z),(s*(L+.08),hw+.35,z),.26,.18,OLDOAK*.9,'wood'))
    # roof: bowed eaves, sprung ridge
    over=.75;Z=np.linspace(0,1,(7,4,2)[lod]);nx=(30,14,6)[lod];XX=np.linspace(-L-1.0,L+1.0,nx+1)
    for s in(1,-1):
        A=np.array([[(x,ey+(rh(x)-ey)*v-.38*math.sin(math.pi*v)*.55,s*(wd(min(L,abs(x)))+over)*(1-v)) for v in Z] for x in XX]);col=lin('#7c7568');m=sheet(A,col,np.array([0,1,s]));S_=np.linalg.norm(A[nx//2,-1]-A[nx//2,0]);uu,vv=np.meshgrid(XX,Z*S_,indexing='ij');m.uv=np.stack([uu*s,vv],-1).reshape(-1,2)+.013;m.c*=(1+.16*noise(m.v,.5,4)+.12*noise(m.v,1.9,5))[:,None];mo=np.clip(noise(m.v,.45,8)*1.8-.25,0,1);m.c=mix(m.c,SOD*1.25,mo*.6);M.append(tg(m,'shingle'));un=sheet(A-[0,.16,0],OLDOAK*.5,np.array([0,-1,-s]));un.uv=m.uv;M.append(tg(un,'plank'))
        for e,o in((0,-1),(-1,1)):
            for a,b in zip(A[e][:-1],A[e][1:]):M.append(bar(a+[o*.05,-.02,0],b+[o*.05,-.02,0],.12,.40,OLDOAK*.95,'wood',(0,1,0)))
        for a,b in zip(A[:-1,0],A[1:,0]):M.append(flatq([(a-[0,.16,0],b-[0,.16,0],b,a) if s>0 else (b-[0,.16,0],a-[0,.16,0],a,b)],OLDOAK*.7,'wood'))
    M.append(tg(tube(np.array([(x,rh(x)+.03,0) for x in XX]),.17,OLDOAK*.9,(8,6,4)[lod]),'wood'))
    # carved beasts at both ends of the ridge
    for s in(1,-1):
        o=V(s*(L+1.05),rh(L+1),0);sp=[o+V(s*a*.62,b*.62,0) for a,b in((-.5,-.35),(0,.05),(.42,.62),(.55,1.30),(.95,1.85),(1.5,1.95),(1.95,1.70))];M.append(tg(tube(np.array(sp),[.19,.18,.17,.15,.17,.13,.05],OLDOAK*1.05,(10,7,4)[lod],True,.62),'wood'))
        if lod<2:
            hd=sp[4];M+=[tg(tube([hd+V(-s*.02,.06,z*.05),hd+V(-s*.30,.30,z*.13),hd+V(-s*.52,.30,z*.16)],[.05,.04,.01],OLDOAK,5),'wood') for z in(-1,1)];M.append(tg(tube([sp[5]+V(-s*.05,-.12,0),sp[5]+V(s*.18,-.24,0),sp[6]+V(-s*.02,-.20,0)],[.05,.045,.015],OLDOAK,5),'wood'))
            for i in range(4):b=sp[2]+(sp[4]-sp[2])*(i/3.);M.append(tg(blob(b+V(-s*.15,.03,0),(.09,.07,.05),OLDOAK*.9,6,4),'wood'))
    # smoke louvre
    if lod<2:
        for x in(-3.1,3.1):
            y=rh(x);M+=[bar((x-.6,y-.1,z),(x-.6,y+.55,z),.1,.1,OLDOAK) for z in(-.4,.4)]+[bar((x+.6,y-.1,z),(x+.6,y+.55,z),.1,.1,OLDOAK) for z in(-.4,.4)]
            for s in(1,-1):m,_=slope((x-.85*s,y+.45,s*.78),(x+.85*s,y+.45,s*.78),(x+.85*s,y+1.0,0),(x-.85*s,y+1.0,0),.06,lin('#7c7568'),'shingle',nu=2,nv=1);M.append(m)
    # porch and door
    z=wd(0);M+=[bar((x,0,z+1.7),(x,2.75,z+1.7),.30,.30,OLDOAK*1.1) for x in(-1.25,1.25)]+[bar((x,2.62,z-.4),(x,2.62,z+2.0),.22,.26,OLDOAK) for x in(-1.25,1.25)]+[bar((-1.75,2.80,z+1.7),(1.75,2.80,z+1.7),.24,.28,OLDOAK*1.1)]
    for s in(1,-1):
        P0,P1=(s*1.95,2.55,z+2.2),(s*1.95,2.55,z-1.6);a,b=(P1,P0) if s>0 else (P0,P1);a,b=(P0,P1) if s>0 else (P1,P0);r1,r0=(0,4.2,b[2]),(0,4.2,a[2]);m,_=slope(a,b,r1,r0,.12,lin('#7c7568'),'shingle',nu=(5,3,1)[lod],nv=(3,2,1)[lod],edge=OLDOAK);M.append(m)
    tri=Mesh([(-1.55,2.85,z+1.72),(1.55,2.85,z+1.72),(0,4.0,z+1.72)],[(0,1,2)],OAK);tri.uv=np.array([(0,0),(3.1,0),(1.55,1.2)])+.01;M.append(tg(tri,'plank'));M.append(oakdoor((0,.18,z+.12),1.9,2.35,0,OLDOAK*1.15,lod,2));M+=[bar((x,0,z+.14),(x,2.65,z+.14),.26,.22,OLDOAK*1.1) for x in(-1.1,1.1)]+[bar((-1.3,2.66,z+.14),(1.3,2.66,z+.14),.24,.3,OLDOAK*1.1),block((-1.6,0,z+.1),(1.6,.18,z+2.2),STN*.9,'rubble')]
    if lod<2:
        for i in range(10):M.append(log((-6.9+.02*i,.13+.24*(i//4),z+.35+.26*(i%4)+.12*(i//4)),(-5.2,.13+.24*(i//4),z+.45+.26*(i%4)+.12*(i//4)),.12,OAK*q.uniform(.9,1.2),q,(9,6)[lod],2,1,lin('#b99b6c')).at(z=-.9))
        M+=[barrel((2.2,0,z+.75),lod=lod),barrel((2.95,0,z+.55),.28,.75,lod)]
        for i,x in enumerate((-3.6,-2.7,3.9,4.8)):
            c=lin(('#8e3a2a','#c4a767','#3b3a38','#9a7a3e')[i]);zz=wd(x)+.16;M.append(tg(lathe([(.0,.14),(.12,.12),(.13,.05),(.42,.0),(.44,-.02)],(18,10)[lod],c,'plank',cap=False).xf(trs((x,1.55,zz),0,math.pi/2)),'plank'));M.append(tg(blob((x,1.55,zz+.09),(.10,.10,.08),IRON*2.4,10,6),'plain'))
    return grime(bake(J(M),2.4,(24,16,10)[lod])),Mesh()
_ST={}
def statue(pose,h,col,tris,k=0):
    """stone figure from the game's own people: draped, no paint"""
    key=(pose,tris,k%2>0)
    if key not in _ST:
        import os
        for p in('/home/claude/mh',os.path.join(os.path.dirname(os.path.abspath(__file__)),'people')):
            if p not in sys.path:sys.path.append(p)
        import folk
        P=(folk.woman if key[2] else folk.man)(**({} if key[2] else dict(mantle=0)),hem=.30);X_=(1,0,0);Z_=(0,0,1);R=dict(folk.STAND)
        if pose=='arm':R.update(upperarmR=folk.rot(X_,-95)@folk.rot(Z_,-15),forearmR=folk.rot(X_,-25),upperarmL=folk.rot(X_,-20))
        if pose=='walk':R=folk.WALK(.8)
        if pose=='kneel':R.update(thighL=folk.rot(X_,-88),shinL=folk.rot(X_,96),thighR=folk.rot(X_,-8),shinR=folk.rot(X_,100),spine=folk.rot(X_,14))
        P.parts=[q for q in P.parts if len(q[0].t)<20000 and not(len(q[0].t) in(12600,7800,712,140))];m=P.posed(R);v,t=decimate(m.v,m.t,tris*4);v,t=np.array(v),np.array(t);v[:,1]-=v[:,1].min();v/=v[:,1].max();v,t=decimate(v,t,tris);_ST[key]=(np.array(v),np.array(t))
    v,t=_ST[key];return tg(Mesh(v*h,t,col),'marble')
def palmette(h,col,lod):
    """carved leaf fan for roof corners"""
    M=[tg(lathe([(.24*h,0),(.20*h,.10*h),(.10*h,.16*h)],(10,6,4)[lod],col,'marble'),'marble')];n=(7,5,3)[lod]
    for i in range(n):
        a=(i/(n-1)-.5)*2.1;L=h*(.92-.34*abs(a)/1.05);d=np.array([math.sin(a),math.cos(a),0]);p=np.array([[0,.12*h,0]+d*L*u+V(0,0,.10*h*u*u) for u in(0,.35,.7,1)]);M.append(tg(tube(p,np.array([.035,.075,.085,.02])*h,col,(7,5,3)[lod],True,.6),'marble'))
    return J(M)
# ------------------------------------------------------------------ Classical: Aureline temple
def aureline_temple(lod):
    """six by nine columns on three steps, plain Doric order, tiled roof"""
    M=[];nx,nz=6,9;d=.92;pit=2.35;W=pit*(nx-1)/2;D=pit*(nz-1)/2;hs=.36;H0=hs*3;hc=5.2;c=MARB;n=(24,14,8)[lod]
    for i in range(3):e=1.5-.42*i;M.append(block((-W-e,hs*i,-D-e),(W+e,hs*(i+1),D+e),c*(.90+.03*i),'marble',1.3,seed=i))
    prof=[(d/2*(1-.17*t**1.6+.03*math.sin(math.pi*t)),hc*t*.90) for t in np.linspace(0,1,(9,5,2)[lod])];top=prof[-1][0];cap=[(top*1.02,hc*.905),(top*1.03,hc*.915),(top*1.22,hc*.935),(d*.66,hc*.962)]
    shaft=lathe(prof,(60,20,8)[lod],c,'marble',flute=(20,0,0)[lod],fd=.13,cap=False);cp=J([lathe(cap,n,c*1.02,'marble',cap=True),block((-d*.70,hc*.96,-d*.70),(d*.70,hc,d*.70),c*1.02,'marble',2,bottom=True)]);col=J([shaft,cp]);pos=[(pit*i-W,pit*j-D) for i in range(nx) for j in range(nz) if i in(0,nx-1) or j in(0,nz-1)]
    for k,(x,z) in enumerate(pos):m=col.at(x,H0,z,ry=k*1.7 if lod<2 else 0) if 0 else col.at(x,H0,z);m.uv=m.uv+k*.37;m.c=m.c*(.94+.10*((k*7)%5)/5);M.append(m)
    # beam, frieze with triglyphs, cornice
    y=H0+hc;o=d*.52;M.append(block((-W-o,y,-D-o),(W+o,y+.62,D+o),c*.99,'marble',1.6,seed=4));M.append(block((-W-o-.05,y+.62,-D-o-.05),(W+o+.05,y+.72,D+o+.05),c,'marble',3));M.append(block((-W-o+.03,y+.72,-D-o+.03),(W+o-.03,y+1.40,D+o-.03),c*.93,'marble',1.6,seed=6));co=.50;M.append(block((-W-o-co,y+1.40,-D-o-co),(W+o+co,y+1.62,D+o+co),c*1.02,'marble',1.6,seed=8));und=pane((-W-o-co,y+1.40,-D-o-co),(W+o+co,y+1.40,-D-o-co),(W+o+co,y+1.40,D+o+co),(-W-o-co,y+1.40,D+o+co),c*.8,'marble',2);M.append(und)
    if lod<2:
        tri=J([bar((x,0,0),(x,.66,0),.14,.10,c*1.02,'marble',(0,0,1),.3) for x in(-.17,0,.17)]);step=pit/2
        for s in(1,-1):
            for i in range(2*(nx-1)+1):M.append(tri.at(-W+step*i,y+.73,s*(D+o),0 if s>0 else math.pi))
            for j in range(2*(nz-1)+1):M.append(tri.at(s*(W+o),y+.73,-D+step*j,s*math.pi/2))
    # pediments and roof
    y2=y+1.62;ew=W+o+co;ez=D+o+co;pk=y2+ew*.30
    for s in(1,-1):
        T_=Mesh([(-ew*s*.97,y2,s*(D+o)),(ew*s*.97,y2,s*(D+o)),(0,pk-.12,s*(D+o))],[(0,1,2)],c*.95);T_.uv=np.array([(0,0),(2*ew,0),(ew,2.2)])+.01;M.append(tg(T_,'marble'))
        for t in(1,-1):M.append(bar((t*(ew+.05),y2+.03,s*(ez-.35)),(0,pk+.04,s*(ez-.35)),.76,.34,c*1.02,'marble',(0,1,0)))
        if lod<2:
            for x,h,p_,ry in((-3.75,.60,'kneel',.9),(-2.5,1.02,'walk',1.0),(-1.25,1.36,'arm',.6),(0,1.72,'stand',0),(1.25,1.36,'arm',-.6),(2.5,1.02,'walk',-1.0),(3.75,.60,'kneel',-.9)):M.append(statue(p_,h,c*1.02,(500,160)[lod],k=x).at(x,y2,s*(D+o+.22),ry if s>0 else math.pi-ry))
        for t in(1,-1):M.append(palmette(.85,c*1.0,lod).at(t*(ew+.02),y2+.30,s*(ez-.30)))
        M.append(palmette(1.35,c*1.0,lod).at(0,pk+.26,s*(ez-.30)))
    for s in(1,-1):
        a,b=(s*(ew+.12),y2+.12,s*ez),(s*(ew+.12),y2+.12,-s*ez);m,_=slope(a,b,(0,pk+.16,-s*ez),(0,pk+.16,s*ez),.14,lin('#ad806a'),'tile',nu=(16,8,3)[lod],nv=(5,3,1)[lod],edge=TERRA*.8,seed=11);M.append(m)
    M.append(ridgecap((0,pk+.20,-ez),(0,pk+.20,ez),.17,TERRA*1.05,lod))
    # inner room with tall doors
    cw,cz=W-pit*.98,D-pit*1.05
    for a,b in ring4(-cw,cw,-cz,cz):M.append(wall(a,b,H0,y+.1,c*1.12,'ashlar',[(cw,1.15,H0,H0+3.9)] if a[1]>0 and b[1]>0 else [],.4,seed=13,step=1.2))
    M.append(oakdoor((0,H0,cz-.3),2.2,3.85,0,lin('#7a5a2f'),lod,2));M.append(pane((-W,y-.01,-D),(W,y-.01,-D),(W,y-.01,D),(-W,y-.01,D),OLDOAK*.5,'plank',2))
    M+=[block((-1.1,H0*2/3-.0,D+1.35),(1.1,H0*2/3+.12,D+2.1),c*.8,'marble')] if 0 else []
    if lod<2:
        z=D+4.1;M+=[block((-.95,0,z-.6),(.95,.22,z+.6),c*.9,'marble'),block((-.75,.22,z-.45),(.75,1.05,z+.45),c*.95,'marble'),block((-.9,1.05,z-.58),(.9,1.22,z+.58),c,'marble')];M+=[jar((x,H0,D+.55),.95,lod=lod) for x in(-1.55,1.55)]
    return grime(bake(J(M),3.0,(24,14,8)[lod]),.8,.18),Mesh()
# ------------------------------------------------------------------ Medieval: jettied town house
def town_house(lod,seed=3,w=5.4,d=7.2,shop=True):
    """stone ground floor with a shop front, two jettied timber floors, steep tiled roof, chimney"""
    q=R_(seed);M=[];x=w/2;z=d/2;h0=2.75;h1=2.45;h2=2.35;j=.42;fr=OLDOAK*.9;pl=LIME*1.02
    H=[(1.35,.62,0,2.15),(3.75,1.05,.95,2.2)] if shop else [(w/2,.62,0,2.15)]
    for i,(a,b) in enumerate(ring4(-x,x,-z,z)):M.append(wall(a,b,0,h0,STN,'rubble',H if i==0 else ([(d*.5,.4,1.1,2.1)] if i in(1,3) else [(w/2,.55,0,2.0)]),.35,seed=seed+i))
    M.append(oakdoor((-x+1.35,0,z-.22),1.2,2.12,0,lin('#6d4a30'),lod,1))
    if shop:
        cx=-x+3.75;M+=[bar((cx-1.25,.92,z+.22),(cx+1.25,.92,z+.22),.62,.09,OAK,'plank',(0,1,0))]+[bar((cx+s*1.0,.05,z+.1),(cx+s*1.0,.88,z+.42),.1,.1,fr) for s in(-1,1)];m,_=slope((cx-1.35,2.18,z+1.05),(cx+1.35,2.18,z+1.05),(cx+1.35,2.62,z+.02),(cx-1.35,2.62,z+.02),.05,OAK,'plank',nu=2,nv=1);M.append(m)
        if lod<2:M+=[bar((cx+s*1.2,2.0,z+.05),(cx+s*1.2,2.2,z+.9),.07,.07,fr) for s in(-1,1)]+[tg(blob((cx+a,1.04,z+.25+b),(.15,.055,.085),lin('#9a7a52')*q.uniform(.85,1.15),8,5),'daub') for a,b in((-.85,0),(-.6,.12),(-.5,-.1),(-.25,.05),(.3,0),(.55,.1),(.8,-.05))]
    if lod<2:M+=[bar((s*(x+.02),0,zz),(s*(x+.02),h0,zz),.3,.12,STN*1.05,'ashlar',(1,0,0)) for s in(-1,1) for zz in(-z+.15,z-.15)]
    def storey(y,h,x0,x1,z0,z1,k):
        O=[];faces=ring4(x0,x1,z0,z1)
        for i,(a,b) in enumerate(faces):
            L=math.dist(a,b);nb=max(3,int(round(L/(1.15 if i%2==0 else 1.55))));bays=L/nb;wn=[bays*(m_+.5) for m_ in range(nb) if (i==0 and (nb%2==0 or m_!=nb//2 or True) and m_%2==(0 if nb%2 else 1)) or (i in(1,3) and m_ in(1,nb-2))];ho=[(c,min(.36,bays*.36),y+.78,y+h-.50) for c in wn];O.append(wall(a,b,y,y+h,pl*q.uniform(.94,1.04),'plaster',ho,.16,seed=seed+k*5+i,step=.9))
            A=V(a[0],0,a[1]);D_=unit(V(b[0],0,b[1])-A);N_=np.cross(D_,V(0,1,0));P=lambda s,yy,o=.035:A+D_*s+V(0,yy,0)+N_*o;tb=.17
            for m_ in range(nb+1):O.append(bar(P(min(max(m_*bays,.09),L-.09),y),P(min(max(m_*bays,.09),L-.09),y+h),tb,.10,fr*q.uniform(.85,1.2),'wood',N_))
            for yy in(y+.09,y+h-.09)+((y+.72,) if lod<2 else ()):O.append(bar(P(0,yy),P(L,yy),.10,tb,fr*q.uniform(.9,1.15),'wood',(0,1,0)))
            if lod<2:
                for m_ in range(nb):
                    c=bays*(m_+.5)
                    if any(abs(c-u)<.1 for u in wn):
                        O.append(bar(P(c-bays/2,y+h-.46),P(c+bays/2,y+h-.46),.10,.12,fr,'wood',(0,1,0)))
                        if lod==0:hw_=min(.36,bays*.36);O+=[bar(P(c,y+.78,-.08),P(c,y+h-.5,-.08),.045,.045,fr),bar(P(c-hw_,y+h*.5+.05,-.08),P(c+hw_,y+h*.5+.05,-.08),.045,.045,fr)]
                        if i==0 and lod==0:
                            ang=math.atan2(N_[0],N_[2]);O.append(shutters(tuple(P(c,y+.80,.03)),min(.36,bays*.36)*2,h-1.34,ang,lin(('#5c6b5a','#7a3e2e','#6d5a3a')[seed%3]),lod))
                    elif (m_+i)%2==0:O.append(bar(P(c-bays*.42,y+.80),P(c+bays*.42,y+h-.2),.10,.13,fr,'wood',N_))
                    else:O.append(bar(P(c+bays*.42,y+.80),P(c-bays*.42,y+h-.2),.10,.13,fr,'wood',N_))
        return O
    y=h0;x0,x1,z1=-x-.1,x+.1,z+j
    if lod<2:M+=[bar((xx,y+.02,z-.6),(xx,y+.02,z1+.12),.17,.2,fr) for xx in np.linspace(-x+.1,x-.1,6)]
    M.append(pane((x0,y,z1),(x0,y,-z),(x1,y,-z),(x1,y,z1),fr*.7,'plank',1.2));M+=storey(y+.10,h1,x0,x1,-z,z1,1);y+=.10+h1;z2=z1+j
    if lod<2:M+=[bar((xx,y+.02,z1-.6),(xx,y+.02,z2+.12),.17,.2,fr) for xx in np.linspace(-x+.1,x-.1,6)]
    M.append(pane((x0,y,z2),(x0,y,z1-.3),(x1,y,z1-.3),(x1,y,z2),fr*.7,'plank',1.2));M+=storey(y+.10,h2,x0,x1,-z,z2,2);y+=.10+h2
    # gable faces the street
    pk=y+3.9;ov=.45
    for zz,s in((z2,1),(-z,-1)):
        T_=Mesh([(s*x0,y,zz),(s*x1,y,zz),(0,pk-.1,zz)],[(0,1,2)],pl);T_.uv=np.array([(0,0),(w,0),(w/2,3.8)])+.01;M.append(tg(T_,'plaster'))
        if lod<2:
            M+=[bar((0,y,zz+s*.04),(0,pk-.3,zz+s*.04),.17,.1,fr,'wood',(0,0,1))]+[bar((t*x1*.5,y,zz+s*.04),(t*x1*.5,y+(pk-y)*.47,zz+s*.04),.15,.1,fr,'wood',(0,0,1)) for t in(-1,1)]+[bar((-x1*.53,y+(pk-y)*.45,zz+s*.05),(x1*.53,y+(pk-y)*.45,zz+s*.05),.1,.16,fr),bar((x0,y+.08,zz+s*.05),(x1,y+.08,zz+s*.05),.12,.2,fr)];M+=[pane((-.32,y+.55,zz+s*.07),(.32,y+.55,zz+s*.07),(.32,y+1.35,zz+s*.07),(-.32,y+1.35,zz+s*.07),(.012,.01,.008),'plain',2,flip=s<0)] if 0 else []
        for t in(1,-1):M.append(bar((t*(x1+ov),y-.42,zz+s*(ov-.03)),(0,pk+.02,zz+s*(ov-.03)),.08,.30,fr*1.05,'wood',(0,1,0)))
    for s in(1,-1):
        zf,zb=z2+ov,-z-ov;a,b=(s*(x1+ov),y-.40,zf if s>0 else zb),(s*(x1+ov),y-.40,zb if s>0 else zf);m,_=slope(a,b,(0,pk+.05,b[2]),(0,pk+.05,a[2]),.13,lin('#98705a')*q.uniform(.9,1.1),'tile',sag=.10,nu=(12,6,2)[lod],nv=(5,3,1)[lod],edge=TERRA*.7,seed=seed);mo=np.clip(noise(m.v,.7,seed)*1.6-.55,0,1);m.c=mix(m.c,SOD*.9,mo*.5);M.append(m)
    M.append(ridgecap((0,pk+.10,-z-ov),(0,pk+.10,z2+ov),.15,TERRA*.95,lod));cx,cz=x*.45,-z*.35;M+=[block((cx-.45,y+.6,cz-.40),(cx+.45,pk+1.1,cz+.40),lin('#94705e'),'brick',.6),block((cx-.54,pk+1.1,cz-.49),(cx+.54,pk+1.28,cz+.49),lin('#836455'),'brick',.6)]+[lathe([(.15,0),(.13,.42),(.16,.45),(.16,.5)],(10,7,4)[lod],TERRA,'daub',(cx+t*.22,pk+1.28,cz)) for t in(-1,1)]
    if lod<2:M+=[barrel((x+.45,0,z-.6),lod=lod),block((-x-.05,0,z+.02),(-x+2.2,.16,z+.5),STN*.9,'ashlar',.8),bar((x+.1,4.1,z1+.05),(x+.1,4.1,z1+1.0),.05,.05,IRON*2,'plain')];M.append(tg(J([bar((x+.1,3.35,z1+.62),(x+.1,3.98,z1+.62),.62,.05,lin('#6b4a2a'),'plank',(1,0,0)),tg(tube([(x+.1,3.42,z1+.62),(x+.1,3.9,z1+.62)],[.13,.05],lin('#c69a48'),8),'plain')]),'plank'))
    return grime(bake(J(M),1.9,(24,14,8)[lod])),Mesh()
ALLB=dict(skoldar_hall=skoldar_hall,aureline_temple=aureline_temple,town_house=town_house)
