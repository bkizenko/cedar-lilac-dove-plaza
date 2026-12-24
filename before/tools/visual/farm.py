"""Crops by growth stage (names match FIELD_STAGES in src/game/fieldLook.ts), soil tiles, vine, orchard trees and the pen kit."""
from hwkit import *
STAGES=('sprouting','growing','ripe','stubble')
G=lambda s:np.random.default_rng(s)
def shade(c,lo,hi,n):return np.stack([np.asarray(c)*k for k in np.linspace(lo,hi,n)])
def bend(b,yaw,L,reach,n,droop=0.):
    t=np.linspace(0,1,n);d=np.array([math.cos(yaw),0,math.sin(yaw)]);return np.array(b)+np.outer(reach*t*t*L,d)+np.outer(L*(t-.22*reach*t*t-droop*t**3),[0,1,0])
def cereal(kind,stage,lod,seg=1.):
    """1 m of drilled row along X"""
    r=G({'wheat':11,'barley':23}[kind]+STAGES.index(stage)*7);n={'sprouting':(15,8,3),'growing':(24,10,4),'ripe':(32,13,5),'stubble':(16,8,3)}[stage][lod];P=[]
    pal={'sprouting':('#4d7a2c','#8fbe50'),'growing':('#3f6a2a','#7ea246'),'ripe':(('#a5803b','#d9b45c') if kind=='wheat' else ('#b39452','#e3cd8a')),'stubble':('#8d7340','#c9ac6b')}[stage];c0,c1=lin(pal[0]),lin(pal[1]);W=(1,1.7,4.2)[lod]
    for i in range(n):
        x=((i+.5)/n-.5)*seg+r.normal(0,.018);z=r.normal(0,.062);yaw=r.uniform(0,6.283);k=r.uniform(.86,1.14)
        if stage=='sprouting':
            for q in range((3,2,1)[lod]):P.append(ribbon(bend((x,0,z),yaw+q*2.2,.13*r.uniform(.7,1.2),.6,3 if lod==0 else 2),np.array([.011,.009,0] if lod==0 else [.012,0])*W,shade(mix(c0,c1,.5)*k,.6,1.25,3 if lod==0 else 2)))
            continue
        if stage=='stubble':
            h=r.uniform(.09,.15);P.append(ribbon(bend((x,0,z),yaw,h,.1,2),[.011*W,.010*W],shade(c1*k,.5,1.1,2)))
            if lod==0 and i%4==0:P.append(ribbon([(x-.1,.012,z+.05),(x+.10,.02,z-.04)],.009,c1*k*1.05,side=[0,0,1]))
            continue
        H=(.62 if stage=='growing' else (.98 if kind=='wheat' else .84))*r.uniform(.88,1.08);lean=r.uniform(.04,.13) if stage=='growing' or kind=='wheat' else r.uniform(.14,.26);st=bend((x,0,z),yaw,H,lean,(4,3,2)[lod]);P.append(ribbon(st,np.linspace(.012,.008,len(st))*W,shade(mix(c0,c1,.55)*k,.62,1.08,len(st))))
        if lod<2:
            for q in range(3 if (lod==0 and stage=='growing') else 1 if lod==0 or stage=='growing' else 0):
                h=H*(.22+.24*q);b=np.array([np.interp(h,st[:,1],st[:,a]) for a in range(3)]);P.append(ribbon(bend(b,yaw+1.7+q*2.4,.27 if stage=='growing' else .19,1.0,3,.45 if stage=='growing' else .7),np.array([.016,.014,0])*W,shade(mix(c0,c1,.6)*k,.7,1.15,3)))
        tip=st[-1];d=unit(st[-1]-st[-2])
        if stage=='ripe':
            ec=c1*k*1.08;L=.115 if kind=='wheat' else .095
            if kind=='wheat':
                if lod==0:P.append(tube([tip-d*.006,tip+d*L*.4,tip+d*L],[.008,.0175,.004],np.stack([ec*.75,ec,ec*1.15]),4,False,.75))
                else:P.append(ribbon([tip,tip+d*L*.5,tip+d*L],[.012*W,.024*W,.0],shade(ec,.8,1.15,3)))
            else:
                nod=unit(d*.3+np.array([math.cos(yaw),-.75,math.sin(yaw)]));m=tip+unit(d+nod)*L*.45;e=m+nod*L*.75;P.append(ribbon([tip,m,e],[.010*W,.021*W,.010*W],shade(ec,.8,1.1,3)))
                for q in range((3,1,0)[lod]):a=nod+r.normal(0,.22,3);P.append(ribbon([m+(e-m)*q*.4,m+(e-m)*q*.4+unit(a)*.13],[.007*W,0],shade(ec,1.0,1.3,2)))
    return join(P)
