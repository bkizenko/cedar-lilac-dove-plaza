"""Stone Age village set. Metres, +Y up, origin on the ground at the footprint centre, entrance faces +Z.
Every builder takes lod 0..2 and returns (solid mesh, double-sided foliage mesh)."""
from farm import *
HIDE=[lin(x) for x in('#5a5044','#4b4237','#665b4d','#40382f','#564d42','#776c5e')]
BONE=lin('#d8ccb0');THATCH=lin('#8a7a5a');OLDTH=lin('#6b604d');MUD=lin('#8f8573');SOOT=lin('#1d1712');STONE=lin('#8a867c');ROPE=lin('#a3895c');EARTH=lin('#6a5238')
TAU=2*math.pi
def mark(m,tag):m.k=np.full(len(m.v),TAGS.index(tag));return m
def sheet(P,C,ref):
    """grid (n,m,3) to a mesh whose faces look along ref (3,) or (n,m,3)"""
    n,m=P.shape[:2];i=np.arange((n-1)*m).reshape(n-1,m)[:,:-1].reshape(-1);t=np.concatenate([np.stack([i,i+1,i+m],1),np.stack([i+1,i+m+1,i+m],1)]);V=P.reshape(-1,3);M=Mesh(V,t,np.broadcast_to(C,P.shape).reshape(-1,3));R=np.broadcast_to(ref,P.shape).reshape(-1,3)
    return M if (M.n*R).sum()>0 else Mesh(V,t[:,::-1],M.c)
def courses(f,rows,n,col,rng,thick=.13,rag=.05,lap=1.4,vary=.2,under=None,mask=None,sub=2,tag='hide'):
    """overlapping courses of bundles (thatch, reeds, brush, hides) on surface f(u,v), v 0 at the eave. mask(u,v) False leaves a gap."""
    V=[];C=[];T=[];UV=[];e=1e-3
    def nor(u,v):
        a=np.array(f(u+e,v))-f(u-e,v);b=np.array(f(u,min(1,v+e)))-f(u,max(0,v-e));return unit(np.cross(a,b))
    s=None
    for i in range(rows):
        va=i/rows;vb=min(1,(i+lap)/rows);tone=rng.uniform(.9,1.1)
        for k in range(n):
            u0=(k+(i%2)*.5)/n;u1=u0+1/n
            if mask and not mask((u0+u1)/2%1,va):continue
            c=np.asarray(col[rng.integers(len(col))] if isinstance(col,list) else col)*rng.uniform(1-vary,1+vary)*tone;o=len(V);h=thick*rng.uniform(.8,1.2);ou,ov=rng.uniform(0,9,2);wd=np.linalg.norm(np.array(f(u1,va))-f(u0,va));hg=np.linalg.norm(np.array(f(u0,vb))-f(u0,va))
            for j in range(sub+1):
                u=u0+(u1-u0)*j/sub;vv=np.clip(va+rng.uniform(-rag,rag),-.08,1);nn=nor(u,(va+vb)/2)
                if s is None:s=1 if nn[1]>-.05 else -1
                nn=nn*s;p=np.array(f(u,vv));q=np.array(f(u,vb));V+=[p+nn*h,q+nn*h*.45,p+nn*.01];C+=[c*1.12,c*.8,c*.4];UV+=[(ou+wd*j/sub,ov),(ou+wd*j/sub,ov+hg),(ou+wd*j/sub,ov-.05)]
            for j in range(sub):
                a=o+j*3;T+=[(a,a+3,a+1),(a+1,a+3,a+4),(a,a+2,a+3),(a+3,a+2,a+5)]
    UV=np.array(UV)
    m=Mesh(V,T,C,uv=UV);m.k[:]=TAGS.index(tag);g=np.array([nor(.3,.5)*s]);mid=np.linalg.norm(m.v-f(.3,.5),axis=1).argmin()
    if m.n[mid]@g[0]<0:m=Mesh(V,np.array(T)[:,::-1],C,uv=UV);m.k[:]=TAGS.index(tag)
    return m
def facing(m,n):
    """turn a leaf so its front looks along n, and light it with the surface it lies on"""
    a,b,c=(m.v[m.t[:,i]] for i in range(3))
    if (np.cross(b-a,c-a)@n).sum()<0:m.t=m.t[:,::-1]
    m.n=np.repeat(unit(n)[None],len(m.v),0);return m
