"""Old Stone Age: camp pieces that were missing. Same rules as stone.py: metres, +Y up, front faces +Z, lod 0..2, returns (solid, leaves)."""
from ages4 import *
from stone import *
FL=lin('#4a4d52');MEAT=[lin('#6b3a30'),lin('#7d4a3c'),lin('#4f2f28')];CORD=lin('#8c754e')
def rock_shelter(lod):
    """limestone overhang used as a home: swept section, strata, soot on the ceiling, hide windbreak, beds"""
    q=G(201);n,m=((160,92),(80,44),(30,18))[lod];U=np.linspace(-1,1,n);W=10.5;A=np.zeros((n,m,3));sv=np.linspace(0,1,m)
    for i,u in enumerate(U):
        d=max(0,1-abs(u*1.12-.04)**2.6);dp=3.9*d**.7;h=(5.9+1.0*math.sin(u*2.3+.6)-.7*abs(u)**3-(2.6*max(0,abs(u)-.72)/.28));lip=2.0+.9*(1-d)+.25*math.sin(u*7);x=u*W;ht=max(.02,(1-abs(u)**5))**.6*(1+.10*math.sin(u*9+1)+.02*math.sin(u*21));h*=ht;lip=min(lip,h*.6)
        P=np.array([(-.12,.9-dp),(.35*lip,.75-dp),(.80*lip,.95-dp*.75),(1.02*lip,.95-dp*.35),(1.04*lip,1.30),(max(1.35*lip,h*.45),1.50),(h*.74,1.42),(h*.95,1.12),(h,.3),(h*1.0,-3.2),(h*.70,-6.5),(-.12,-9.2)])
        s=np.r_[0,np.cumsum(np.linalg.norm(np.diff(P,axis=0),axis=1))];s/=s[-1];t=np.interp(sv,np.linspace(0,1,12),s*.55+np.linspace(0,1,12)*.45);A[i,:,0]=x;A[i,:,1]=np.interp(t,s,P[:,0]);A[i,:,2]=np.interp(t,s,P[:,1])
    N=unit(np.cross(np.gradient(A,axis=0),np.gradient(A,axis=1)));N*=1 if N[n//2,m//2,2]>0 else -1
    st=np.sin(A[...,1]*7.5+2.2*noise(A*[.4,.5,.4],1.,3))*.5+.5;am=np.clip(A[...,1]/.5,0,1);bed=np.floor(A[...,1]*1.15+.8*noise(A*[.12,0,.12],1.,8))
    yb=A[...,1]+.28*noise(A*[.22,0,.22],1.,8);k_=yb*1.75;fr=k_-np.floor(k_);lay=np.floor(k_);jx=A[...,0]*.62+lay*1.7+.5*noise(A*[.5,.2,.5],1.,14);fj=jx-np.floor(jx);h1=lambda a:np.mod(np.sin(a*12.9898)*43758.5453,1)
    D=.30*noise(A*[.35,.3,.35],1.,5)+.12*noise(A*[1.5,1.1,1.5],1.,6)+.06*noise(A,3.6,7)+.42*(h1(lay+3)-.5)+.34*(h1(lay*7+np.floor(jx))-.5)-.20*(fr<.13)-.13*(fj<.07);st=np.clip(fr*1.3,0,1)*.7+.3*h1(lay+9);D*=1-.65*np.clip((N[...,1]-.35)*2.5,0,1);A=A+N*D[...,None]*am[...,None]*.95
    c=mix(lin('#857a66'),lin('#655d51'),np.clip(.5+.8*noise(A*[.3,1.3,.3],1.,9),0,1))*(1+.16*noise(A,1.7,10))[...,None]*(.66+.40*st)[...,None]
    NN=unit(np.cross(np.gradient(A,axis=0),np.gradient(A,axis=1)));NN*=1 if (NN*N).sum()>0 else -1
    soot=np.clip(1.25-np.hypot((A[...,0]+1.0)/3.6,(A[...,2]+1.2)/2.2),0,1)*(NN[...,1]<.25)*(A[...,1]>.9);c=mix(c,lin('#2f2a26'),np.clip(soot,0,.72));top=np.clip((NN[...,1]-.45)*3.+.5*noise(A,.9,12),0,1)*(A[...,1]>2.4);c=mix(c,lin('#6d6b43'),top*.85)
    M=[mark(sheet(A,c,N),'crag')];M[0].uv=np.stack([A[...,0]*.42+A[...,2]*.21,A[...,1]*.42+A[...,2]*.24],-1).reshape(-1,2);F=[]
    for k in range((46,20,6)[lod]):
        x=q.uniform(-9.5,9.5);z=(1.6+abs(q.normal(0,1.1))) if abs(x)>5.4 else -1.9+q.normal(0,.3);M.append(tg(rock((x,.08,z),q.uniform(.12,.55) if abs(x)>5.4 else q.uniform(.08,.18),q,lin('#8f8571'),(9,6,5)[lod],.72),'crag'))
    # hide windbreak leaning on the lip, open on the right
    for i,x in enumerate(np.linspace(-5.0,-.6,6)):M.append(log((x+q.normal(0,.06),-.05,2.55+.1*math.sin(i)),(x*.98+.2,2.75,.75),.045,WOOD*q.uniform(.85,1.2),q,(7,5,3)[lod],4 if lod<2 else 2,.75,CUT))
    f=lambda u,v:np.array([-5.05+4.5*u,.06+2.30*v,2.62-1.58*v-.10*math.sin(v*math.pi)+.035*math.sin(u*6*math.pi)**2+.03*math.sin(u*23+v*9)]);w=courses(f,(4,3,2)[lod],(6,5,4)[lod],HIDE,q,.014,.03,1.16,.10,sub=(5,3,2)[lod]);F.append(w)
    for x,z,r_ in((-3.4,-.8,.2),(-1.4,-1.5,-.1),(3.1,-1.3,.15)): # beds of dry grass under furs
        B=np.array([[(a,.05+.20*(1-abs(a/1.0)**4)*(1-abs(b/.52)**4)+.025*math.sin(a*9+b*7),b) for b in np.linspace(-.52,.52,(11,7,4)[lod])] for a in np.linspace(-1.0,1.0,(19,11,6)[lod])]);b0=tg(sheet(B*[1.08,.7,1.14],lin('#9a8656')*(1+.2*noise(B,7,3))[...,None],(0,1,0)),'thatch');b0.uv=B[...,[0,2]].reshape(-1,2);b1=tg(sheet(B+[.08,.05,.0],HIDE[3+int(x>0)]*(1+.25*noise(B,6,4))[...,None],(0,1,0)),'hide');M+=[b0.at(x,0,z,ry=r_),b1.at(x,0,z,ry=r_)]
    cf=campfire(lod)[0];M.append(cf.at(1.1,0,.6));M.append(basket((4.3,0,-.6),.22,.3,q,lod,lin('#6b2f2a')));M.append(basket((4.75,0,-.15),.17,.24,q,lod,lin('#8a7440')))
    for i in range(3):M.append(log((4.0+.13*i,.0,.75),(4.2+.12*i,2.3,-.5+.05*i),.015,WOOD*1.3,q,5,2,.8));M.append(tube([(4.2+.12*i,2.28,-.49+.05*i),(4.206+.12*i,2.36,-.53+.05*i),(4.21+.12*i,2.50,-.60+.05*i)],[.012,.03,.002],FL*1.2,4,False))
    M=join(M);M.v[:,1]=np.maximum(M.v[:,1],-.25);return M,join(F) # buried parts only
def smoke_tent(lod):
    """meat hung in the smoke of a slow fire, hides wrapped round the top half"""
    q=G(203);P=[];F=[];sd=(7,5,3)[lod];r,h=1.15,2.45;pol=6
    for k in range(pol):a=TAU*(k+.5)/pol;b=a+math.pi+q.uniform(-.2,.2);P.append(log((r*math.cos(a),-.05,r*math.sin(a)),(.2*math.cos(b),h*q.uniform(1.04,1.16),.2*math.sin(b)),.032,WOOD*q.uniform(.8,1.15),q,sd,3 if lod<2 else 2,.65,CUT))
    f=lambda u,v:(lambda a,t:np.array([(r*(1-t)+.17*t)*.99*math.cos(a)*(1-.05*abs(math.sin(a*3))),h*.93*t+.02*math.sin(a*7)*(1-v),(r*(1-t)+.17*t)*.99*math.sin(a)*(1-.05*abs(math.sin(a*3)))]))(TAU*u,.36+.60*v)
    gap=lambda u,v:not(abs(u-.25)<.10 and v<.55);F.append(courses(f,(3,3,2)[lod],(10,8,6)[lod],[x*.82 for x in HIDE],q,.013,.03,1.15,.12,mask=gap,sub=(5,3,2)[lod]));inn=np.array([[f(u,v)*[.95,1,.95] for v in np.linspace(.02,1,5)] for u in np.linspace(.36,1.14,21)]);F.append(mark(sheet(inn,SOOT*1.8,-inn*[1,0,1]),'hide'))
    for y,rr in((1.02,.60),(1.45,.43)):
        for s in(-1,0,1):
            P.append(log((-rr*1.05,y,s*rr*.45),(rr*1.05,y+.02,s*rr*.45),.018,WOOD*1.1,q,(5,4,3)[lod],2,.95,CUT))
            for i in range((8,5,3)[lod]):x=-rr*.85+rr*1.7*(i+.5)/(8,5,3)[lod];l=q.uniform(.26,.40);w=.075*(1+.6*lod);F.append(ribbon([(x,y-l,s*rr*.45+.03),(x,y-l*.4,s*rr*.45+.035),(x,y+.02,s*rr*.45),(x,y-l*.5,s*rr*.45-.03)],[w*.5,w,w*.8,w*.5],MEAT[q.integers(3)]*q.uniform(.7,1.),side=(1,0,.1*q.normal())))
    for k in range((9,7,5)[lod]):a=TAU*k/(9,7,5)[lod];P.append(rock((.34*math.cos(a),.05,.34*math.sin(a)),q.uniform(.08,.12),q,STONE*.62,(7,6,4)[lod]))
    for k in range((7,5,2)[lod]):a=q.uniform(0,TAU);P.append(log((.24*math.cos(a),.05,.24*math.sin(a)),(-.2*math.cos(a+.4),.10,-.2*math.sin(a+.4)),.035,lin('#2a211b'),q,(6,4,3)[lod],2,.9,lin('#15110f')))
    P.append(lash((0,h*.94,0),.13,q,lod))
    for i in range((9,5,2)[lod]):P.append(log((1.45+q.normal(0,.03),.05+.085*(i%3),-.45+.13*(i//3)),(1.40+q.normal(0,.03),.05+.085*(i%3),.45+.13*(i//3)),.04,WOOD*q.uniform(.7,1.2),q,(7,5,3)[lod],2,.95,CUT))
    return join(P),join(F)
def antler(L,q,lod,c=BONE):
    P=[tube([(0,0,0),(.10*L,.28*L,-.05*L),(.13*L,.62*L,.03*L),(.02*L,1.0*L,.16*L)],[.024*L+.006,.022*L+.004,.017*L,.004],c*.72,(7,5,3)[lod],False)]
    for a,b in(((.05,.14,-.03),(.02,.30,.24)),((.12,.42,-.02),(.10,.58,.24)),((.10,.72,.07),(.24,.92,.08))):P.append(tube([np.array(a)*L,(np.array(a)+b)/2*L+[0,-.02*L,.03*L],np.array(b)*L],[.017*L,.013*L,.003],c*.75,(6,4,3)[lod],False))
    return tg(join(P),'plain')
def butcher_place(lod):
    """hide on the ground with joints on it, flat stone, hanging frame, bones and antlers kept for tools"""
    q=G(205);P=[];F=[];sd=(7,5,3)[lod]
    for x in(-1.0,1.0):P+=[m.at(0,0,-.75) for m in aframe(x,1.85,.52,q,lod,.042)]
    P.append(log((-1.25,1.90,-.75),(1.25,1.93,-.75),.045,WOOD*1.05,q,sd,3 if lod<2 else 2,.92,CUT))
    for i,x in enumerate((-.62,-.12,.40)): # haunch: narrow shank up, thick thigh below
        k=q.uniform(.88,1.08);u=np.linspace(0,1,(9,6,4)[lod]);rd=np.interp(u,[0,.18,.42,.68,.88,1],[.022,.030,.062,.125,.115,.03])*k;c=np.array([mix(BONE*.8,MEAT[i%2]*1.0,np.clip((t-.12)*6,0,1)) for t in u]);H=tube(np.stack([x+.03*np.sin(u*3),1.72-.86*k*u,-.75+.03*u],1),rd,c,(11,8,5)[lod],True,.72);H.c*=(1+.22*np.sin(H.v[:,1:2]*24+H.v[:,:1]*30)+.12*noise(H.v,16,3)[:,None]);P.append(tg(H,'plain'));P.append(tube([(x,1.90,-.75),(x,1.70,-.75)],.010,CORD,4,False))
    n,m=(33,9,2) if 0 else (33,17,9)[lod],5;a=np.linspace(0,TAU,n);R=1+.13*np.sin(4*a+.7)+.06*np.sin(9*a);A=np.stack([np.stack([1.02*k*R*np.cos(a),.018+.020*np.sin(a*5)*k+.02*(k>.95),.72*k*R*np.sin(a)],1) for k in(1,.95,.72,.4,.01)],1)+[-.15,0,.62];C=np.stack([np.broadcast_to(x,(n,3)) for x in(HIDE[3],HIDE[5]*.95,HIDE[5]*1.15,HIDE[5]*1.05,HIDE[5])],1);h=mark(sheet(A,C*(1+.13*noise(A,5,3))[...,None],(0,1,0)),'hide');P.append(h)
    ST=rock((.85,.13,.30),.42,q,STONE*.8,(11,8,5)[lod],.42);P.append(tg(ST,'crag'));P.append(tg(blob((.82,.335,.32),(.20,.055,.14),MEAT[1],(10,7,5)[lod],(6,4,3)[lod]),'plain'))
    for x,z,s,k in((-.55,.45,.17,0),(-.18,.86,.14,1),(-.62,.92,.13,2),(.10,.52,.11,1)):b=blob((0,0,0),(s,s*.42,s*.66),MEAT[k],(12,8,5)[lod],(7,5,3)[lod]);b.v*=(1+.22*noise(b.v,9,k))[:,None];b.c*=(1+.25*np.sin(b.v[:,:1]*70))*(1+.1*noise(b.v,20,k))[:,None];P.append(tg(b.at(x,s*.36,z,ry=q.uniform(0,3)),'plain'))
    for i in range((15,8,3)[lod]):x,z=-1.55+q.normal(0,.22),.15+q.normal(0,.25);l=q.uniform(.12,.24);y=.04+.05*(i%4);e=q.uniform(0,TAU);d=np.array([math.cos(e),.15*q.normal(),math.sin(e)])*l;P.append(tg(tube([np.array([x,y,z])-d,np.array([x,y,z])-d*.82,np.array([x,y,z]),np.array([x,y,z])+d*.82,np.array([x,y,z])+d],[.026,.022,.013,.022,.024],BONE*q.uniform(.6,.85),(7,5,4)[lod]),'plain'))
    P.append(antler(.85,q,lod).at(-1.45,.12,-.35,rz=-.9,ry=.4));P.append(antler(.80,q,lod).at(-1.30,.12,-.45,rz=.9,ry=2.0))
    if lod<2:P.append(tg(tube([(.62,.32,.42),(.66,.325,.50),(.70,.325,.60)],[.026,.022,.002],FL*1.2,5,False,.35),'rock'));P.append(basket((1.35,0,.85),.19,.24,q,lod,MEAT[1]*.9))
    return join(P),join(F)
def snare_line(lod):
    """three sprung saplings with cord nooses in gaps of a low brush fence"""
    q=G(207);P=[];F=[];Lf=[lin(x) for x in('#6f7048','#857c50','#5f6340','#7a6b48')]
    gaps=(-1.7,0,1.7)
    for x in np.arange(-2.75,2.8,(.05,.13,.30)[lod]):
        if min(abs(x-g) for g in gaps)<.20:continue
        e=q.normal(0,.20,3);y=q.uniform(.22,.52);p0=np.array([x,-.02,q.normal(0,.09)]);P.append(tube([p0,p0+[e[0]*.5,y*.55,e[2]*.35],p0+[e[0]*1.3,y,e[2]*.8]],[.011+.008*lod,.008+.006*lod,.003],WOOD*q.uniform(.7,1.3),(4,3,3)[lod],False))
        for _ in range((3,2,1)[lod]):t=q.uniform(.4,1);p=p0+[e[0]*1.2*t,y*t,e[2]*.7*t];d=unit(q.normal(size=3)+[0,.3,0]);F.append(facing(ribbon([p,p+d*.06,p+d*.12],[.032*(1+lod*.7),.042*(1+lod*.7),0],Lf[q.integers(4)]*q.uniform(.7,1.2)),unit(d+[0,.8,.3])))
    for g in gaps:
        s=1 if g<1 else -1;t=np.linspace(0,1,(11,7,4)[lod]);B=np.stack([g+s*(.95-1.0*np.sin(t*1.5)**1.1*.98),1.50*np.sin(t*2.15)/1.0*(1-.24*t),-.12+.10*t],1);P.append(tube(B,np.linspace(.026,.007,len(t)),lin('#6e5a44'),(7,5,3)[lod],False));e=B[-1]
        for i in range((9,4,0)[lod]):p=B[-1-(i%4)];d=unit(q.normal(size=3)+[-s*.6,.2,0]);F.append(facing(ribbon([p,p+d*.08,p+d*.15],[.03,.045,0],Lf[2]*q.uniform(.8,1.3)),unit(d+[0,.7,.4])))
        top=np.array([g,.42,0]);P.append(tube([e,(e+top)/2+[.01,0,0],top],.0055,CORD*1.3,4,False));a=np.linspace(math.pi/2,math.pi/2+TAU,(17,11,7)[lod]);P.append(tube(np.stack([g+.105*np.cos(a),.27+.135*np.sin(a),0*a],1),.0055+.003*lod,CORD*1.35,(5,4,3)[lod],False))
        for u in(-1,1):P.append(log((g+u*.16,-.04,0),(g+u*.155,.44,0),.014,WOOD*1.1,q,(6,4,3)[lod],2,.9,CUT))
        P.append(log((g-.18,.425,0),(g+.18,.43,0),.010,WOOD*1.35,q,(5,4,3)[lod],2,.9,CUT))
    return join(P),join(F)
def wood_pile(lod,fill=1.):
    """fallen branches between stakes; fill follows the stock"""
    q=G(209);P=[];W=1.7
    for x in(-.52,.52):
        for z in(-.8,.8):P.append(log((x*1.08,-.08,z),(x*1.13,.98,z*1.02),.034,WOOD*.95,q,(7,5,3)[lod],2,.85,CUT))
    rows=int(8*fill+.5);k=(1,1,2)[lod]
    for j in range(0,rows,k):
        for i in range(0,8-(j%2),k):
            R=q.uniform(.043,.068)*k;x=-.44+.88*(i+.5*(j%2)+.5)/8;y=.055+.098*j;c=mix(WOOD,lin('#6f675c'),q.random())*q.uniform(.75,1.2);z0=q.normal(0,.09);P.append(log((x+q.normal(0,.02),y+q.normal(0,.012),-W/2*q.uniform(.85,1.1)+z0),(x+q.normal(0,.02),y+q.normal(0,.012),W/2*q.uniform(.85,1.1)+z0),R,c,q,(8,6,4)[lod],4 if lod==0 else 2,q.uniform(.7,.95),CUT*q.uniform(.75,1.05),.03))
            if lod==0 and q.random()<.25:z=q.uniform(-.7,.7);P.append(tube([(x,y+R*.6,z),(x+q.normal(0,.08),y+R+.07,z+.10)],[.016,.006],c*.9,5))
    for i in range((14,5,0)[lod]):x=.95+q.normal(0,.16);z=q.uniform(-.6,.6);P.append(log((x-.25*q.random(),.03+.02*(i%3),z-.3),(x+.2*q.random(),.03+.02*(i%3),z+.32),.017,WOOD*q.uniform(.8,1.4),q,5,3,.6,CUT))
    return join(P),Mesh()
def stone_pile(lod,fill=1.):
    q=G(211);P=[];n=int((62,26,9)[lod]*fill);R=.85
    for i in range(n):
        a=q.uniform(0,TAU);t=i/max(n-1,1);rr=R*(1-t)**.62*math.sqrt(q.uniform(.15,1));y=.07+.46*t;P.append(tg(rock((rr*math.cos(a),y,rr*math.sin(a)*.8),q.uniform(.10,.18)*(1,1.35,2.0)[lod],q,(STONE*.85 if i%4 else FL*1.1),(9,6,5)[lod],.75),'crag' if i%4 else 'rock'))
    for i in range((12,4,0)[lod]):a=q.uniform(0,TAU);P.append(tg(rock((1.05*math.cos(a),.03,.9*math.sin(a)),q.uniform(.04,.08),q,STONE*.8,6,.7),'crag'))
    return join(P),Mesh()
def raft(lod):
    """log raft; waterline at y=0"""
    q=G(213);P=[];n=8;L=2.25
    for i in range(n):x=-1.02+2.04*i/(n-1);R=q.uniform(.125,.15);P.append(log((x,.03,-L*q.uniform(.92,1.08)),(x+q.normal(0,.02),.03,L*q.uniform(.90,1.08)),R,mix(WOOD,lin('#7c7264'),q.random()*.8)*q.uniform(.8,1.1),q,(12,8,5)[lod],5 if lod<2 else 2,.9,CUT*.95,.01))
    for z in(-1.45,.05,1.5):
        P.append(log((-1.18,.20,z),(1.18,.21,z+.04),.06,WOOD*.85,q,(8,6,4)[lod],3 if lod<2 else 2,.92,CUT))
        if lod<2:
            for i in range(n):
                x=-1.02+2.04*i/(n-1)
                for s in(-1,1):P.append(tube([(x-.13,.10,z+s*.075),(x-.06,.235,z+s*.045),(x+.06,.245,z-s*.035),(x+.13,.10,z-s*.075)],.013,ROPE*q.uniform(.7,1.05),(5,4)[lod],False))
    P.append(log((.62,.27,-1.7),(.80,.30,2.0),.026,WOOD*1.35,q,(7,5,3)[lod],3,.8,CUT))
    b=blob((-.35,.33,-.5),(.42,.20,.33),HIDE[4],(13,9,5)[lod],(8,6,3)[lod]);b.v*=(1+.12*noise(b.v,5,3))[:,None];P.append(tg(b,'hide'));P.append(basket((.28,.17,.72),.20,.27,q,lod,lin('#6b2f2a')))
    return join(P),Mesh()
ERA0={f.__name__:f for f in(rock_shelter,smoke_tent,butcher_place,snare_line,wood_pile,stone_pile,raft)}
if __name__=='__main__':
    for k,f in ERA0.items():print(k,[sum(len(x.t) for x in f(l)) for l in(0,1,2)])