def legume(stage,lod):
    """peas/lentil/bean habit: low leafy bushes with tendrils, white flower, pods"""
    r=G(41+STAGES.index(stage));P=[];n=(5,4,2)[lod];g0,g1=lin('#2f5a2a'),lin('#6f9a4c')
    if stage=='ripe':g0,g1=lin('#6d6330'),lin('#b19a52')
    for i in range(n):
        x=((i+.5)/n-.5)+r.normal(0,.02);z=r.normal(0,.02)
        if stage=='stubble':
            for q in range((3,2,1)[lod]):P.append(ribbon(bend((x+r.normal(0,.04),0,z),r.uniform(0,6),.09,.5,2),[.010*(1+lod),.007],shade(lin('#8a7648'),.6,1.1,2)))
            continue
        S={'sprouting':.10,'growing':.40,'ripe':.36}[stage];ns={'sprouting':(2,1,1),'growing':(7,4,2),'ripe':(6,4,2)}[stage][lod]
        for q in range(ns):
            yaw=q*2.4+r.uniform(-.4,.4);st=bend((x,0,z),yaw,S*r.uniform(.8,1.1),.55,3);
            if lod<2:P.append(ribbon(st,[.008,.006,.004],shade(g0,.7,1.1,3)))
            for u,wd in(((.45,1.),(.72,1.05),(1.,.8)) if lod==0 else((.6,1.7),(1.,1.4)) if lod==1 else((.7,3.2),)):
                b=np.array([np.interp(u*len(st)-u,np.arange(len(st)),st[:,a]) for a in range(3)])
                for s in(-1,1) if lod<2 else(1,):
                    a=yaw+s*1.05;L=(.10 if stage!='sprouting' else .05)*wd;t=np.array([math.cos(a),.35-(.5 if stage=='ripe' else 0),math.sin(a)]);P.append(ribbon([b,b+t*L*.55,b+t*L-np.array([0,L*.2,0])],[.012*wd,.048*wd*(L/.1),0],shade(mix(g0,g1,r.uniform(.3,1)),.75,1.15,3)))
        if stage=='growing' and lod==0 and i%2==0:P.append(blob((x+.05,.33,z+.03),.013,lin('#e9e3d6'),5,3))
        if stage=='ripe' and lod<2:
            for q in range((4,2)[lod]):a=r.uniform(0,6.28);b=np.array([x+.09*math.cos(a),r.uniform(.14,.27),z+.09*math.sin(a)]);P.append(ribbon([b,b+[.006,-.035,0],b+[.012,-.078,.006]],[.006,.019,.004],shade(lin('#cdb672'),.85,1.1,3)))
    return join(P)