@tagged('thatch')
def thatch(f,rows,n,rng,lod,thick=.15,closed=False,tone=1.):
    """combed straw: a continuous skin with soft ledges, streaks running down the slope and a thick cut eave. Returns (mesh, loose straw)"""
    e=1e-3;us=np.linspace(0,1,n+1);prof=[(-.012,-.02,.30),(0,.55,.75),(0,1.,1.0)]
    for i in range(rows):
        b=(i+1)/rows
        if i<rows-1:prof+=[((i+.5)/rows,.72,1.0),(b-.02,.50,.80),(b,.80,1.10)]
        else:prof+=[((i+.5)/rows,.7,1.),(1,.45,.9)]
    if lod==2:prof=[prof[0],prof[2],prof[-1]]
    def nor(u,v):
        a=np.array(f(u+e,v))-f(u-e,v);b=np.array(f(u,min(1,v+e)))-f(u,max(0,v-e));return unit(np.cross(a,b))
    s0=1 if nor(.3,.5)[1]>0 else -1;m=len(prof);A=np.zeros((n+1,m,3));C=np.zeros((n+1,m,3));N=np.zeros((n+1,m,3));st=rng.uniform(.70,1.20,n+1);tw=rng.uniform(0,1,n+1);rg=rng.uniform(-1,1,(n+1,m))
    if closed:st[-1]=st[0];tw[-1]=tw[0];rg[-1]=rg[0]
    for i,u in enumerate(us):
        for j,(v,h,k) in enumerate(prof):
            vv=v+(.012*rg[i,j] if 0<j<m-1 else 0);nn=nor(u%1 if closed else u,min(max(vv,.01),.99))*s0;A[i,j]=np.array(f(u%1 if closed else u,vv))+nn*(thick*h*(1+.10*rg[i,j]));N[i,j]=nn;C[i,j]=mix(THATCH,OLDTH,tw[i]*.8)*(1+(st[i]-1)*(1 if j%3 else .6))*k*tone
    M=sheet(A,C,N);M.n=unit(.75*M.n+.25*N.reshape(-1,3));F=[];gl=np.linalg.norm(np.diff(A[:,1],axis=0),axis=1).sum();gl=max(1.5,round(gl/1.5)*1.5) if closed else gl;sl=np.concatenate([np.zeros((n+1,1)),np.cumsum(np.linalg.norm(np.diff(A,axis=1),axis=2),1)],1);M.uv=np.stack([np.repeat(us[:,None]*gl,m,1),sl],-1).reshape(-1,2)
    for _ in range(int((n*3.2,n*.7,0)[lod])):
        i=rng.integers(0,n);b=rng.integers(0,rows)/rows;u=(us[i]+rng.random()/n)%1;nn=nor(u,min(.98,b+.02))*s0;p=np.array(f(u,min(1,b+.05)))+nn*thick*.95;q=np.array(f(u,b))+nn*thick*(1.02 if b else .9);d=unit(q-p);L=rng.uniform(.10,.20);c=mix(THATCH,OLDTH,rng.random())*rng.uniform(.85,1.3);w=.016*(1+lod*1.5);F.append(facing(ribbon([q-d*L*.6,q+nn*.012,q+d*L*.45-[0,.02,0]],[w,w,w*.4],c),nn))
    return M,join(F)
def cone(r0,y0,r1,y1,bulge=0,wob=0,cx=0,cz=0,sq=1.):
    def f(u,v):
        a=TAU*u;r=r0+(r1-r0)*v+bulge*math.sin(math.pi*v)+wob*math.sin(a*3+1)*(1-v);return np.array([cx+r*math.cos(a),y0+(y1-y0)*v,cz+r*math.sin(a)*sq])
    return f
@tagged('rock')
def rock(c,r,rng,col=STONE,seg=7,flat=.7):
    m=blob((0,0,0),(r,r*flat,r*rng.uniform(.75,1.1)),col*rng.uniform(.75,1.2),seg,max(3,seg-2));m.v=m.v*(1+.28*noise(m.v/r,1.3,int(rng.integers(99))))[:,None];m=Mesh(m.v,m.t,m.c).crease(30);m.c=m.c*(1+.18*noise(m.v,14,5))[:,None]*np.clip(.8+.35*m.n[:,1:2],.5,1.2);return m.at(*c,ry=rng.uniform(0,6))
def basket(c,r,h,rng,lod,fill=None):
    u=np.linspace(0,1,(6,4,3)[lod]);sd=(10,7,5)[lod];col=ROPE*rng.uniform(.8,1.15);rr=r*(.78+.3*np.sin(u*2.0));m=tube(np.stack([0*u,h*u,0*u],1),rr,col,sd,True);m.c=m.c*(np.where((np.round(m.v[:,1]/h*(len(u)-1))%2)>0,.78,1.1))[:,None];P=[m]
    if fill is not None:P.append(blob((0,h*.96,0),(rr[-1]*.88,h*.16,rr[-1]*.88),fill,sd,4))
    return join(P).at(*c)
def lash(p,r,rng,lod):return tube([np.array(p)-[0,.035,0],p,np.array(p)+[0,.035,0]],[r,r*1.12,r],ROPE*rng.uniform(.8,1.1),(7,5,3)[lod],False) if lod<2 else Mesh()
def skull(c,k,ry,lod,horn=.0):
    P=[blob((0,0,0),(.075,.065,.10),BONE,(8,6,4)[lod],(6,4,3)[lod]),blob((0,-.035,.11),(.045,.04,.09),BONE*.95,(6,5,4)[lod],(4,3,3)[lod])]
    if lod<2:
        for s in(-1,1):P.append(blob((s*.045,.0,.075),(.02,.02,.02),SOOT,5,3))
    if horn:
        for s in(-1,1):P.append(tube([(s*.05,.04,-.02),(s*(.10+horn*.5),.07,-.03),(s*(.10+horn),.07+horn*.55,.02)],[.024,.018,.004],lin('#4b3f30'),(6,4,3)[lod],False))
    return join(P).at(*c,ry=ry,k=k)
def curtain(w,h,z,rng,lod,open_=.35):
    """hide door flap pulled to one side"""
    n=(9,5,3)[lod];V=np.zeros((n,3,3));
    for i,x in enumerate(np.linspace(-w/2,w/2*(1-2*open_),n)):
        for j,y in enumerate((h,h*.45,.06)):V[i,j]=(x,y,z+.035*math.sin(i*1.7)+.02*j)
    return mark(sheet(V,HIDE[1]*.95,(0,0,1)),'hide')
def door(w,h,z,rng,lod,flap=True):
    sd=(7,5,3)[lod];P=[box((-w/2,0,z-.10),(w/2,h,z-.06),SOOT)]
    for s in(-1,1):P.append(log((s*w/2,-.05,z),(s*w/2,h+.06,z),.055,WOOD*.9,rng,sd,2,.95,CUT))
    P.append(log((-w/2-.12,h+.03,z+.02),(w/2+.12,h+.05,z+.02),.055,WOOD,rng,sd,2,.95,CUT))
    return join(P),(curtain(w*.95,h,z-.02,rng,lod) if flap else Mesh())
# ---------------------------------------------------------------- homes
def hide_tent(lod,r=1.75,h=2.75,seed=3,store=False):
    q=G(seed);P=[];F=[];n=(12,9,7)[lod];pol=(12,9,6)[lod];sd=(6,5,3)[lod]
    def f(u,v):
        a=TAU*u;s=abs(math.sin(a*pol/2));rr=(r*(1-v)+.13*v)*(1-.055*s*(1-v))-.10*math.sin(math.pi*v);rr+=.05*(1-v)*math.sin(a*5+v*9)*math.sin(v*11+a*2);return np.array([rr*math.cos(a),h*.90*v,rr*math.sin(a)])
    gap=lambda u,v:not(abs(u-.25)<.055 and v<.50)
    P.append(courses(f,(4,3,2)[lod],n,HIDE,q,.012,.022,1.14,.07,mask=gap,sub=(5,3,2)[lod]))
    inner=np.array([[f(u,v)*[.93,1,.93] for v in np.linspace(0,1,5)] for u in np.linspace(0,1,n+1)]);P.append(sheet(inner,SOOT,inner*[1,0,1]))
    for k in range(pol):
        a=TAU*(k+.5*0)/pol;b=a+math.pi+q.uniform(-.25,.25);P.append(log((r*.99*math.cos(a),-.05,r*.99*math.sin(a)),(.30*math.cos(b),h*q.uniform(1.05,1.17),.30*math.sin(b)),.032,WOOD*q.uniform(.85,1.2),q,sd,(3,2,2)[lod],.6,CUT))
    if lod<2:
        for k in range((17,9)[lod]):
            a=TAU*k/(17,9)[lod]
            if abs((a/TAU)-.25)>.06:P.append(rock(((r+.08)*math.cos(a),.05,(r+.08)*math.sin(a)),q.uniform(.09,.15),q,seg=(7,5)[lod]))
        a=TAU*.25;c=np.array([f(.25+s*.055,v)*1.02 for v in np.linspace(0,.5,4) for s in(-1,1)]).reshape(4,2,3)
        fl=np.array([[f(.305,v)*[1.03,1,1.03]+np.array([-.02,0,.04]),f(.35,v)*[1.03,1,1.03]+np.array([-.05,0,.16*(1-v)])] for v in np.linspace(.03,.5,4)]);F.append(mark(sheet(fl,HIDE[2],(0,0,1)),'hide'))
        P.append(lash((0,h*.93,0),.15,q,lod))
    if store and lod<2:
        for x,z,rr in((-.9,1.75,.2),(-1.25,1.4,.17),(.85,1.8,.23)):P.append(basket((x,0,z),rr,.34,q,lod,lin('#7a3b2c') if x<0 else lin('#b99b55')))
    return join(P),join(F)
def brush_hut(lod):
    q=G(11);P=[];F=[];r=1.45;h=1.95;leaf=[lin(x) for x in('#6f7048','#857c50','#5f6340','#8b7d58','#776a4a')]
    def f(u,v):a=TAU*u;c=math.cos(v*math.pi/2*.97);return np.array([r*c**.8*math.cos(a),h*math.sin(v*math.pi/2*.97),r*c**.8*math.sin(a)])
    gap=lambda u,v:not(abs(u-.25)<.066 and v<.37)
    P.append(courses(f,(9,5,3)[lod],(52,20,9)[lod],leaf,q,.10,.05,1.8,.15,mask=gap,sub=(2,1,1)[lod],tag='thatch'))
    inn=np.array([[f(u,v)*.93 for v in np.linspace(0,1,6)] for u in np.linspace(0,1,(17,11,7)[lod])]);P.append(sheet(inn,SOOT*1.4,inn))
    for k in range((9,6,0)[lod]):
        a=TAU*(k+.3)/(9,6)[lod]
        if abs(a/TAU-.25)<.07:continue
        P.append(tube([f(a/TAU,v)*[1.09,1.05,1.09] for v in np.linspace(0,.96,(7,4)[lod])],.022,WOOD*q.uniform(.9,1.3),(5,3)[lod],False))
    e=[f(.25+.07*math.cos(t),.44*math.sin(t))*[1.08,1.03,1.08] for t in np.linspace(math.pi,0,(9,6,4)[lod])];P.append(tube(e,.045,WOOD,(6,5,3)[lod],False))
    for _ in range((150,40,0)[lod]):
        u,v=q.random(),q.random()**1.2*.9
        if not gap(u,v-.1):continue
        p=f(u,v)*1.10;d=unit(p*[1,.2,1]*.5+q.normal(size=3)*.7);F.append(facing(ribbon([p,p+d*.13,p+d*.24-[0,.03,0]],[.05*(1+lod),.045*(1+lod),0],leaf[q.integers(5)]*q.uniform(.8,1.3)),unit(p)))
    return join(P),join(F)