def flax(stage,lod):
    r=G(61+STAGES.index(stage));P=[];n={'sprouting':(16,8,3),'stubble':(16,8,3)}.get(stage,(34,14,5))[lod];W=(1,1.8,4.5)[lod];g0,g1=(lin('#3f6b3a'),lin('#86ab62')) if stage!='ripe' else (lin('#96803e'),lin('#c4a65a'))
    for i in range(n):
        x=((i+.5)/n-.5)+r.normal(0,.02);z=r.normal(0,.075);yaw=r.uniform(0,6.28)
        if stage in('sprouting','stubble'):P.append(ribbon(bend((x,0,z),yaw,.09 if stage=='sprouting' else .06,.4,2),[.012*W,0 if stage=='sprouting' else .008*W],shade(g1 if stage=='sprouting' else lin('#9c8450'),.6,1.2,2)));continue
        st=bend((x,0,z),yaw,r.uniform(.60,.78),.10,3 if lod<2 else 2);P.append(ribbon(st,np.linspace(.007,.004,len(st))*W,shade(mix(g0,g1,.4),.7,1.1,len(st))));tip=st[-1]
        for q in range((3,1,0)[lod]):
            h=.35+.2*q;b=st[0]+(st[-1]-st[0])*h;a=yaw+q*2.3;P.append(ribbon([b,b+np.array([math.cos(a)*.05,.06,math.sin(a)*.05])],[.008*W,0],shade(mix(g0,g1,.7),.8,1.2,2)))
        if stage=='growing':
            if r.random()<.75:P.append(blob(tip,np.array([.017,.007,.017])*(1 if lod==0 else 1.5),lin('#6f93cf'),5,2,top=lin('#a9bfe6')) if lod<2 else ribbon([tip-[.03,0,0],tip+[.03,.01,0]],.035,lin('#7d9dd4'),side=[0,0,1]))
        else:
            for q in range((3,1,1)[lod]):o=np.array([math.cos(q*2.1),.5,math.sin(q*2.1)])*.018;P.append(blob(tip+o,.0085*(1,1.5,2.6)[lod],lin('#a9823c'),5 if lod==0 else 3,3 if lod==0 else 2))
    return join(P)
def soil(kind,lod,S=2.):
    """2 m tile, edges match on all four sides; five furrows per tile run along X"""
    nx,nz=((16,40),(4,20),(1,10))[lod];xs=np.linspace(-S/2,S/2,nx+1);zs=np.linspace(-S/2,S/2,nz+1);X,Z=np.meshgrid(xs,zs,indexing='ij');A={'tilled':.055,'fallow':.018,'stubble':.035}[kind]
    per=lambda f,p:np.sin(2*math.pi*(X*f/S)+p);clod=(per(3,.4)*np.sin(2*math.pi*Z*7/S)+per(5,1.7)*np.sin(2*math.pi*Z*11/S+1)+per(7,2.1)*np.cos(2*math.pi*Z*4/S))/3
    ph=np.cos(2*math.pi*Z*5/S+.18*per(1,0));Y=.075+A*ph+clod*.012;c0,c1={'tilled':('#33241a','#634a35'),'fallow':('#4c4a2c','#7c7446'),'stubble':('#54402c','#8f7449')}[kind]
    C=mix(lin(c0),lin(c1),np.clip(.45+.42*ph+.45*clod,0,1));V=np.stack([X,Y,Z],-1).reshape(-1,3);t=[]
    for i in range(nx):
        for k in range(nz):a=i*(nz+1)+k;b=a+nz+1;t+=[(a,a+1,b),(a+1,b+1,b)]
    m=Mesh(V,t,C.reshape(-1,3));gx=np.gradient(Y,xs,axis=0) if nx>1 else 0*Y;gz=np.gradient(Y,zs,axis=1)
    # periodic edge normals so tiles join without a seam
    if nx>1:e=(Y[1]-Y[0]+Y[-1]-Y[-2])/(xs[1]-xs[0])/2;gx[0]=gx[-1]=e
    e=(Y[:,1]-Y[:,0]+Y[:,-1]-Y[:,-2])/(zs[1]-zs[0])/2;gz[:,0]=gz[:,-1]=e;m.n=unit(np.stack([-gx,np.ones_like(Y),-gz],-1).reshape(-1,3));r=G(5);P=[m]
    if lod==0 and kind=='tilled':
        for _ in range(9):P.append(blob((r.uniform(-.92,.92),.075,r.uniform(-.92,.92)),r.uniform(.018,.034),lin('#6e5640')*r.uniform(.8,1.2),5,3))
    return join(P)
def weeds(lod):
    r=G(77);P=[]
    for i in range((22,10,4)[lod]):x,z=r.uniform(-.9,.9,2);P+=[ribbon(bend((x,.04,z),a,r.uniform(.14,.34),.6,3),np.array([.014,.011,0])*(1+lod),shade(mix(lin('#6f8a3c'),lin('#b2a25a'),r.random()),.6,1.2,3)) for a in r.uniform(0,6.28,(4,3,2)[lod])]
    return join(P)
def leafcluster(P,r,c,R,n,size,c0,c1,centre):
    """bent leaf cards facing outward; normals point away from the crown centre so the canopy shades as one volume"""
    for _ in range(n):
        d=unit(r.normal(size=3));p=np.asarray(c)+d*R*r.uniform(.45,1.);t=unit(np.cross(d,r.normal(size=3)));s=unit(np.cross(d,t));L=size*r.uniform(.75,1.25);w=L*.62;k=np.clip(.35+.65*(d[1]*.5+.5),0,1)*r.uniform(.8,1.2);col=mix(c0,c1,k)
        V=[p-t*L*.5,p+s*w*.5+d*L*.10,p+t*L*.5-d*L*.12,p-s*w*.5+d*L*.10];m=Mesh(V,[(0,2,1),(0,3,2)],[col*.8,col,col*1.12,col]);m.n=np.repeat(unit(.75*unit(p-centre)+.45*d+np.array([0,.25,0]))[None],4,0);P.append(m)
def orchard(kind,stage,lod):
    """apple: pruned goblet, 3.4 m. olive: thick twisted trunk, silver crown, 3.6 m. stages: bare (apple), leaf, blossom (apple), fruit"""
    ol=kind=='olive';r=G(101 if ol else 97);W=[];F=[];bark=lin('#6d6253') if ol else lin('#5b4636');sd=(8,6,4)[lod];cen=np.array([0,2.35 if ol else 2.3,0]);T=.95 if ol else .85
    n=(7,5,3)[lod];u=np.linspace(0,1,n);tr=np.stack([.10*np.sin(u*3.1)*(1.6 if ol else .6),u*T,.08*np.sin(u*4.2+1)*(1.6 if ol else .6)],1);rad=(.21 if ol else .115)*(1+1.1*np.exp(-u*7))*(1-.28*u);m=tube(tr,rad,bark,sd,False,twist=.35 if ol else .1);m.c=m.c*(.72+.5*np.clip(noise(m.v*[1,.35,1],11,2)+.5,0,1.2))[:,None];W.append(m);tips=[]
    nb=5 if ol else 5
    for b in range(nb):
        a=b*2*math.pi/nb+r.uniform(-.3,.3);L=r.uniform(1.15,1.45);o=tr[-1]-[0,.06*b/nb,0];q=np.linspace(0,1,(5,4,3)[lod]);sp=.80 if not ol else .72;pth=np.array([o+np.array([math.cos(a)*sp*L*(x**.85),L*(.62*x+.38*x*x),math.sin(a)*sp*L*(x**.85)])+r.normal(0,.025,3)*x for x in q]);W.append(tube(pth,(.105 if ol else .062)*(1-.74*q),bark*r.uniform(.85,1.15),(6,5,3)[lod],False));tips.append(pth[-1])
        if lod<2:
            for s in range((3,2)[lod]):
                i=int(len(pth)*(.45+.2*s));i=min(i,len(pth)-1);e=pth[i]+np.array([math.cos(a+(-1)**s*1.0)*.55,.38+.1*s,math.sin(a+(-1)**s*1.0)*.55])*r.uniform(.75,1.05);W.append(tube([pth[i],(pth[i]+e)/2+[0,.05,0],e],[.028,.018,.007],bark,(4,3)[lod],False));tips.append(e)
                if stage=='bare' and lod==0:
                    for z in range(3):W.append(tube([e,e+r.normal(0,.16,3)+[0,.2,0]],[.008,.002],bark*.9,3,False))
        else:tips.append((pth[1]+pth[-1])/2+[0,.2,0])
    if stage!='bare':
        c0,c1=(lin('#4c5c44'),lin('#a3ad8b')) if ol else (lin('#35582a'),lin('#7ba04a'));nl={'olive':(42,12,6),'apple':(38,11,6)}[kind][lod];sz=((.17,.33,.62) if ol else (.19,.35,.64))[lod]
        for t in tips:leafcluster(F,r,t+np.array([0,.05,0]),.43 if lod<2 else .55,nl,sz,c0,c1,cen)
        if stage=='blossom':
            for t in tips:leafcluster(F,r,t+np.array([0,.07,0]),.50,(15,6,3)[lod],(.10,.2,.45)[lod],lin('#dcb6b8'),lin('#f4ece6'),cen)
        if stage=='fruit' and lod<2:
            for t in tips:
                for _ in range((4,2)[lod]):
                    d=unit(r.normal(size=3)*[1,.5,1]);p=t+d*.45+np.array([0,-.08,0]);W.append(blob(p,(.040,.036,.040) if not ol else (.018,.026,.018),lin('#8f2f22') if not ol else lin('#3a2c3a'),(6,4)[lod],(4,3)[lod],top=lin('#c98a3c') if not ol else lin('#5d6a3c')))
    return join(W),join(F)