def bone_hut(lod):
    """cold-region hut: hides weighted by stacked mammoth jaws, tusk doorway"""
    q=G(21);P=[];r=1.9;h=2.05;sd=(8,6,4)[lod]
    def f(u,v):a=TAU*u;c=math.cos(v*math.pi/2*.98);return np.array([r*c**.75*math.cos(a),h*math.sin(v*math.pi/2*.98),r*c**.75*math.sin(a)])*(1-.02*abs(math.sin(a*6)))
    gap=lambda u,v:not(abs(u-.25)<.06 and v<.3);P.append(courses(f,(4,3,2)[lod],(11,9,7)[lod],HIDE,q,.014,.028,1.16,.07,mask=gap,sub=(6,3,2)[lod]))
    inn=np.array([[f(u,v)*.94 for v in np.linspace(0,1,6)] for u in np.linspace(0,1,(17,11,7)[lod])]);P.append(sheet(inn,SOOT*1.4,inn))
    n=(24,14,8)[lod]
    for k in range(n):
        a=TAU*(k+.5)/n
        if abs(a/TAU-.25)<.075:continue
        for lay in range((3,2,1)[lod]):
            b=a+lay*.13;rr=r+.13-.11*lay;y=.10+.27*lay;t=np.linspace(-1,1,(7,5,3)[lod]);J=np.stack([.34*t,.20*(1-t*t)**.5*0+.18*np.abs(t)**1.6,.0*t],1)
            m=tube(J,.075*(1-.45*np.abs(t)**2),BONE*q.uniform(.72,1.02),(6,5,3)[lod],True);P.append(m.at(rr*math.cos(b),y,rr*math.sin(b),ry=-b+math.pi/2+q.normal(0,.1),rx=.25))
    for s in(-1,1):
        u=np.linspace(0,1,(10,6,4)[lod]);p=np.stack([s*(.62+.22*np.sin(u*math.pi)-.60*u**2),1.95*u**.85,r+.12+.30*np.sin(u*math.pi)],1);P.append(tube(p,.092*(1-.72*u)+.008,mix(BONE*.8,BONE*1.08,u),sd,True))
    for k in range((7,4,0)[lod]):
        a=k*2.4;p=f(a/TAU%1,.80)*1.04;d=np.array([math.cos(a+1.4),0,math.sin(a+1.4)]);P.append(tube([p-d*.45-[0,.12,0],p+[0,.05,0],p+d*.45-[0,.12,0]],[.055,.036,.055],BONE*q.uniform(.75,1),(6,4)[lod],True))
    return join(P),Mesh()