def vine(stage,lod):
    """2 m of trellised vine along X; stages bare, leaf, fruit"""
    r=G(131);W=[];F=[];wood=lin('#7a6248');sd=(7,5,3)[lod]
    for x in(-1,0):W.append(log((x,0,0),(x+r.normal(0,.01),1.45,0),.042,wood*.9,r,sd,3 if lod<2 else 2,.9))
    for y in(.72,1.32):W.append(log((-1,y,.03),(1,y+.01,.03),.016,wood*1.1,r,(5,4,3)[lod],(4,2,2)[lod],1,bend=.006))
    tips=[]
    for x in(-.5,.5):
        n=(8,5,3)[lod];u=np.linspace(0,1,n);tr=np.stack([x+.055*np.sin(u*6+x),u*.74,.04*np.cos(u*5)],1);W.append(tube(tr,.045*(1-.38*u)*(1+.12*np.sin(u*17)),lin('#4d3a2b'),sd,False))
        for s in(-1,1):
            q=np.linspace(0,1,(5,4,2)[lod]);arm=np.stack([x+s*.48*q,.74+.05*np.sin(q*4)+.02*q,.03+0*q],1);W.append(tube(arm,.024*(1-.5*q),lin('#573f2d'),(5,4,3)[lod],False))
            for i in range((4,3,2)[lod]):
                b=arm[min(len(arm)-1,i+1 if lod<2 else i)];e=b+np.array([r.normal(0,.06),.60,r.normal(0,.05)]);tips.append((b+e)/2);tips.append(e)
                if lod<2:W.append(tube([b,(b+e)/2+r.normal(0,.02,3),e],[.008,.006,.003],lin('#7d5b3c'),3,False))
    if stage!='bare':
        c0,c1=(lin('#345a28'),lin('#86a648')) if stage=='leaf' else (lin('#4d5e28'),lin('#a89a45'))
        for t in tips:leafcluster(F,r,t,.17,(9,4,2)[lod],(.13,.22,.36)[lod],c0,c1,np.array([t[0],1.05,0]))
        if stage=='fruit' and lod<2:
            for i in range((8,5)[lod]):
                x=-.9+1.8*(i+.5)/(8,5)[lod];z=(-1)**i*.10
                if lod==0:
                    for q in range(9):lv=q//4;W.append(blob((x+r.normal(0,.020*(1-.25*lv)),.80-.036*lv-r.uniform(0,.02),z+r.normal(0,.020*(1-.25*lv))),.0175,lin('#4a2346'),5,3,top=lin('#7a4a72')))
                else:W.append(blob((x,.76,z),(.045,.075,.045),lin('#532a4e'),4,3))
    return join(W),join(F)
# ---------- pen kit: 2 m bays at .95 m, same spacing as PEN_FENCE_ART
WOOD=lin('#6f5a43');CUT=lin('#b89a6c')
def post(lod,seed=1,h=1.12,r=.062):
    q=G(seed);return log((0,-.12,0),(q.normal(0,.012),h,q.normal(0,.012)),r,WOOD*.92,q,(8,6,4)[lod],(3,2,2)[lod],.88,CUT)
def rails(kind,lod,seed=3,L=2.):
    """span from post centre (0) to next post centre (L) along +X"""
    q=G(seed);P=[]
    if kind=='rail':
        for i,y in enumerate((.26,.56,.88)):P.append(log((-.07,y+q.normal(0,.015),(.055 if i%2 else -.055)),(L+.07,y+q.normal(0,.02),(.055 if i%2 else -.055)),.036,WOOD*q.uniform(.9,1.15),q,(7,5,3)[lod],(4,2,2)[lod],.82,CUT,bend=.014))
        if lod==0:
            for i,y in enumerate((.26,.56,.88)):
                for x in(0,L):a=np.linspace(0,2*math.pi,9);P.append(tube(np.stack([x+.075*np.cos(a),y+.012*np.sin(a*2),(.03 if i%2 else -.03)+.105*np.sin(a)],1),.009,lin('#a58a5c'),4,False))
    else:# wattle: woven hazel rods on stakes
        ns=6;xs=np.linspace(0,L,ns+1)
        for x in xs[1:-1]:P.append(log((x,-.05,0),(x+q.normal(0,.01),1.0,0),.022,WOOD,q,(6,4,3)[lod],2,.85,CUT))
        rows=(15,8,4)[lod];rr=.92/rows*.56
        for i in range(rows):
            y=.05+(i+.5)*.92/rows;sg=(-1)**i;pp=[(x_,y+q.normal(0,.008),sg*(-1)**j*.034) for j,x_ in enumerate(xs)]
            if lod==0:pp=[p for a,b in zip(pp,pp[1:]) for p in(a,((a[0]+b[0])/2,(a[1]+b[1])/2,0))]+[pp[-1]]
            P.append(tube(pp,[rr]*len(pp),lin('#7c6246')*q.uniform(.72,1.25),(5,4,3)[lod],False))
    return join(P)
def gate(lod,openn=False):
    """2 m gate hung at x=0; open swings 85 degrees inward (-Z)"""
    q=G(9);P=[]
    for y in(.20,.50,.80,1.02):P.append(log((.06,y,0),(1.90,y+q.normal(0,.008),0),.032,WOOD*q.uniform(.95,1.2),q,(7,5,3)[lod],(3,2,2)[lod],.9,CUT,bend=.006))
    for x in(.10,1.86):P.append(log((x,.10,.045),(x,1.12,.045),.036,WOOD,q,(7,5,3)[lod],2,.95,CUT))
    P.append(log((.12,.18,.07),(1.84,1.0,.07),.028,WOOD*1.05,q,(6,4,3)[lod],(3,2,2)[lod],.95,CUT));m=join(P);return m.xf(trs(ry=math.radians(85) if openn else 0))