def round_hut(lod):
    """woven wall with mud plaster worn off in places, deep thatch cone"""
    q=G(33);P=[];F=[];r=2.05;wh=1.45;n=(48,24,12)[lod];m=(7,4,2)[lod];U=np.linspace(0,TAU,n+1);Y=np.linspace(-.05,wh,m);A=np.zeros((n+1,m,3));C=np.zeros((n+1,m,3))
    for i,a in enumerate(U):
        for j,y in enumerate(Y):
            d=r+.03*noise(np.array([math.cos(a)*2,y*2,math.sin(a)*2]),1.4,4);A[i,j]=(d*math.cos(a),y,d*math.sin(a));C[i,j]=MUD*(.62+.38*min(1,y/.5))*(1+.14*noise(A[i,j],2.6,2))*(1+.10*noise(A[i,j],9,3))
    W=sheet(A,C,A*[1,0,1]);W.uv=np.stack([np.repeat(U[:,None]*2.1,m,1),np.repeat(Y[None],n+1,0)],-1).reshape(-1,2);P.append(mark(W,'daub'))
    if lod<2: # worn patches show the weave
        for a0,y0,w,hh in((.55,.30,.30,.42),(2.75,.75,.26,.36),(4.1,.22,.42,.32),(5.4,.8,.25,.3)):
            R=r+.035;P.append(sheet(np.array([[(R*math.cos(a0+x*w),y0+hh*y*(1 if abs(x)<.6 else .6),R*math.sin(a0+x*w)) for y in(-.5,0,.5)] for x in(-1,-.5,0,.5,1)]),EARTH*.55,np.array([math.cos(a0),0,math.sin(a0)])))
            for j in range((6,3)[lod]):y=y0-hh/2+hh*(j+.5)/(6,3)[lod];P.append(tube([((R+.018*(-1)**(i+j))*math.cos(a0+x*w),y,(R+.018*(-1)**(i+j))*math.sin(a0+x*w)) for i,x in enumerate(np.linspace(-.92,.92,7))],.017,WOOD*q.uniform(.9,1.35),(4,3)[lod],False))
    T,S=thatch(cone(2.72,1.12,.10,3.55,.10,.03),(5,3,1)[lod],(120,44,16)[lod],q,lod,.17,True);P.append(T);F.append(S)
    un=np.array([[(R*math.cos(a),y,R*math.sin(a)) for R,y in((2.62,1.16),(1.9,1.72))] for a in U]);P.append(sheet(un,SOOT*2.2,(0,-1,0)))
    P.append(tube([(0,3.42,0),(0,3.62,0),(0,3.80,0)],[.20,.15,.05],OLDTH,(9,6,4)[lod],True));P.append(lash((0,3.6,0),.165,q,lod))
    for k in range((14,8,0)[lod]):
        a=TAU*k/(14,8)[lod];P.append(log((1.8*math.cos(a),1.62,1.8*math.sin(a)),(2.60*math.cos(a),1.10,2.60*math.sin(a)),.032,WOOD*.9,q,(5,4)[lod],2,.9,CUT))
    d,fl=door(.84,1.36,r+.06,q,lod);P.append(d);F.append(fl)
    if lod<2:
        P.append(basket((1.05,0,2.35),.19,.32,q,lod,lin('#b99b55')));P.append(rock((-1.0,.08,2.4),.21,q));P.append(rock((-1.28,.06,2.2),.13,q))
        for i in range(5):P.append(log((-2.55,.07+.10*(i//3),-.45+.13*(i%3)+.06*(i//3)),(-1.98,.07+.10*(i//3),-.35+.13*(i%3)+.06*(i//3)),.05,WOOD*q.uniform(.9,1.2),q,(7,5)[lod],2,1,CUT).at(ry=-.35))
    return join(P),join(F)
def raised_store(lod):
    """grain store on posts, each post capped by a flat stone against rats"""
    q=G(45);P=[];F=[];sd=(8,6,4)[lod];w,d=1.15,.95
    for x in(-w,w):
        for z in(-d,d):P.append(log((x,-.1,z),(x,.82,z),.095,WOOD*.9,q,sd,2,.88,CUT));s=blob((x,.87,z),(.27,.055,.27),STONE*q.uniform(.85,1.1),(10,7,5)[lod],(4,3,3)[lod]);P.append(Mesh(s.v,s.t,s.c).crease(40))
    for z in(-d,d):P.append(log((-w-.28,.99,z),(w+.28,.99,z),.075,WOOD,q,sd,3 if lod<2 else 2,.95,CUT))
    for i in range((13,7,1)[lod]):
        if lod==2:P.append(box((-w-.2,1.06,-d-.2),(w+.2,1.12,d+.2),WOOD*1.2));break
        n=(13,7)[lod];x=-w-.18+(2*w+.36)*(i+.5)/n;P.append(box((x-.5*(2*w+.30)/n,1.06,-d-.22+q.normal(0,.03)),(x+.5*(2*w+.30)/n,1.105,d+.22+q.normal(0,.03)),mix(WOOD,CUT,.35)*q.uniform(.8,1.2)))
    H=1.12
    for sx,sz,ry,L in((-w,-d,0,2*w),(-w,d,0,2*w),(-w,d,math.pi/2,2*d),(w,d,math.pi/2,2*d)):
        k=rails('wattle',max(lod,1),int(50+sx*3+sz*7),L);k.v=k.v*[1,H,1];P.append(k.at(sx,1.10,sz,ry))
    for x in(-w,w):
        for z in(-d,d):P.append(log((x,1.05,z),(x,2.42,z),.06,WOOD,q,sd,2,.95,CUT))
    P.append(box((-w+.03,1.12,-d+.05),(w-.03,2.2,d-.05),EARTH*.35))
    ez=d+.48;top=3.35;ey=2.10;X=w+.42
    for s in(-1,1):
        T,S=thatch(lambda u,v,s=s:np.array([-X+2*X*u,ey+(top-ey)*v+.05*math.sin(v*math.pi),s*ez*(1-v)]),(4,3,1)[lod],(64,24,8)[lod],q,lod,.15);P.append(T);F.append(S)
    for s in(-1,1):
        V=[(s*(X-.30),2.12,-d),(s*(X-.30),2.12,d),(s*(X-.30),top-.06,0)];m=Mesh(V,[(0,1,2)],OLDTH*.6);m=m if m.n[0,0]*s>0 else Mesh(V,[(0,2,1)],OLDTH*.6);P.append(m)
        for a in(-1,1):P.append(log((s*(X-.05),ey-.05,a*(ez+.02)),(s*(X-.05),top+.24,-a*.14),.04,WOOD*1.05,q,(6,5,3)[lod],2,.9,CUT))
        V=np.array([[(-s*0-X,ey-.0,s*ez),(X,ey,s*ez)],[(-X,top-.08,0),(X,top-.08,0)]]);P.append(sheet(V,SOOT*2,(0,-1,-s*.2)))
    P.append(tube([(x,top+.09+.015*math.sin(x*4),0) for x in np.linspace(-X,X,(7,4,2)[lod])],.12,OLDTH*1.15,(8,5,4)[lod],True))
    P.append(box((-.32,1.18,d+.055),(.32,1.98,d+.09),mix(WOOD,CUT,.25)));P.append(log((-.34,1.58,d+.12),(.34,1.58,d+.12),.03,WOOD,q,(6,4,3)[lod],2,1,CUT))
    if lod<2:
        for s in(-1,1):P.append(log((s*.22,0,d+1.02),(s*.20,1.12,d+.24),.035,WOOD*1.1,q,6,2,.95,CUT))
        for i in range(4):t=(i+.6)/4.4;P.append(log((-.27,1.1*t,d+1.02-.78*t+.03),(.27,1.1*t,d+1.02-.78*t+.03),.022,WOOD*1.25,q,5,2,1,CUT))
        P.append(basket((.95,0,d+.75),.22,.36,q,lod,lin('#c9a64f')))
    return join(P),join(F)
# ---------------------------------------------------------------- work places
def aframe(x,h,s,q,lod,r=.036):return [log((x,-.05,-s),(x+.02,h+.12,.05),r,WOOD*q.uniform(.9,1.15),q,(6,5,3)[lod],2,.85,CUT),log((x,-.05,s),(x-.02,h+.12,-.05),r,WOOD*q.uniform(.9,1.15),q,(6,5,3)[lod],2,.85,CUT),lash((x,h,0),.075,q,lod)]
def food_rack(lod,kind='meat',fill=1.):
    q=G(61);P=[];F=[];L=1.25
    for x in(-L,L):P+=aframe(x,1.55,.46,q,lod)
    P.append(log((-L-.18,1.58,0),(L+.18,1.60,0),.034,WOOD*1.1,q,(6,5,3)[lod],3 if lod<2 else 2,.95,CUT))
    for s in(-1,1):P.append(log((-L-.1,1.02,s*.18),(L+.1,1.03,s*.18),.024,WOOD*1.2,q,(5,4,3)[lod],2,.95,CUT))
    rows=[(1.57,0,.52),(1.02,-.18,.36),(1.02,.18,.36)];n=(17,10,6)[lod]
    for y,z,ln in rows:
        for i in range(int(n*fill)):
            x=-L+.14+(2*L-.28)*(i+.5)/n+q.normal(0,.012);l=ln*q.uniform(.7,1.05);w=(.085 if lod==0 else .15 if lod==1 else .24)*q.uniform(.8,1.15)
            if kind=='meat':
                c=mix(lin('#6b4334'),lin('#432b24'),q.random());F.append(ribbon([(x,y-l*.75,z+.05),(x,y-l*.3,z+.045),(x,y+.035,z),(x,y-l*.4,z-.045),(x,y-l*.7,z-.05)],[w*.55,w,w*.8,w,w*.5],c,side=(1,0,.12*q.normal())))
            else:
                c=mix(lin('#9aa09a'),lin('#6d6f62'),q.random());b=blob((0,0,0),(.026,.15,.05),c,(6,5,4)[lod],(5,4,3)[lod],top=c*.7);P.append(b.at(x,y-.17,z,ry=q.normal(0,.3)));F.append(ribbon([(x,y-.30,z),(x,y-.38,z)],[.01,.09],c*.8,side=(0,0,1)))
    return join(P),join(F)
def hide_rack(lod):
    """hide laced into a square frame that leans on props"""
    q=G(67);P=[];F=[];W=.92;H=1.75;tilt=-.22;R=trs((0,0,0),rx=tilt);I=[]
    for s in(-1,1):I.append(log((s*W,-.05,0),(s*W,H+.18,0),.036,WOOD*1.05,q,(6,5,3)[lod],3 if lod<2 else 2,.85,CUT))
    for y in(.24,H):I.append(log((-W-.16,y,.03),(W+.16,y+.02,.03),.032,WOOD*1.15,q,(6,5,3)[lod],2,.9,CUT))
    n=(49,25,13)[lod];o=[]
    for k in range(n-1):
        a=TAU*k/(n-1);x,y=math.cos(a),math.sin(a);s=.47*(abs(x)**.9)*np.sign(x);t=.56*(abs(y)**.85)*np.sign(y);leg=.42*math.exp(-((abs(math.sin(2*a))-1)/.05)**2)+(.22*math.exp(-((a-math.pi/2)/.16)**2));o.append((s*(1+leg)-.0,1.0+t*(1+leg),.0))
    o=np.array(o);cen=np.array([0,1.0,0]);rings=[cen+(o-cen)*k+np.array([0,0,-.035*(1-k)]) for k in(1,.82,.45,.02)];G_=np.stack([np.vstack([r,r[:1]]) for r in rings],1);c=np.stack([np.broadcast_to(x,(len(G_),3)) for x in(HIDE[1]*.8,HIDE[2]*1.15,HIDE[5]*1.12,HIDE[5]*1.05)],1);fr=sheet(G_,c*(1+.14*noise(G_,5,3))[...,None],(0,0,1));mark(fr,'hide');bk=mark(Mesh(fr.v-[0,0,.012],fr.t[:,::-1],HIDE[3]*.9),'hide');I+=[fr,bk]
    for k in range(0,len(o),(2,3,99)[lod]):
        p=o[k];d=p-cen;s=min((W-.02)/(abs(d[0])+1e-6),(H-1.0 if d[1]>0 else .76)/(abs(d[1])+1e-6));I.append(tube([p*[.99,1,1],cen+d*s+[0,0,.02]],.007,ROPE,3,False))
    P.append(join(I).xf(R))
    for s in(-1,1):P.append(log((s*W*.8,-.05,-1.02),(s*W*.92,1.42,-.30),.03,WOOD*.95,q,(6,4,3)[lod],2,.9,CUT))
    return join(P),Mesh()
def toolspot(lod):
    """flint worker's place: windbreak, log seat, anvil stone, cores, blades and chips"""
    q=G(71);P=[];F=[];sd=(7,5,3)[lod]
    for x in(-1.25,0,1.25):P.append(log((x,-.05,-.95+.18*(x*x)*.4),(x*1.04,1.55,-1.30+.18*(x*x)*.4),.036,WOOD,q,sd,2,.85,CUT));P.append(log((x,-.05,-1.85),(x*1.02,1.35,-1.24),.028,WOOD*.95,q,sd,2,.85,CUT))
    def f(u,v):x=-1.45+2.9*u;return np.array([x,.03+1.42*v-.05*math.sin(TAU*u)**2*v,-.92+.072*x*x-.35*v+.05*math.sin(v*math.pi)])
    n=(5,4,3)[lod];c=courses(f,2,n,HIDE,q,.02,.03,1.12,.13,sub=(4,3,2)[lod]);
    if c.n[:,2].mean()<0:c=Mesh(c.v,c.t[:,::-1],c.c)
    F.append(c)
    P.append(log((-.62,.17,-.35),(.66,.18,-.28),.175,WOOD*.9,q,(10,7,5)[lod],(4,3,2)[lod],.95,CUT))
    s=rock((.05,.14,.48),.33,q,STONE*.95,(9,7,5)[lod],.62);P.append(s)
    fl=lin('#4a4d52');cc=lin('#cfc8b6')
    for i in range((9,5,2)[lod]):a=q.uniform(-.6,3.6);R=q.uniform(.62,1.05);P.append(rock((R*math.cos(a)*1.2,.05,.45+R*math.sin(a)*.7),q.uniform(.06,.12),q,fl if i%3 else cc,(6,5,4)[lod],.8))
    for i in range((85,22,0)[lod]):
        a=q.uniform(0,TAU);R=abs(q.normal(0,.5))+.12;p=np.array([R*math.cos(a),.012,.62+R*math.sin(a)*.7]);u=q.normal(0,1,(3,3))*[1,.12,1]*.030*(1+lod*.6);V=p+u;V[:,1]=np.abs(V[:,1]);m=Mesh(V,[(0,1,2)],mix(fl,cc,q.random()**2)*1.1);P.append(m if m.n[0,1]>0 else Mesh(V,[(0,2,1)],m.c))
    if lod<2:
        for i in range(3):P.append(log((.95+.09*i,.02,-.55),(1.02+.12*i,1.28,-1.02),.014,WOOD*1.35,q,5,2,.9));P.append(tube([(1.02+.12*i,1.26,-1.01),(1.022+.12*i,1.33,-1.035),(1.03+.12*i,1.46,-1.08)],[.012,.032,.002],fl*1.2,4,False))
        P.append(basket((-1.0,0,.1),.2,.26,q,lod,fl));h=log((-.40,.36,-.36),(-.05,.375,-.18),.014,WOOD*1.3,q,5,2,.95);P.append(h);P.append(rock((-.05,.385,-.18),.055,q,fl*1.3,6,.5))
    return join(P),join(F)
def tannery(lod):
    """soaking pits, scraping beam, stretched hide, bark pile"""
    q=G(79);P=[];F=[]
    for x,z,col in((-1.35,.55,'#4a3018'),(-.35,.95,'#6d5636'),(.70,.62,'#39291a')):
        n=(12,8,6)[lod];a=np.linspace(0,TAU,n+1);P.append(sheet(np.stack([np.stack([x+R*np.cos(a),np.full(n+1,y),z+R*np.sin(a)],1) for R,y in((.62,.0),(.50,.10),(.40,.07),(.36,-.0))],1)*1.,mix(EARTH,STONE,.35)*np.array([.8,1.0,.7,.45])[None,:,None],(0,1,0)));P.append(sheet(np.stack([np.stack([x+R*np.cos(a),np.full(n+1,.045),z+R*np.sin(a)],1) for R in(.40,.001)],1),lin(col),(0,1,0)))
        if lod<2:P.append(log((x-.42,.10,z+.15),(x+.46,.36,z-.1),.018,WOOD*1.3,q,5,2,.9,CUT))
    P.append(log((1.25,.0,-.35),(2.02,.98,-.42),.13,mix(WOOD,CUT,.4),q,(9,7,5)[lod],(3,2,2)[lod],1,CUT));
    for s in(-1,1):P.append(log((1.86,-.02,-.40+s*.36),(1.84,.90,-.40),.034,WOOD,q,(6,4,3)[lod],2,.9,CUT))
    n=(8,5,3)[lod];V=np.array([[np.array([1.30+.66*u,.10+.86*u,-.40])+np.array([-.10,.13,0])*math.cos(b)*1.12+np.array([0,0,.155])*math.sin(b) for b in np.linspace(-1.75,1.75,n)] for u in np.linspace(.28,1.0,(5,4,3)[lod])]);F.append(sheet(V,HIDE[5]*1.05,(-.6,.7,0)))
    h=hide_rack(lod)[0];P.append(h.at(-.75,0,-1.15,ry=.08,k=.95));P.append(h.at(1.15,0,-1.55,ry=-.18,k=.85))
    m=blob((-1.95,.06,-.55),(.42,.30,.36),lin('#54443a'),(10,7,5)[lod],(5,4,3)[lod],top=lin('#6f5a48'));P.append(m)
    for _ in range((26,9,0)[lod]):a=q.uniform(0,TAU);R=q.uniform(0,.42);y=.34*(1-(R/.45)**2);P.append(box((-.12,-.012,-.04),(.12,.012,.04),lin('#6a5442')*q.uniform(.7,1.3)).at(-1.95+R*math.cos(a),y,-.55+R*math.sin(a),ry=q.uniform(0,6),rx=q.normal(0,.4),rz=q.normal(0,.4)))
    if lod<2:P.append(basket((1.35,0,.75),.2,.3,q,lod,lin('#6e4a2e')))
    return join(P),join(F)
def flint_mine(lod):
    """shaft with notched ladder, chalk spoil, antler picks"""
    q=G(83);P=[];n=(20,12,8)[lod];a=np.linspace(0,TAU,n+1);ch=lin('#cbc4b0');R=[(2.05,.0),(1.62,.30),(1.22,.36),(1.0,.14),(.93,-.02)];A=np.stack([np.stack([(r_+.09*np.sin(a*3+i)+.05*np.sin(a*7))*np.cos(a),np.where(i in(1,2),y*(1+.45*np.sin(a*2+.6)+.22*np.sin(a*9+i)),y)+0*a,(r_+.09*np.sin(a*3+i))*np.sin(a)],1) for i,(r_,y) in enumerate(R)],1);C=np.stack([np.broadcast_to(x,(n+1,3)) for x in(mix(EARTH,ch,.35),ch*.95,ch*1.02,ch*.6,ch*.25)],1)*(1+.12*noise(A,4,3))[...,None];C[-1]=C[0];P.append(mark(sheet(A,C,(0,1,0)),'rock'));P.append(sheet(np.stack([np.stack([r_*np.cos(a),np.full(n+1,.005),r_*np.sin(a)],1) for r_ in(.98,.001)],1),SOOT*.7,(0,1,0)))
    P.append(log((.18,-.0,.45),(-.12,1.55,-1.05),.085,WOOD*1.1,q,(8,6,4)[lod],3 if lod<2 else 2,.92,CUT))
    if lod<2:
        for t in np.linspace(.12,.92,6):p=np.array([.18-.30*t,1.55*t+.075,.45-1.5*t]);P.append(box(p-[.075,.02,.03],p+[.075,.018,.03],CUT*.8))
    for i in range((60,18,4)[lod]):b=q.uniform(0,TAU);r_=q.uniform(1.25,2.3);P.append(rock((r_*math.cos(b),max(.03,.34-.5*abs(r_-1.42)),r_*math.sin(b)),q.uniform(.05,.15),q,ch if q.random()<.65 else lin('#4a4d52'),(6,5,4)[lod],.8))
    for s in(-1,1):P.append(log((s*1.35,-.05,.1),(s*1.1,1.75,.0),.05,WOOD,q,(6,5,3)[lod],2,.9,CUT));
    P.append(log((-1.3,1.70,.02),(1.3,1.72,.02),.045,WOOD*1.1,q,(6,5,3)[lod],2,.95,CUT))
    if lod<2:
        P.append(tube([(.35,1.70,.02),(.36,1.1,.02),(.35,.62,.02)],.012,ROPE,4,False));P.append(basket((.35,.36,.02),.17,.26,q,lod,ch));P.append(tube([(1.55,.36,.95),(1.75,.42,1.15),(1.95,.32,1.42)],[.03,.026,.016],BONE*.8,6));P.append(tube([(1.62,.38,1.02),(1.52,.40,1.22),(1.40,.33,1.30)],[.022,.016,.004],BONE*.8,5))
    return join(P),Mesh()
# ---------------------------------------------------------------- belief
def skull_pole(lod):
    q=G(89);P=[log((0,-.1,0),(.05,2.55,0),.062,WOOD*.95,q,(8,6,4)[lod],(4,3,2)[lod],.75,CUT)]
    for y,k,h,ry in((2.52,1.9,.26,0),(1.78,1.35,.0,.5),(1.28,1.2,.12,-.45)):P.append(skull((.05*y/2.55,y,.09),k,ry,lod,h))
    P.append(log((-.42,2.12,.03),(.50,2.16,.03),.024,WOOD*1.2,q,(5,4,3)[lod],2,.9,CUT));F=[]
    for x in(-.36,-.27,.32,.42):F.append(ribbon([(x,2.12,.05),(x+.02,1.88,.06),(x-.01,1.62,.05)],[.03,.05,.02],lin('#8b3a26') if x<0 else HIDE[5],side=(1,0,0)))
    for k in range((9,6,4)[lod]):a=TAU*k/(9,6,4)[lod];P.append(rock((.30*math.cos(a),.06,.30*math.sin(a)),q.uniform(.10,.15),q,seg=(7,5,4)[lod]))
    return join(P),join(F)
def grave(lod,seed=95,flowers=True):
    q=G(seed);P=[];F=[];n,m=(17,9,6)[lod],(11,7,5)[lod];A=np.zeros((n,m,3))
    for i,u in enumerate(np.linspace(-1,1,n)):
        for j,w in enumerate(np.linspace(-1,1,m)):
            x,z=u*1.12,w*.60;d=(x/1.08)**2+(z/.56)**2;A[i,j]=(x,max(0,.34*(1-d))**1.0*(1+.12*math.sin(5*x+3*z))-.01,z)
    C=mix(EARTH*1.05,lin('#6f7a3a'),np.clip(.35+.9*noise(A,2.4,7),0,1)*.8);P.append(mark(sheet(A,C,(0,1,0)),'earth'))
    for k in range((20,12,7)[lod]):a=TAU*k/(20,12,7)[lod];P.append(rock((1.12*math.cos(a),.05,.62*math.sin(a)),q.uniform(.09,.15),q,seg=(7,5,4)[lod]))
    s=rock((-1.18,.42,0),.30,q,STONE*1.05,(8,6,5)[lod],1.9);P.append(s)
    if lod<2 and flowers:
        P.append(skull((-.35,.40,.05),1.0,1.3,lod,.22))
        for i in range((16,6)[lod]):p=np.array([q.uniform(-.1,.7),.30,q.uniform(-.2,.2)]);F.append(ribbon([p,p+[.02,.09,.01],p+[.03,.15,.0]],[.03,.05,.0],lin(('#c9a53a','#9a5a8a','#d8d2c0')[i%3])))
    return join(P),join(F)
def campfire(lod,lit=False):
    q=G(99);P=[];n=(11,8,6)[lod]
    for k in range(n):a=TAU*k/n;P.append(rock((.52*math.cos(a),.07,.52*math.sin(a)),q.uniform(.13,.17),q,STONE*.8,(7,6,4)[lod]))
    b=np.linspace(0,TAU,13);P.append(sheet(np.stack([np.stack([r_*np.cos(b),np.full(13,y),r_*np.sin(b)],1) for r_,y in((.48,.015),(.25,.05),(.001,.07))],1),np.array([lin('#4c4640'),lin('#8f887c'),lin('#5d564e')])[None],(0,1,0)))
    for k in range((6,5,3)[lod]):a=k*1.07;P.append(log((.42*math.cos(a),.09,.42*math.sin(a)),(.05*math.cos(a),.24,.05*math.sin(a)),.042,lin('#33271e'),q,(7,5,4)[lod],2,.9,lin('#1a1512')))
    return join(P),Mesh()
ALL={'hide_tent':hide_tent,'storage_tent':lambda l:hide_tent(l,1.35,2.0,8,True),'brush_hut':brush_hut,'bone_hut':bone_hut,'round_hut':round_hut,'raised_store':raised_store,'meat_rack':food_rack,'fish_rack':lambda l:food_rack(l,'fish'),'hide_rack':hide_rack,'toolmaking_spot':toolspot,'tanning_yard':tannery,'flint_mine':flint_mine,'skull_pole':skull_pole,'grave':grave,'campfire':campfire}