def trough(lod,water=True):
    """hollowed log 1.6 m on two cradles"""
    n=(9,6,4)[lod];q=G(15);xs=np.array([-.8,-.68,.68,.8]) if lod else np.array([-.8,-.68,-.25,.25,.68,.8]);P=[];sec=[]
    for x in xs:
        a=np.linspace(math.pi,2*math.pi,n);R=.215+.012*math.sin(x*5);sec.append(np.stack([np.full(n,x),.42+R*np.sin(a),R*np.cos(a)],1))
    V=np.vstack(sec);t=[]
    for i in range(len(xs)-1):
        for k in range(n-1):a=i*n+k;b=a+n;t+=[(a,b,a+1),(a+1,b,b+1)]
    m=Mesh(V,t,WOOD);m=m if (m.n[:,1]<0).mean()>.5 else Mesh(V,np.array(t)[:,::-1],WOOD);m.c=m.c*(.85+.3*noise(m.v*[.4,1,1],13,3)+.0)[:,None];P.append(m)
    inn=[];xi=[-.66,.66]
    for x in xi:a=np.linspace(math.pi,2*math.pi,n);inn.append(np.stack([np.full(n,x),.42+.165*np.sin(a),.165*np.cos(a)],1))
    V=np.vstack(inn);t=[]
    for k in range(n-1):t+=[(k,k+1,k+n),(k+1,k+n+1,k+n)]
    mi=Mesh(V,t,WOOD*.55);mi=mi if (mi.n[:,1]>0).mean()>.5 else Mesh(V,np.array(t)[:,::-1],WOOD*.55);P.append(mi)
    for s in(-1,1):P.append(box((min(s*.66,s*.8),.40,-.21),(max(s*.66,s*.8),.425,.21),CUT*.8));P.append(box((-.8,.40,min(s*.165,s*.215)),(.8,.425,max(s*.165,s*.215)),CUT*.75))
    for s in(-1,1):# end walls
        a=np.linspace(math.pi,2*math.pi,n);
        for x,R,sg in((s*.8,.215,s),(s*.66,.165,-s)):
            V=np.vstack([[x,.42,0],np.stack([np.full(n,x),.42+R*np.sin(a),R*np.cos(a)],1)]);tt=[(0,k,k+1) for k in range(1,n)];mm=Mesh(V,tt,CUT*(.85 if sg==s else .5));mm=mm if mm.n[0,0]*sg>0 else Mesh(V,np.array(tt)[:,::-1],CUT*(.85 if sg==s else .5));P.append(mm)
        for zz in(-1,1):P.append(log((s*.5,0,zz*.24),(s*.5,.40,-zz*.13),.035,WOOD*.9,q,(6,4,3)[lod],2,.95,CUT))
    if water:P.append(Mesh([(-.66,.36,-.155),(-.66,.36,.155),(.66,.36,.155),(.66,.36,-.155)],[(0,1,2),(0,2,3)],lin('#3c5a5c')))
    return join(P)
def hayrack(lod):
    q=G(19);P=[];F=[]
    for x in(-.75,.75):
        for s in(-1,1):P.append(log((x,0,s*.36),(x,1.18,-s*.30),.034,WOOD,q,(6,5,3)[lod],2,.92,CUT))
    for s in(-1,1):
        P.append(log((-.85,1.08,s*.27),(.85,1.08,s*.27),.026,WOOD*1.1,q,(6,4,3)[lod],2,.95,CUT))
        for x in np.linspace(-.62,.62,(7,4,0)[lod]):P.append(log((x,.62,0),(x,1.08,s*.27),.014,WOOD*1.15,q,(4,3,3)[lod],2,.95))
    P.append(log((-.85,.60,0),(.85,.60,0),.034,WOOD,q,(6,4,3)[lod],2,.95,CUT))
    hay0,hay1=lin('#8f7d3e'),lin('#cdb767');m=blob((0,.98,0),(.72,.30,.27),hay0,(12,8,6)[lod],(6,5,3)[lod],top=hay1*.9);m.v=m.v+.05*np.stack([noise(m.v,6,i) for i in range(3)],1);m=Mesh(m.v,m.t,m.c);P.append(m)
    for _ in range((90,24,0)[lod]):
        d=unit(q.normal(size=3)*[1,.8,1]);p=np.array([0,.98,0])+d*[.72,.30,.27]*.98;t=unit(np.cross(d,q.normal(size=3))+d*.35);F.append(ribbon([p,p+t*.10,p+t*.20-[0,.04,0]],[.010*(1+lod),.009*(1+lod),0],mix(hay0,hay1,q.random())))
    return join(P),join(F)
def bedding(lod):
    """2 m straw litter patch, feathered edge"""
    q=G(29);P=[];n=(20,12,8)[lod];V=[(0,.05,0)];C=[lin('#b39a56')*.8]
    for rr,h in((.55,.05),(.92,.008)):
        for k in range(n):a=2*math.pi*k/n;R=rr*(1+q.normal(0,.05));V.append((R*math.cos(a),h,R*math.sin(a)));C.append(lin('#a08a4e')*q.uniform(.75,1.1))
    t=[(0,1+(k+1)%n,1+k) for k in range(n)]
    for k in range(n):a,b=1+k,1+(k+1)%n;t+=[(a,b,a+n),(b,b+n,a+n)]
    P=[Mesh(V,t,C)];F=[]
    for _ in range((150,36,0)[lod]):
        a=q.uniform(0,6.28);R=1.0*math.sqrt(q.random());p=np.array([R*math.cos(a),.03+.045*(1-R),R*math.sin(a)]);y=q.uniform(0,6.28);d=np.array([math.cos(y),q.uniform(-.05,.25),math.sin(y)]);F.append(ribbon([p,p+d*q.uniform(.1,.2)],.010*(1+lod),mix(lin('#8f7a40'),lin('#dcc678'),q.random())*q.uniform(.85,1.1)))
    return join(P),join(F)
def byre(lod):
    """open-fronted shelter 4 x 2.6 m, thatched single pitch, opens to +Z"""
    q=G(37);P=[];F=[];sd=(8,6,4)[lod]
    for x in(-1.9,0,1.9):P.append(log((x,-.1,1.15),(x,2.15,1.15),.075,WOOD,q,sd,(3,2,2)[lod],.9,CUT));P.append(log((x,-.1,-1.15),(x,1.42,-1.15),.075,WOOD,q,sd,(3,2,2)[lod],.9,CUT));P.append(log((x,1.40,-1.45),(x,2.32,1.55),.05,WOOD*1.05,q,sd,2,.9,CUT))
    P.append(log((-2.1,2.18,1.15),(2.1,2.2,1.15),.065,WOOD,q,sd,3 if lod<2 else 2,.92,CUT));P.append(log((-2.1,1.45,-1.15),(2.1,1.45,-1.15),.065,WOOD,q,sd,2,.92,CUT))
    for x0,z0,ry,L in((-1.9,-1.15,0,1.9),(0,-1.15,0,1.9),(-1.9,1.15,math.pi/2,2.3),(1.9,1.15,math.pi/2,2.3)):
        w=rails('wattle',lod,int(41+x0*3+z0),L);w.v=w.v*[1,1.36,1];P.append(w.at(x0,0,z0,ry))
    # thatch: overlapping courses with ragged ends
    rows=(6,3,1)[lod];n=(26,12,4)[lod];e0=np.array([0,1.36,-1.72]);e1=np.array([0,2.52,1.72]);sl=e1-e0;nn=unit(np.cross(sl,[1,0,0]));nn=nn if nn[1]>0 else -nn
    for i in range(rows):
        a=i/rows;b=min(1,(i+1.35)/rows);V=[];C=[];t=[]
        for k in range(n+1):
            x=-2.25+4.5*k/n;rg=q.uniform(-.035,.05) if lod<2 else 0;p0=e0+sl*a-unit(sl)*rg;p1=e0+sl*b;base=lin('#7e6b45')*q.uniform(.78,1.2)
            V+=[p0+[x,0,0]+nn*.17,p1+[x,0,0]+nn*.115,p0+[x,0,0]+nn*.03];C+=[base*1.22,base*.82,base*.42]
        for k in range(n):o=k*3;t+=[(o,o+3,o+1),(o+1,o+3,o+4),(o,o+2,o+3),(o+3,o+2,o+5)]
        m=Mesh(V,t,C);m=m if (m.n[1::3]@nn).mean()>0 else Mesh(V,np.array(t)[:,::-1],C);P.append(m)
    u=nn*.02;V=[e0+u+[-2.25,0,0],e0+u+[2.25,0,0],e1+u+[2.25,0,0],e1+u+[-2.25,0,0]];tt=np.array([(0,1,2),(0,2,3)]);m=Mesh(V,tt,lin('#4a3c28'));m=m if m.n[0]@nn<0 else Mesh(V,tt[:,::-1],lin('#4a3c28'));P.append(m)
    top=np.linspace(-2.25,2.25,(6,4,2)[lod]);P.append(tube(np.stack([top,np.full(len(top),e1[1]+.09),np.full(len(top),e1[2]-.05)],1),.11,lin('#8b774c'),(7,5,4)[lod]))
    for x in(-2.25,2.25):P.append(log(e0+[x,.12,0],e1+[x,.12,0],.045,WOOD*1.1,q,(6,4,3)[lod],2,.95,CUT))
    return join(P),join(F)
