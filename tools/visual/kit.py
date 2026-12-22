"""New peoples from the ground up. land -> what can be built -> how it stands -> what trade adds -> one motif everywhere.
genome(land, seed) is pure data; home/great/store turn it into models. python3 scene_kit.py renders a settlement."""
from ages5 import *
import ages5,stone
from stone import basket
# ---- what each land gives. walls and roofs are lists the seed may pick from; proud = what the great building uses
LANDS=dict(
 canyon =dict(rain=.05,cold=.2,walls=['ashlar'],home=['ashlar','mud'],roofs=['flat'],great=['cliff'],stone='#a8705a',mud='#a07455',ground='#96705a',dirt='#a27c64',tree=0),
 delta  =dict(rain=.2,cold=.0,walls=['reed'],home=['reed'],roofs=['vault'],great=['vaulthall'],stone='#9a8a6a',mud='#8f7c5c',ground='#6f6c4c',dirt='#84755a',tree=0,water=1),
 highland=dict(rain=.6,cold=.8,walls=['laced'],home=['laced','drystone'],roofs=['slate'],great=['tower'],stone='#85827a',mud='#8a7a62',ground='#656a4c',dirt='#7d7260',tree=2),
 rainforest=dict(rain=1.,cold=.4,walls=['plank'],home=['plank'],roofs=['board'],great=['hall'],water=1,stone='#77776f',mud='#6f6350',ground='#5d6643',dirt='#6b6050',tree=3),
 volcanic=dict(rain=.9,cold=.0,walls=['basalt'],home=['pole'],roofs=['thatch'],great=['court'],stone='#56575a',mud='#7a6a55',ground='#5f6a45',dirt='#6c6458',tree=0,water=1),
 limestone=dict(rain=.4,cold=.1,walls=['drystone'],home=['drystone'],roofs=['corbel'],great=['round','tower'],stone='#a9a290',mud='#a3906f',ground='#7f7a58',dirt='#988a70',tree=1),
 granite=dict(rain=.4,cold=.0,walls=['drystone'],home=['daub'],roofs=['cone'],great=['court'],stone='#87817a',mud='#9b6f52',ground='#7d7550',dirt='#8d7157',tree=1),
 coldcoast=dict(rain=.6,cold=1.,walls=['turf'],home=['turf'],roofs=['sod'],great=['hall'],stone='#7a7a76',mud='#5e5344',ground='#666b4a',dirt='#6d6455',tree=0,water=1),
 coral  =dict(rain=.4,cold=.0,walls=['coral'],home=['coral','pole'],roofs=['flat','thatch'],great=['colonnade','tower'],stone='#c3bba6',mud='#a98f6d',ground='#8a8260',dirt='#b09a78',tree=1,water=1),
 mudvalley=dict(rain=.05,cold=.1,walls=['mud'],home=['mud'],roofs=['flat'],great=['tower','colonnade'],stone='#9b8a70',mud='#a07c56',ground='#8a7a58',dirt='#a08763',tree=0),
 clayplain=dict(rain=.5,cold=.3,walls=['mud','brick'],home=['daubframe','mud'],roofs=['tile'],great=['colonnade'],stone='#8f8673',mud='#b09a78',ground='#6d7049',dirt='#8a7458',tree=2),
 prairie=dict(rain=.5,cold=.3,walls=['grass'],home=['grass'],roofs=['grass'],great=['platform'],stone='#8a8271',mud='#7d6a4c',ground='#79784c',dirt='#86734f',tree=1),
)
MOTIF=['step','zig','loz','disc','dentil'];DYES=['#8a4a38','#4f6470','#a58546','#5f6b4c','#3f3a36','#a77a58']
def genome(land,seed,trade=None):
    L=LANDS[land];q=np.random.default_rng([seed,sum(map(ord,land))]);pk=lambda a:a[int(q.integers(len(a)))]
    # trade: ideas a people picks up from others. They change edges, doors and porches, never the wall material
    idea=['columns','crowstep','arch','sweep','podium','pinnacle','banding'];tr=list(trade) if trade is not None else [str(x) for x in q.choice(idea,2,replace=False)]
    if L['rain']>.45 and 'crowstep' in tr and land not in('clayplain',):tr=[t if t!='crowstep' else 'podium' for t in tr]
    if L['walls'][0] in('reed','grass','turf'):tr=[t for t in tr if t not in('crowstep','columns')] or ['banding']
    return dict(land=land,seed=seed,**{k:lin(L[k]) for k in('stone','mud')},rain=L['rain'],cold=L['cold'],wall=pk(L['walls']),home=pk(L['home']),roof=pk(L['roofs']),great=pk(L['great']),trade=tr,
      motif=pk(MOTIF),dye=lin(pk(DYES)),dye2=lin(pk(DYES)),module=float(q.uniform(.92,1.10)),pitch=float(np.clip(.30+L['rain']*.55+L['cold']*.12+q.normal(0,.05),.25,1.05)),eave=.25+.75*L['rain'],win=float(np.clip(.55-.35*L['cold']-(.25 if L['rain']<.15 else 0),.12,.6)),batter=float(q.uniform(.03,.08)),tiers=int(q.integers(3,6)),cols=int(q.choice([4,6])),opening='arch' if 'arch' in tr else pk(['square','taper']),plan=pk(['court','row','cluster']))
def rnd(g,k):return np.random.default_rng([g['seed'],k])
WOODC=lin('#7a6248')
def skincol(g,s):
    return {'mud':(g['mud'],'marble'),'coral':(g['stone']*1.02,'plaster'),'brick':(g['mud']*.95,'brick'),'ashlar':(g['stone'],'ashlar'),'drystone':(g['stone'],'rubble'),'daub':(g['mud'],'daub'),'laced':(g['stone'],'rubble'),'turf':(lin('#5a5638'),'grass'),'daubframe':(g['mud']*1.12,'plaster')}.get(s,(WOODC,'plank'))
def shrink(m,w,d,y0,h,b):
    t=np.clip((m.v[:,1]-y0)/h,0,1.3);m.v[:,0]*=1-b*h/w*t;m.v[:,2]*=1-b*h/d*t;return m
def doorway(g,x,z,w,h,y0,col,tag,lod,dark=True,leaf=False):
    """door surround in the people's own opening shape, on a face at z"""
    M=[];o=g['opening'];k=.84 if o=='taper' else 1.;t=.16+.05*w
    if dark:M.append(flatq([((x-w,y0,z+.03),(x+w,y0,z+.03),(x+w*k,y0+h,z+.03),(x-w*k,y0+h,z+.03))],(.014,.011,.009),'plain'))
    M+=[bar((x+s*(w+t/2),y0,z+.06),(x+s*(w*k+t/2),y0+h,z+.06),t,.20,col,tag,(0,0,1)) for s in(1,-1)]
    if o=='arch':
        A=np.linspace(0,math.pi,(13,8,4)[lod]);P=[(x,y0+h,z+.035)]+[(x+w*math.cos(a),y0+h+w*math.sin(a),z+.035) for a in A];m=Mesh(P,[(0,i,i+1) for i in range(1,len(P)-1)],(.014,.011,.009));M.append(tg(m,'plain'));R=w+t/2;M+=[bar((x+R*math.cos(a),y0+h+R*math.sin(a),z+.06),(x+R*math.cos(b),y0+h+R*math.sin(b),z+.06),t,.20,col*(.93+.12*(i%2)),tag,(0,0,1)) for i,(a,b) in enumerate(zip(A,A[1:]))]
    else:M.append(bar((x-w*k-t*1.7,y0+h+t*.5,z+.08),(x+w*k+t*1.7,y0+h+t*.5,z+.08),t*1.15,.24,col*1.05,tag,(0,0,1)))
    if leaf:M.append(oakdoor((x,y0,z+.02),w*1.9,h*.98,0,OAK*.9,lod,2 if w>.5 else 1))
    return M
def frieze(g,x0,x1,z,y,h,col,tag='marble',lod=0):
    """the people's one motif, in low relief"""
    M=[];mo=g['motif'];n=max(3,int(round((x1-x0)/(h*1.5))));p=(x1-x0)/n
    if lod>1:return M
    for i in range(n):
        c=x0+p*(i+.5);b=lambda xa,ya,xb,yb_,t=.18:bar((c+xa*p,y+ya*h,z),(c+xb*p,y+yb_*h,z),t*h,.07,col,tag,(0,0,1))
        if mo=='zig':M+=[b(-.5,.12,0,.88),b(0,.88,.5,.12)]
        elif mo=='loz':M+=[b(-.38,.5,0,.95,.14),b(0,.95,.38,.5,.14),b(.38,.5,0,.05,.14),b(0,.05,-.38,.5,.14)]
        elif mo=='step':M+=[block((c-p*.42,y,z-.03),(c+p*.42,y+h*.32,z+.045),col,tag,3),block((c-p*.26,y+h*.32,z-.03),(c+p*.26,y+h*.64,z+.045),col,tag,3),block((c-p*.10,y+h*.64,z-.03),(c+p*.10,y+h*.95,z+.045),col,tag,3)]
        elif mo=='disc':M.append(tg(lathe([(h*.42,0),(h*.40,.05),(h*.16,.06),(h*.14,.09),(0,.09)],(14,8)[lod],col,tag).xf(trs((0,0,0),0,math.pi/2)).at(c,y+h*.5,z),tag))
        else:M.append(block((c-p*.27,y+h*.1,z-.03),(c+p*.27,y+h*.9,z+.09),col,tag,3))
    return M
def crest(g,w,d,y,col,tag,lod,big=False):
    """top edge of a flat roof"""
    if g['land']=='mudvalley' and g['great']=='tower':col=mix(col,lin('#cfc6b2'),.75) # limewashed top
    M=[];t=.34;h=.55 if not big else .75;M+=[wall(a,b,y,y+h,col,tag,[],.3,seed=i+70,step=1.5) for i,(a,b) in enumerate(ring4(-w,w,-d,d))];M+=[wall(b,a,y,y+h,col*.9,tag,[],.3,seed=i+80,step=1.5) for i,(a,b) in enumerate(ring4(-w+t,w-t,-d+t,d-t))]
    for a,b in ring4(-w+t/2,w-t/2,-d+t/2,d-t/2):
        hz=a[1]==b[1];M.append(block((min(a[0],b[0])-(t/2),y+h-.02,min(a[1],b[1])-(t/2)),(max(a[0],b[0])+(t/2),y+h+.03,max(a[1],b[1])+(t/2)),col*1.05,tag,2))
    s=(.62,.62,1.)[lod]*(1.35 if big else 1)
    if 'crowstep' in g['trade']:
        for a,b in ring4(-w+t/2,w-t/2,-d+t/2,d-t/2):
            L=math.dist(a,b);n=max(2,int(L/(s*2.3)));D=(V(b[0],0,b[1])-V(a[0],0,a[1]))/L
            for i in range(n):
                c=V(a[0],y+h,a[1])+D*L*(i+.5)/n;hz=abs(D[0])>.5
                for k in range((3,3,1)[lod]):
                    r=s*(.95-.30*k);hx_,hz_=(r,t/2) if hz else(t/2,r);M.append(block((c[0]-hx_,c[1]+k*s*.42,c[2]-hz_),(c[0]+hx_,c[1]+(k+1)*s*.42,c[2]+hz_),col*1.03,tag,3))
    elif 'pinnacle' in g['trade']:
        for sx in np.linspace(-1,1,5 if big else 3):
            for sz in(-1,1):M.append(lathe([(.30,0),(.28,.35),(.16,.75),(.05,1.),(0,1.02)],(10,7,4)[lod],col*1.05,tag,(sx*(w-t/2),y+h,sz*(d-t/2))))
    elif g['land'] in('mudvalley','coral'):
        for sx in(-1,1):
            for sz in(-1,1):M+=[block((sx*(w-t)-.32,y+h,sz*(d-t)-.32),(sx*(w-t)+.32,y+h+.5,sz*(d-t)+.32),col*1.04,tag,3,batter=.12)]
    return M
def body(g,skin,w,d,y0,h,lod,q,door=None,wins=0,storeys=1,big=False):
    """walls of a square-cornered building; door=(half width,height)"""
    col,tag=skincol(g,skin);M=[];front=[];dw,dh=door or(0,0);real=skin in('mud','coral','brick','ashlar','drystone','daub','laced','daubframe','turf')
    def holes(L,i,isfront):
        H=[]
        if isfront and door:H.append((L/2,dw,y0,y0+dh))
        n=max(1,int(L/2.6))
        if wins:
            for s in range(storeys):
                yy=y0+h*(s+.52)/storeys;hh=min(1.25,h/storeys*.36)
                for j in range(n):
                    x=L*(j+.5)/n
                    if isfront and door and s==0 and abs(x-L/2)<dw+.75:continue
                    H.append((x,.18+.42*g['win']*(1.25 if s else 1),yy,yy+hh*(.6+.6*g['win'])))
        return H
    for i,(a,b) in enumerate(ring4(-w,w,-d,d)):
        L=math.dist(a,b);H=holes(L,i,i==0);A=V(a[0],0,a[1]);D=(V(b[0],0,b[1])-A)/L;N_=np.cross(D,V(0,1,0));P=lambda s,y,o=0:A+D*s+V(0,y,0)+N_*o
        if real:M.append(wall(a,b,y0,y0+h,col,tag,H,.34,seed=i+3,step=(.9,1.6,3)[lod]))
        elif skin=='plank':
            bw=.52;n=int(L/bw)
            if lod<2:
                for j in range(n):
                    x=L*(j+.5)/n;M.append(bar(P(x,y0,.02+.05*(j%2)),P(x,y0+h+(0 if i%2==0 else 0),.02+.05*(j%2)),L/n*1.12,.09,WOODC*q.uniform(.78,1.15),'plank',N_,.05))
            else:M.append(pane(P(0,y0),P(L,y0),P(L,y0+h),P(0,y0+h),WOODC,'plank',3))
        elif skin=='pole':
            M.append(wall(a,b,y0,y0+h,lin('#8c7a55'),'cloth',H,.12,seed=i,step=2))
            if lod<2:M+=[log(P(x,y0-.1,.05),P(x,y0+h+.1,.05),.055,OAK*q.uniform(.85,1.2),q,5,2,1,CUT) for x in np.linspace(0,L,int(L/.55)+1) if not any(abs(x-c)<ww for c,ww,_,_ in H)]
        elif skin=='basalt':
            r=.27;n=int(h/(2*r*.92))
            for j in range(n):
                y=y0+r+j*2*r*.92
                if (i+j)%2==0:M.append(tg(tube([P(-.5-.02*j*0,y,-.05),P(L+.5,y,-.05)],r*1.02,col_b(g,q),(6,5,4)[lod],True,1.,q.uniform(0,1),None,False),'crag'))
                elif lod<2:
                    for x in np.arange(r,L,2*r*1.08):M.append(tg(tube([P(x,y,-.6),P(x,y,.02+q.uniform(-.05,.16))],r*.98,col_b(g,q),(6,5)[lod],True,1.,q.uniform(0,1),None,False),'crag'))
        if skin=='laced' and lod<2:
            for y in np.arange(y0+.45,y0+h+.01,(.62,1.2)[lod]):
                cu=sorted((c-ww-.02,c+ww+.02) for c,ww,lo,hi in H if lo-.1<y<hi+.1);xs=[-.28]+[v for ab in cu for v in ab]+[L+.28];cw=WOODC*q.uniform(.75,1.0);M+=[bar(P(x0,y,.03),P(x1,y,.03),.20,.20,cw,'wood',(0,1,0)) for x0,x1 in zip(xs[::2],xs[1::2]) if x1-x0>.1]
                if int(round((y-y0)/.62))%2==0:M+=[tg(tube([P(x,y+.12,-.1),P(x,y+.12,.24)],.085,WOODC*q.uniform(.7,1.1),7),'wood') for x in np.arange(.6,L-.3,.9) if not any(abs(x-c)<ww+.12 and lo-.1<y+.12<hi+.1 for c,ww,lo,hi in H)]
            for c,ww,lo,hi in H:M+=[bar(P(c+s*(ww+.09),lo-.05,.06),P(c+s*(ww+.09),hi+.05,.06),.18,.2,WOODC*.8,'wood',N_) for s in(1,-1)]+[bar(P(c-ww-.3,hi+.09,.07),P(c+ww+.3,hi+.09,.07),.2,.22,WOODC*.85)]
        if skin=='daubframe':
            K=max(2,int(L/1.7));M+=[bar(P(x,y0,.03),P(x,y0+h,.03),.2,.12,OLDOAK*1.2,'wood',N_) for x in np.linspace(.1,L-.1,K+1)]+[bar(P(0,y,.035),P(L,y,.035),.12,.2,OLDOAK*1.15) for y in(y0+.1,y0+h*.55,y0+h-.1)]
        if skin=='mud' and lod<2 and g['rain']<.3 and (big or storeys>1 or i==0):
            for s in range(1,storeys+1):M+=[log(P(x,y0+h*s/storeys-.28,-.1),P(x,y0+h*s/storeys-.28,.42+q.uniform(-.1,.1)),.075,OLDOAK*q.uniform(.9,1.3),q,6,2,.95,CUT) for x in np.arange(.7,L-.4,.95)]
        if skin=='coral' and lod<2 and big and i==0:M+=[block((a[0]+x-.3,y0+h*.62,a[1]-.02),(a[0]+x+.3,y0+h*.62+.1,a[1]+.06),col*1.05,'marble',3) for x in np.arange(.9,L-.5,1.3)]
        if g['trade'] and 'banding' in g['trade'] and real and skin not in('turf','laced') and lod<2:M.append(bar(P(-.02,y0+h*.80,.02),P(L+.02,y0+h*.80,.02),.05,.24,mix(g['dye'],col,.25),'plaster'))
    if skin in('plank',):M+=[log((sx*(w+.05),-.1,sz*(d+.05)),(sx*(w+.05),y0+h+.15,sz*(d+.05)),.30 if big else .2,WOODC*.9,q,(10,7,5)[lod],2,.95,CUT) for sx in(1,-1) for sz in(1,-1)]
    if skin in('plank','basalt') and door:M+=[flatq([((-dw,y0,d+.33),(dw,y0,d+.33),(dw,y0+dh,d+.33),(-dw,y0+dh,d+.33))],(.014,.011,.009),'plain')]
    m=J(M)
    if skin in('mud','drystone','turf'):m=shrink(m,w,d,y0,h,(g['batter']*(1. if skin!='turf' else 2.2)))
    if skin=='mud':m=softwall(m,.05,.8,int(q.integers(90)))
    k=g['batter']*h*(2.2 if skin=='turf' else 1) if skin in('mud','drystone','turf') else 0
    return m,w-k,d-k
def col_b(g,q):return g['stone']*q.uniform(.62,1.25)*np.array([1,q.uniform(.97,1.02),q.uniform(.94,1.05)])
def gable(g,w,d,y,lod,q,kind,along='z',oh=None,sweep=0,pitch=None,wallc=None):
    """pitched roof. along = direction of the ridge. returns parts, ridge height"""
    p=pitch or g['pitch'];oh=g['eave'] if oh is None else oh;W,D=(w,d) if along=='z' else(d,w);r=y+W*p*1.15;e=y-oh*p*.9;k=D+oh*.8;M=[]
    col,tag={'slate':(lin('#6d6d6b'),'shingle'),'board':(lin('#7f7566'),'plank'),'tile':(lin('#96684f'),'tile'),'sod':(lin('#6a6d44'),'grass'),'shingle':(lin('#857d6f'),'shingle'),'thatch':(lin('#8a7850'),'thatch')}[kind];th={'thatch':.32,'sod':.42,'slate':.10,'board':.10}.get(kind,.14)
    for s in(1,-1):
        E0,E1,R0,R1=(s*(W+oh),e,s*k),(s*(W+oh),e,-s*k),(0,r,s*k),(0,r,-s*k)
        if kind=='thatch':M+=thatchroof(E0,E1,R1,R0,th,col,lod,5)
        elif kind=='board' and lod<2:
            n=int(2*k/.62)
            for i in range(n):
                z=-k+2*k*(i+.5)/n;o=.05*(i%2);M.append(bar((s*(W+oh+q.uniform(-.1,.12)),e+o,z),(-s*.05,r+.03+o,z),2*k/n*1.15,.07,col*q.uniform(.72,1.18),'plank',(0,1,0),.05))
            m,_=slope(E0,E1,R1,R0,.06,col*.5,'plank',nu=2,nv=1);M.append(m.at(0,-.09,0));
            for t in(.25,.7):M.append(log((s*(W+oh)*(1-t),e+(r-e)*t+.18,-k-.1),(s*(W+oh)*(1-t),e+(r-e)*t+.18,k+.1),.10,WOODC,q,6,2,1,CUT))
        else:m,_=slope(E0,E1,R1,R0,th,col,tag,lift=sweep,nu=(14,6,2)[lod],nv=(6,3,1)[lod],under=(.09,.07,.05),edge=col*.6,seed=int(q.integers(50)));M.append(m)
    fc,ft=wallc or (WOODC*.95,'plank');gy=r-th*1.2
    for s in(1,-1):M.append(tri([(-s*W,y-.02,s*(D-.02)),(s*W,y-.02,s*(D-.02)),(0,gy,s*(D-.02))],fc,ft))
    rc=col*.8;M.append(tg(tube([(0,r+.05+sweep*.8,-k-.05),(0,r+.04,0),(0,r+.05+sweep*.8,k+.05)],.16 if kind!='thatch' else .26,rc,(8,6,4)[lod]),tag))
    if lod<2 and kind in('board','slate','tile','shingle','thatch'):
        bc=g['dye']*.9 if 'banding' in g['trade'] or kind in('board','tile') else OLDOAK*1.1
        for s in(1,-1):
            for t in(1,-1):M.append(bar((t*(W+oh+.04),e-.02,s*(k+.04)),(-t*.0,r+.06,s*(k+.04)),.10,.26,bc,'wood',(0,1,0)))
    m=J(M)
    if along=='x':m=m.xf(trs((0,0,0),math.pi/2))
    return [m],r
def coneroof(g,r,ye,ap,lod,layers=6,col=None,stonetop=False):
    M=[];col=lin('#8c7a50') if col is None else col;n=(56,30,14)[lod];A=np.linspace(0,TAU,n+1);Ly=(layers,4,2)[lod]
    for i in range(Ly):
        t0,t1=i/Ly,min(1,(i+1)/Ly+.02);f=lambda t:(max(r*(1-t),.08),ye+(ap-ye)*t-.30*math.sin(math.pi*t)*min(1,r/4));a,b=f(t0),f(t1);j_=1+.012*np.sin(A*11+i)+.010*np.sin(A*23+2*i);j_[-1]=j_[0];P=[(a[0]-.05,a[1]-.18),(a[0]+.02,a[1]),(a[0],a[1]+.12),((a[0]+b[0])/2,(a[1]+b[1])/2+.09),(b[0],b[1]+.04)];G_=np.array([[(rr*jj*math.sin(x),y,rr*jj*math.cos(x)) for rr,y in P] for x,jj in zip(A,j_)]);m=sheet(G_,col*(.90+.12*(i%2)),G_*[1,0,1]+V(0,3,0));m.uv=np.stack([np.repeat(A*max(a[0],1.2),5),np.tile([p[1]*1.2 for p in P],n+1)],-1)+4;m.c*=(1+.18*noise(m.v,.8,i))[:,None];M.append(tg(m,'thatch'))
    M.append(lathe([(.4,ap-.45),(.3,ap-.05),(.12,ap+.22),(0,ap+.3)],(10,7,5)[lod],col*.75,'thatch',cap=False));return M
def corbel(g,r,y,h,lod,c=(0,0,0),col=None):
    """stone cone laid course on course, white-washed tip"""
    k=(15,8,3)[lod];p=[]
    for i in range(k):t=i/k;R=r*(1-t)**.92*(1+.18*math.sin(math.pi*t));p+=[(R+.07,y+h*t),(R+.05,y+h*(t+.75/k))]
    p+=[(.16,y+h*.985),(.0,y+h)];col=g['stone']*.72 if col is None else col;return [lathe(p,(36,20,10)[lod],col,'rubble',c,cap=False),lathe([(.17,0),(.13,.18),(.22,.30),(.24,.45),(.14,.62),(0,.70)],(12,8,5)[lod],lin('#cfc8b6'),'plaster',(c[0],y+h-.12+c[1],c[2]))]
def column(g,h,r,lod):
    """one order per people: the capital comes from its motif"""
    n=(18,11,6)[lod];c=g['stone']*1.10;mo=g['motif'];tag='marble';cap={'step':[(r,h*.86),(r*1.05,h*.87),(r*1.05,h*.90),(r*1.3,h*.90),(r*1.3,h*.935),(r*1.55,h*.935),(r*1.55,h*.97)],'disc':[(r*.9,h*.86),(r*1.0,h*.875),(r*.9,h*.89),(r*1.45,h*.93),(r*1.5,h*.96)],'zig':[(r*.85,h*.84),(r*.95,h*.86),(r*1.6,h*.955),(r*1.6,h*.97)],'loz':[(r*.85,h*.84),(r*1.25,h*.89),(r*.95,h*.92),(r*1.5,h*.965)],'dentil':[(r*.9,h*.87),(r*1.1,h*.88),(r*1.1,h*.90),(r*1.35,h*.94),(r*1.35,h*.965)]}[mo]
    return J([block((-r*1.5,0,-r*1.5),(r*1.5,h*.03,r*1.5),c,tag,3),lathe([(r*1.3,h*.03),(r*1.35,h*.05),(r*1.1,h*.07),(r,h*.08),(r*.98,h*.45)]+cap,n,c,tag),block((-r*1.65,h*.965,-r*1.65),(r*1.65,h,r*1.65),c*1.03,tag,3)])
def base(g,w,d,lod,n=1,h=.45,col=None,tag=None):
    col=g['stone']*.9 if col is None else col;tag=tag or('ashlar' if g['wall'] in('ashlar','mud','brick','coral') else 'rubble');M=[]
    for i in range(n):k=(n-i-1)*.55;M.append(block((-w-.5-k,i*h,-d-.5-k),(w+.5+k,(i+1)*h,d+.5+k),col*(.92+.05*i),tag,2,batter=.04))
    if n>1:
        kz=d+.5+(n-1)*.55;s=n*(2,2,1)[lod]
        for i in range(s):M.append(block((-w*.46,0,kz-.6),(w*.46,n*h*(1-(i+.5)/s),kz+.42*(i+1)),col*(.80+.05*(i%2)),'crag' if tag=='rubble' else 'marble',3))
    return M,n*h
def reedhall(g,w,L,h,lod,q,big):
    """bundled reed arches under mats, lattice front between tall columns"""
    M=[];rc=lin('#a08c5a');mc=lin('#94835c');na=(9,9,5)[lod] if big else(5,5,3)[lod];n=(22,14,8)[lod];T_=np.linspace(0,math.pi,n+1);pr=lambda t,o=0:((w+o)*math.copysign(abs(math.cos(t))**.72,math.cos(t)),(h+o)*math.sin(t)**.80)
    Z=np.linspace(-L,L,(12,6,2)[lod]);G_=np.array([[(*pr(t),z) for z in Z] for t in T_]);m=sheet(G_,mc,G_*[1,1,0]+V(0,.5,0));ln=np.r_[0,np.cumsum(np.hypot(*np.diff(np.array([pr(t) for t in T_]),axis=0).T))];m.uv=np.stack([np.tile(Z,n+1),np.repeat(ln,len(Z))],-1)+9;m.c*=(1+.16*noise(m.v,.8,2))[:,None];M.append(tg(m,'cloth'))
    for z in np.linspace(-L,L,na):
        r=.22 if big else .15;M.append(tg(tube(np.array([(*pr(t,.04),z) for t in T_]),[r*(1.5-.6*math.sin(t)) for t in T_],rc*q.uniform(.9,1.1),(8,6,4)[lod],True),'thatch'))
        if lod==0:M+=[tg(tube(np.array([V(*pr(t,.04),z)+V(0,0,0),V(*pr(t+.03,.04),z)]),r*(1.6-.6*math.sin(t)),OLDOAK,8,True),'plain') for t in np.linspace(.12,math.pi-.12,13)]
    if lod<2:
        for t in np.linspace(.18,math.pi-.18,13):x,y=pr(t,.02);M.append(tg(tube([(x,y,-L),(x,y,L)],.05,rc*.9,5),'thatch'))
    for s in(1,-1):
        P=[(0,0,s*(L-.1))]+[(*pr(t,-.05),s*(L-.1)) for t in T_];m=Mesh(P,[(0,i,i+1) if s>0 else(0,i+1,i) for i in range(1,len(P)-1)],mc*.9,np.tile([0,0,s],(len(P),1)));m.uv=np.array(P)[:,:2]+7;M.append(tg(m,'cloth'))
        for x,hh in(((-w*.62,h*1.18),(w*.62,h*1.18),(-w*.24,h*1.30),(w*.24,h*1.30)) if big else ((-w*.45,h*1.12),(w*.45,h*1.12))):M.append(tg(tube([(x,0,s*(L+.05)),(x,hh*.6,s*(L+.05)),(x,hh,s*(L+.05))],[.30 if big else .18,.24 if big else .15,.10],rc*1.05,(10,7,4)[lod]),'thatch'))
        if lod<2:
            for a in np.linspace(-w*.55,w*.55,(9 if big else 5)):
                for sg in(1,-1):
                    x1=a+sg*h*.35
                    if abs(x1)<w*.6 and abs(a)<w*.6:M.append(bar((a,h*.50,s*(L+.02)),(x1,h*.88,s*(L+.02)),.06,.05,rc*.8,'wood',(0,0,1)))
    M+=[flatq([((-.75,0,L-.02),(.75,0,L-.02),(.75,min(2.1,h*.55),L-.02),(-.75,min(2.1,h*.55),L-.02))],(.014,.011,.009),'plain'),bar((-.95,min(2.1,h*.55)+.08,L),(.95,min(2.1,h*.55)+.08,L),.14,.18,rc*.8,'thatch')]
    if big and lod<2:M+=frieze(g,-w*.6,w*.6,L+.03,h*.50-.5,.42,mix(g['dye'],lin('#94835c'),.55),'cloth',lod)
    return M
def grasshouse(g,R,H,lod,q,big=False):
    n=(56,30,14)[lod];A=np.linspace(0,TAU,n+1);Ly=(11,7,4)[lod];pf=lambda t:(R*(1-t**1.9)**.62*(1-.12*math.sin(t*math.pi*2)*.5)+.05,H*t);M=[];c=lin('#93804f')
    for i in range(Ly):
        a,b=pf(i/Ly),pf(min(.995,(i+1)/Ly+.02));j_=1+.010*np.sin(A*17+i)+.012*np.sin(A*31+2*i);j_[-1]=j_[0];P=[(a[0]+.02,a[1]-.10),(a[0]+.13,a[1]),(a[0]+.11,a[1]+.12),((a[0]+b[0])/2+.07,(a[1]+b[1])/2+.05),(b[0],b[1])];G_=np.array([[(r*jj*math.sin(x),max(0,y),r*jj*math.cos(x)) for r,y in P] for x,jj in zip(A,j_)]);m=sheet(G_,c*(.90+.13*(i%2)),G_*[1,0,1]+V(0,1.5*i/Ly,0));m.uv=np.stack([np.repeat(A*max(a[0],1.2),5),np.tile([p[1]*1.3 for p in P],n+1)],-1)+4;m.c*=(1+.2*noise(m.v,.9,i))[:,None];M.append(tg(m,'thatch'))
    if lod<2:
        for i in range(1,Ly):r,y=pf(i/Ly);M.append(tg(tube(np.array([((r+.14)*math.sin(x),y+.05,(r+.14)*math.cos(x)) for x in np.linspace(0,TAU,40)]),.035,OAK*.9,4,False),'wood'))
    M.append(tg(tube([(0,H-.2,0),(0,H+.9,0)],[.16,.03],c*.8,7),'thatch'))
    if big and lod<2:M+=[tg(tube([(0,H-.1,0),(.95*math.sin(a),H+.35,.95*math.cos(a))],[.12,.02],c*.8,6),'thatch') for a in np.arange(4)*math.pi/2]
    z=R+.08;M+=doorway(dict(g,opening='arch'),0,z,.62 if not big else .85,1.35 if not big else 1.8,0,OLDOAK*1.2,'wood',lod);return M
def roofon(g,w,d,y,lod,q,kind,along='z',wallc=None,big=False,skin=None):
    sweep=.5 if 'sweep' in g['trade'] else 0;col,tag=skincol(g,skin or g['wall'])
    if kind=='flat':return [block((-w,y-.05,-d),(w,y+.02,d),mix(col,g['mud'],.5),'earth',2)]+crest(g,w,d,y,col*1.02,tag,lod,big),y+.6
    if kind=='corbel':return [block((-w-.14,y-.05,-d-.14),(w+.14,y+.24,d+.14),col*1.05,tag,2)]+corbel(g,min(w,d)*.99,y+.2,min(w,d)*1.75,lod),y+min(w,d)*1.75
    if kind=='cone':return coneroof(g,math.hypot(w,d)*.92+g['eave'],y-.2,y+math.hypot(w,d)*.95,lod),y+3
    return gable(g,w,d,y,lod,q,kind,along,sweep=sweep,wallc=wallc)
def home(g,k,lod=0):
    """an ordinary house; k varies it without leaving the style"""
    q=rnd(g,k);s=g['home'];m_=g['module'];w,d,h=2.5*m_*q.uniform(.9,1.2),2.9*m_*q.uniform(.9,1.25),2.35*q.uniform(.95,1.08);M=[]
    if s=='reed':M=reedhall(g,1.9*m_,3.0*q.uniform(.9,1.25),2.5,lod,q,False);m=J(M);return bake(m,1.8,(16,10,7)[lod])
    if s=='grass':return bake(J(grasshouse(g,2.7*m_*q.uniform(.9,1.1),4.6*q.uniform(.92,1.08),lod,q)),1.8,(16,10,7)[lod])
    if s=='daub' or (s=='drystone' and g['roof']=='corbel' and k%3==2):
        R=2.35*m_*q.uniform(.9,1.12);col,tag=skincol(g,s);M=[roundwall(R*1.03,R,0,1.75,col,tag,[(0,.5,0,1.55)],(36,22,12)[lod],.28,seed=k)]
        if lod<2 and s=='daub':
            for i in range((30,18)[lod]): # painted band, motif colours
                a=TAU*(i+.5)/(30,18)[lod]
                if abs(math.remainder(a,TAU))>.34:M.append(bar(((R+.05)*math.sin(a),.62+.0*i,(R+.05)*math.cos(a)),((R+.05)*math.sin(a+.10*(1 if g['motif']!='dentil' else 0)),1.12,(R+.05)*math.cos(a+.10*(1 if g['motif']!='dentil' else 0))),.13,.03,mix(g['dye'],col,.15) if i%2 else lin('#cfc3a6'),'plaster',(math.sin(a),0,math.cos(a))))
        M+=doorway(g,0,R+.02,.5,1.5,0,OLDOAK*1.2,'wood',lod,False);M+=coneroof(g,R+.75,1.55,4.1,lod) if s=='daub' else corbel(g,R*1.08,1.75,R*1.65,lod);return grime(bake(J(M),1.8,(16,10,7)[lod]),.6,.3)
    stil=s=='pole' and g['rain']>.6;B,y0=base(g,w,d,lod,1,.30 if not stil else .8) if s not in('turf',) else([],0);M+=B;st=(2,1,3,2,4,3)[k%6] if s=='mud' and g['great']=='tower' else 2 if (s in('mud','laced','coral') and k%2==0) else 1
    if s=='laced':h=2.2
    if st>2:h=2.15
    if s=='turf':w,d,h=2.6,3.6,1.7
    b,W,D=body(g,s,w,d,y0,h*st,lod,q,(.48,1.75),1,st);M.append(b);rk=g['roof'] if s!='pole' else 'thatch'
    if s=='coral' and g['roof']!='flat':rk='thatch'
    if rk=='flat' and s in('daubframe',):rk='tile'
    if rk=='corbel':
        nx=1 if k%2 else 2
        M.append(block((-W-.10,y0+h*st-.05,-D-.10),(W+.10,y0+h*st+.16,D+.10),g['stone']*1.05,'rubble',2))
        for i in range(nx):M+=corbel(g,min(W,D/nx*1.05 if nx>1 else D)*1.02,y0+h*st,min(W,D/nx if nx>1 else D)*1.7,lod,(0,0,(i-.5*(nx-1))*D*1.02))
    else:
        rf,_=roofon(g,W,D,y0+h*st,lod,q,rk,'z',wallc=(skincol(g,s) if s in('laced','drystone','coral','daubframe') else None),skin=s);M+=rf
    trim=(g['stone']*1.08,'marble') if s in('ashlar','coral') else (OLDOAK*1.2,'wood');zf=D+(g['batter']*h*.3 if s in('mud','drystone') else 0)+(.05 if s!='turf' else .0)
    if s=='turf':M.append(bar((-1.2,y0,D+.02),(1.2,y0,D+.02),.1,.1,OAK)) or None;M+=[bar((x,0,D+.05),(x,h+.0+(W-abs(x))*g['pitch']*1.0,D+.05),.42,.08,WOODC*q.uniform(.8,1.15),'plank',(0,0,1),.05) for x in np.linspace(-W+.25,W-.25,int(2*W/.42)) if lod<2];zf=D+.10
    M+=doorway(g,0,zf,.48,1.75,y0,*trim,lod,s in('plank','turf','basalt'))
    if lod<2 and s in('mud','coral','ashlar'):M.append(log((W+.6,0,D*.5),(W-.05,y0+h*st+.6,D*.25),.05,OAK,q,5,2,1,CUT));M.append(log((W+.6,0,D*.5-.45),(W-.05,y0+h*st+.6,D*.25-.45),.05,OAK,q,5,2,1,CUT));M+=[log((W+.6-.65*t,(y0+h*st+.6)*t,D*(.5-.25*t)+.05),(W+.6-.65*t,(y0+h*st+.6)*t,D*(.5-.25*t)-.5),.03,OAK,q,4,2,1,CUT) for t in np.linspace(.1,.95,8)]
    if lod<2 and s in('ashlar','coral','mud'):M+=frieze(g,-W*.8,W*.8,D+(.03 if s!='mud' else .10),y0+h*st-.50,.34,mix(g['dye'],skincol(g,s)[0],.45),'plaster',lod)
    if lod<2:M+=[jar((-w-.5,0,d+.4),.6,TERRA*.95,lod)]
    return grime(bake(J(M),2.,(16,10,7)[lod]),.7,.3)
def store(g,lod=0):
    """food store: raised where it is wet, sealed clay where it is dry"""
    q=rnd(g,99);M=[]
    if g['rain']>.45 or g['land']=='delta':
        P=(1.15,1.15)
        for sx in(1,-1):
            for sz in(1,-1):M+=[log((sx*P[0],-.1,sz*P[1]),(sx*P[0],1.35,sz*P[1]),.16,OLDOAK*1.1,q,(8,6,4)[lod],2,1,CUT),lathe([(.36,0),(.38,.10),(.10,.16)],(12,8,5)[lod],g['stone'],'crag',(sx*P[0],1.32,sz*P[1]))]
        sk={'reed':'pole','grass':'pole','basalt':'pole','turf':'plank','drystone':'daub'}.get(g['home'],g['home']);M.append(block((-1.7,1.45,-1.7),(1.7,1.6,1.7),WOODC,'plank',2,bottom=True));b,W,D=body(dict(g,trade=[]),sk if sk in('pole','plank','daub') else 'plank',1.35,1.35,1.6,1.6,lod,q,(.35,1.1));M.append(b);rk={'slate':'slate','board':'board','tile':'tile','sod':'sod'}.get(g['roof'],'thatch');rf,_=gable(g,W,D,3.2,lod,q,rk);M+=rf;M+=[bar((s*.25,0,2.5),(s*.25,1.6,1.7),.08,.08,OAK) for s in(1,-1)]
    elif g['home']=='daub' or g['wall']=='mud':
        for i,(x,z,s) in enumerate(((0,0,1.),(1.9,-.5,.82),(-1.6,-.9,.9))):M+=[lathe([(.62*s,.25),(.85*s,.9*s),(.80*s,1.7*s),(.42*s,2.3*s),(.30*s,2.35*s)],(18,11,6)[lod],g['mud']*(1.05-.05*i),'marble',(x,0,z)),lathe([(.95*s,2.15*s),(.5*s,2.75*s),(.05,3.2*s)],(18,11,6)[lod],lin('#8c7a50'),'thatch',(x,0,z),cap=False)]+[tg(blob((x+.5*s*math.sin(a),.12,z+.5*s*math.cos(a)),(.2,.2,.2),g['stone'],7,5),'crag') for a in(0,2,4)]
    else:
        col,tag=skincol(g,g['home']);M=[roundwall(1.5,1.4,0,2.3,col,tag,[(0,.4,.5,1.7)],(26,16,9)[lod],.25,seed=5)]+corbel(g,1.55,2.3,1.5,lod,col=col*.95)
    return bake(J(M),1.8,(14,9,7)[lod])
def carved(g,w,h,lod,rich):
    """a front cut into the living rock: door, flat columns, cornice, the people's crest on top"""
    c=g['stone']*.92;M=[block((-w,0,-2.6),(w,h*.74,0),c*.97,'marble',1.6,top=False)];H=h*.74
    n=4 if rich else 2;xs=np.linspace(-w+.45,w-.45,n)
    for x in xs:M+=[block((x-.36,.3,-.1),(x+.36,H-.55,.22),c*1.03,'marble',2),block((x-.50,H-.55,-.1),(x+.50,H-.28,.32),c*1.08,'marble',3),block((x-.46,0,-.1),(x+.46,.3,.32),c*1.05,'marble',3)]
    M+=[block((-w-.25,H-.28,-2.6),(w+.25,H+.05,.45),c*1.07,'marble',2),block((-w,H+.05,-2.6),(w,H+.75,.15),c*1.0,'marble',2),block((-w-.35,H+.75,-2.6),(w+.35,H+1.02,.55),c*1.10,'marble',2)];M+=frieze(g,-w*.95,w*.95,.17,H+.15,.5,c*.86,'marble',lod);dw=min(.85,w*.24);M+=doorway(g,0,.02,dw,min(3.2,H*.5),0,c*1.08,'marble',lod)
    if rich:M+=[bar((s*(dw+1.),min(3.2,H*.5)+(1.0 if g['opening']=='arch' else .5)+.1,.25),(0,min(3.2,H*.5)+1.9,.25),.5,.18,c*1.1,'marble') for s in(1,-1)] if g['opening']!='arch' else []
    y=H+1.02
    if 'crowstep' in g['trade']: # two half stairs climbing to the corners
        k=5;sw=w*.86/k
        for s in(1,-1):
            for i in range(k):x0,x1=s*(w-sw*(k-i)),s*w;M.append(block((min(x0,x1),y+i*h*.045,-2.6),(max(x0,x1),y+(i+1)*h*.045,.12),c*1.02,'marble',2))
    else:
        b=dict(g,stone=c);M+=[bar((s*(w+.2),y+.1,.1),(0,y+h*.2,.1),1.2,.28,c*1.08,'marble') for s in(1,-1)]+[tri([(-w,y,.05),(w,y,.05),(0,y+h*.2-.1,.05)],c*.95,'marble')]
    return J([m for m in M if m])
def cliff(g,W,H,fronts,lod,seed):
    """rock wall with fronts cut into it; fronts=(x,half width,height,rich)"""
    n=(170,70,26)[lod];xs=np.linspace(-W,W,n);ys=np.linspace(-.6,H,int(n*.5));X,Y=np.meshgrid(xs,ys,indexing='ij');A=np.stack([X,Y,0*X],-1);hh=1+.22*noise(A*[1,0,0]+[0,3,0],.10,seed)+.08*noise(A*[1,0,0],.5,seed+1)-.25*(np.abs(X)/W)**4;Yb=Y*hh;Z=-Yb*.10+2.4*noise(A*[1,.35,1],.13,seed+3)+.9*noise(A*[1,.6,1],.45,seed+4)+.30*noise(A,1.6,seed+5)+.32*np.sin(Yb*1.7+1.6*noise(A,.2,seed+8))-6*(np.abs(X)/W)**6
    inn=np.zeros_like(X,bool)
    for x,w,h,_ in fronts:inn|=(np.abs(X-x)<w+.55)&(Yb<h+.4)
    Z=np.where(inn,-2.2,np.maximum(Z,-1.2));B=np.stack([X,Yb,Z],-1);band=np.sin(Yb*2.1+1.8*noise(A,.22,seed+9))*.5+.5;col=mix(g['stone']*.72,g['stone']*1.12,band)*(1+.16*noise(A,.8,seed+6))[...,None];m=sheet(B,col,(0,0,1));m.uv=np.stack([X,Yb],-1).reshape(-1,2)+8;M=[tg(m,'crag')];Tp=np.stack([B[:,-1],B[:,-1]+[0,.8,-3.],B[:,-1]+[0,-1.5,-12.]],1);M.append(tg(sheet(Tp,g['stone']*.95,(0,1,0)),'crag'))
    for x,w,h,rich in fronts:M.append(carved(g,w,h,lod,rich).at(x,0,-.25))
    return J(M)
def great(g,lod=0):
    """the building everyone sees"""
    q=rnd(g,500);t=g['great'];s=g['wall'];m_=g['module'];M=[];tr=g['trade'];col,tag=skincol(g,s)
    if t=='cliff':
        r=q;return bake(cliff(g,44*m_,21,[(-1.5,5.6,14.5,True),(-14.5,3.1,8.6,False),(10.5,3.4,10.2,False),(18.5,2.5,7.2,False)],lod,int(g['seed'])+3),2.6,(16,10,7)[lod])
    if t=='vaulthall':return bake(J(reedhall(g,4.0*m_,9.5,5.6,lod,q,True)),2.2,(16,10,7)[lod])
    if t=='platform':
        c=lin('#6c6d43');H=0;w=11.5
        for i in range(2):h=(2.6,1.9)[i];w1=w-h*1.15;M.append(tg(softwall(block((-w,H,-w*.85),(w,H+h,w*.85),c,'grass',1.6,batter=h*.95,seed=i),.10,.5,i),'grass'));H+=h;w=w-h*.95-1.7
        hw=w+1.5;k=(18,9,5)[lod];zt=hw*.85;z0=11.5*.85+2.2
        for i in range(k):a=i/k;M.append(bar((-1.4,H*(a+.5/k),z0+(zt-.4-z0)*a),(1.4,H*(a+.5/k),z0+(zt-.4-z0)*a),.55,.24,OAK*q.uniform(.85,1.1),'wood'))
        h_=J(grasshouse(g,4.2*m_,8.4,lod,q,True)).at(0,H,-.5);M.append(h_)
        if lod<2:M+=[log((x,H-.2,z),(x,H+2.1+q.uniform(-.1,.2),z),.11,OAK*q.uniform(.85,1.2),q,6,2,.9,CUT) for x,z in [(sx*hw*.93,zz) for sx in(1,-1) for zz in np.arange(-hw*.75,hw*.76,.42)]+[(xx,-hw*.76) for xx in np.arange(-hw*.9,hw*.9,.42)]]
        return bake(J(M),2.2,(16,10,7)[lod])
    if t=='court': # curved or squared stone ring round the real houses
        if s=='basalt':
            w,d=9.5,8.0;B,y0=base(dict(g,wall='x'),w+1.2,d+1.2,lod,1,1.0,g['stone']*.9,'crag');M+=B
            for hh,ww,dd in((6.2,w,d),(3.4,3.2,2.8)):
                r=.30;n=int(hh/(2*r*.9))
                for j in range(n):
                    y=y0+r+j*2*r*.9;fl=.10*max(0,j-n+4)
                    for i,(a,b) in enumerate(ring4(-ww-fl,ww+fl,-dd-fl,dd+fl)):
                        L=math.dist(a,b);A=V(a[0],0,a[1]);D=(V(b[0],0,b[1])-A)/L;N_=np.cross(D,V(0,1,0));gate=(i==0);hx_=1.3 if ww>5 else .8
                        if (i+j)%2==0:
                            for x0,x1 in(((-.6,L/2-hx_),(L/2+hx_,L+.6)) if gate and y<y0+(3.0 if ww>5 else 2.2) else ((-.6,L+.6),)):M.append(tg(tube([A+D*x0+V(0,y,0),A+D*x1+V(0,y,0)],r,col_b(g,q),(6,5,4)[lod],True,1.,q.uniform(0,1),None,False),'crag'))
                        elif lod<2:
                            for x in np.arange(.3,L,.64):
                                if gate and y<y0+(3.0 if ww>5 else 2.2) and abs(x-L/2)<hx_:continue
                                M.append(tg(tube([A+D*x+V(0,y,0)-N_*.8,A+D*x+V(0,y,0)+N_*(.27+q.uniform(-.03,.07))],r*1.0,col_b(g,q)*.72,(6,5)[lod],True,1.,q.uniform(0,1),None,False),'crag'))
            h_=home(dict(g,home='pole'),3,min(2,lod)).at(5.6,y0,-3.6);M+=[h_,home(dict(g,home='pole'),4,min(2,lod)).at(-5.8,y0,-3.4)];M+=[block((-1.6,y0*(1-(i+1)/4),d+2.0),(1.6,y0*(1-i/4),d+2.6+.45*i),g['stone'],'crag',2) for i in range(4)];return bake(J(M),2.2,(14,9,7)[lod])
        R=11.5*m_;n=(110,56,24)[lod];hw=5.2;A=np.linspace(.13,TAU-.13,n+1);rr=R*(1+.07*np.sin(A*2+g['seed'])+.03*np.sin(A*5));Y=np.linspace(0,1,(9,5,2)[lod])
        for sg,o in((1,.75),(-1,-.75)):
            G_=np.array([[((r+o*(1-.45*y)*1)*math.sin(a),y*hw,(r+o*(1-.45*y))*math.cos(a)) for y in Y] for a,r in zip(A,rr)]);m=sheet(G_,col*1.0,sg*G_*[1,0,1]+V(0,.01,0));m.uv=np.stack([np.repeat(A*R,len(Y)),np.tile(Y*hw,n+1)],-1);m.c*=(1+.14*noise(m.v,.6,3))[:,None];M.append(tg(m,'rubble'))
        G_=np.array([[((r+o)*math.sin(a),hw,(r+o)*math.cos(a)) for o in(-.41,.41)] for a,r in zip(A,rr)]);m=sheet(G_,col*1.1,(0,1,0));m.uv=np.stack([np.repeat(A*R,2),np.tile([0,.8],n+1)],-1);M.append(tg(m,'rubble'))
        for a,r in((A[0],rr[0]),(A[-1],rr[-1])):M.append(roundwall(1.0,.75,0,hw,col*1.05,'rubble',[],(16,10,6)[lod],.3).at((r)*math.sin(a),0,r*math.cos(a)));M.append(lathe([(.77,hw),(.2,hw+.12),(0,hw+.13)],12,col,'rubble',(r*math.sin(a),0,r*math.cos(a)),cap=False))
        if lod<2: # motif laid in the top courses, standing slabs on the wall
            for i in range(0,n-2,2 if lod==0 else 1):
                a,b,c_=A[i],A[min(n,i+1)],A[min(n,i+2)];r=rr[i]+.46;p=lambda a_,y:V((r)*math.sin(a_),y,(r)*math.cos(a_));up=V(math.sin(a),0,math.cos(a));M+=[bar(p(a,hw-.95),p(b,hw-.35),.13,.10,col*.62,'crag',up),bar(p(b,hw-.35),p(c_,hw-.95),.13,.10,col*.62,'crag',up)]
            M+=[bar((rr[i]*math.sin(A[i]),hw-.1,rr[i]*math.cos(A[i])),((rr[i]+.1)*math.sin(A[i]),hw+1.3+q.uniform(0,.5),rr[i]*math.cos(A[i])),.34,.20,col*.95,'crag') for i in range(4,n,9)]
        tw=roundwall(2.5,1.55,0,9.2,col*1.02,'rubble',[],(34,20,10)[lod],.4,seed=8);M+=[tw.at(-4.8,0,-3.5),lathe([(1.57,9.2),(.5,9.5),(0,9.55)],(34,20,10)[lod],col,'rubble',(-4.8,0,-3.5),cap=False)]
        for k,(x,z) in enumerate(((2.6,-4.4),(5.6,1.2),(.2,1.0))):M.append(home(dict(g,module=g['module']*(1.25 if k==0 else 1.)),k+20,lod).at(x,0,z,ry=(-.3,-.9,.3)[k]))
        return bake(J(M),2.2,(14,9,7)[lod])
    if t=='round':
        y=0
        for i,(r,h) in enumerate(((5.4,4.2),(3.7,3.6),(2.5,2.6))):M.append(roundwall(r*m_,r*.94*m_,y,y+h,col*(1+.03*i),tag,[(0,.75,y,y+2.4)] if i==0 else [(a,.28,y+1.2,y+2.2) for a in(0,1.57,3.14,4.71)],(48,28,14)[lod],.6,seed=i));M.append(lathe([(r*.94*m_+.12,y+h),(r*.94*m_+.16,y+h+.18),(r*.94*m_,y+h+.30),(0.1,y+h+.32)],(48,28,14)[lod],col*1.08,tag,cap=False));y+=h
        M+=corbel(g,2.45*m_,y+.25,4.2,lod);M+=doorway(g,0,5.4*m_+.03,.75,2.4,0,g['stone']*1.1,'marble',lod,False)
        for a in(.95,-.95):b=J([roundwall(2.2,2.1,0,3.0,col,tag,[(0,.4,0,1.8)],(26,16,9)[lod],.3)]+corbel(g,2.2,3.0,3.4,lod));M.append(b.xf(trs((6.8*math.sin(a),0,6.8*math.cos(a)-1.0),a)))
        return grime(bake(J(M),2.4,(16,10,7)[lod]),.9,.3)
    n=3 if 'podium' in tr else 1;w,d={'tower':(4.0,4.0),'hall':(5.4,8.4),'colonnade':(5.6,6.6)}[t];w*=m_;d*=m_
    porch=3.4 if t=='colonnade' else 0;B,y0=base(g,w+(.9 if porch else .4),d+porch/2+.3,lod,n,.55 if n>1 else .5);B=[b.at(0,0,porch/2) for b in B] if porch else B;M+=B
    if t=='tower':
        y=y0;W,D=w,d;N=g['tiers'];
        for i in range(N):
            hh=(3.4 if i==0 else 2.7)*(1.08 if s=='mud' else 1);b,W1,D1=body(g,s,W,D,y,hh,lod,q,(.7,2.2) if i==0 else None,1 if i else 0,1,True);M.append(b)
            if i==0:M+=doorway(g,0,D+.02,.7,2.2,y,*((g['stone']*1.1,'marble') if s in('mud','coral','ashlar','drystone') else(OLDOAK*1.2,'wood')),lod,False)
            y+=hh
            if s=='laced' and i in(N-2,N-1): # galleries and roofs
                M.append(block((-W1-1.0,y-.18,-D1-1.0),(W1+1.0,y,D1+1.0),WOODC,'plank',2,bottom=True)) if i==N-2 else None
                if i==N-2 and lod<2:
                    for a,b_ in ring4(-W1-.95,W1+.95,-D1-.95,D1+.95):M+=[bar((a[0],y+.85,a[1]),(b_[0],y+.85,b_[1]),.12,.12,WOODC*.9)]+[bar((a[0]+(b_[0]-a[0])*u,y,a[1]+(b_[1]-a[1])*u),(a[0]+(b_[0]-a[0])*u,y+.85,a[1]+(b_[1]-a[1])*u),.07,.07,WOODC) for u in np.linspace(0,1,12)]
            elif i<N-1:M.append(block((-W1-.12,y-.10,-D1-.12),(W1+.12,y+.08,D1+.12),col*1.06,tag if s!='laced' else 'plank',2)) if s!='mud' or 'banding' in tr else None
            W,D=(W1,D1) if s=='laced' else(W1*.97,D1*.97)
        if g['roof']=='slate':
            for k,(sc,yy) in enumerate(((1.45,y),(.8,y+2.4))):
                rf,rt=hipgable(lod,W*sc*.9,D*sc*.9,yy,1.0,2.5-.4*k,.5 if 'sweep' in tr else .18,lin('#6d6d6b'),'shingle');M+=rf
                if k==0:M.append(block((-W*.62,y+1.2,-D*.62),(W*.62,y+2.6,D*.62),WOODC,'plank',2))
        else:
            rf,_=roofon(g,W,D,y,lod,q,g['roof'] if g['roof'] in('flat','corbel') else 'flat',big=True,skin=s);M+=rf
        if lod<2 and s not in('laced','drystone'):M+=frieze(g,-W*.8,W*.8,D+.06,y-.9,.6,mix(g['dye'],col,.4),'plaster',lod)
    elif t=='hall':
        h=3.0 if s=='turf' else 3.9;b,W,D=body(g,s,w,d,y0,h,lod,q,(.8,2.1),0,1,True);M.append(b);rf,r=roofon(dict(g,pitch=max(.42,g['pitch']*(.62 if s=='plank' else .9))),W,D,y0+h,lod,q,g['roof'],big=True,wallc=(WOODC,'plank'));M+=rf;zf=D+.10
        if s=='turf' and lod<2:M+=[bar((x,0,D+.05),(x,y0+h+(W-abs(x))*max(.42,g['pitch']*.9)*1.05,D+.05),.44,.10,WOODC*q.uniform(.8,1.15),'plank',(0,0,1),.05) for x in np.linspace(-W+.2,W-.2,int(2*W/.42))]+[tg(tube([(s_*1.9,0,D+.7),(s_*2.15,1.6,D+.75),(s_*1.7,3.3,D+.7),(s_*.35,4.5,D+.6)],[.24,.22,.17,.07],lin('#b3a88e'),9),'marble') for s_ in(1,-1)]
        M+=doorway(g,0,zf+(.25 if s=='plank' else .06),.8,2.1,y0,OLDOAK*1.25,'wood',lod,True)
        if s=='plank': # painted front and carved house post
            z=D+.17
            if lod<2:
                for sx in(1,-1):
                    x0,x1=sorted((sx*1.45,sx*(W-.45)));fc=mix(g['dye'],WOODC,.45);M+=[bar((x0,y0+y_,z),(x1,y0+y_,z),.10,.16,fc*.8,'plank',(0,1,0)) for y_ in(.5,1.75,3.0)];M+=frieze(g,x0+.1,x1-.1,z+.02,y0+.68,.95,fc,'plank',lod)+frieze(g,x0+.1,x1-.1,z+.02,y0+1.93,.95,mix(g['dye2'],WOODC,.45),'plank',lod)
                M+=frieze(g,-W*.8,W*.8,z+.02,y0+h+.15,.55,mix(g['dye2'],WOODC,.3),'plank',lod)
            for sx in(1,-1): # carved gate posts
                px,pz=sx*1.5,D+1.1;H_=5.4;M.append(tg(tube([(px,0,pz),(px,H_,pz)],[.34,.28],WOODC*1.05,(12,8,5)[lod]),'wood'))
                if lod<2:M+=[lathe([(.34,y_),(.46,y_+.08),(.46,y_+.22),(.34,y_+.30)],12,mix((g['dye'],g['dye2'])[i%2],WOODC,.45),'wood',(px,0,pz),cap=False) for i,y_ in enumerate((1.1,2.2,3.3,4.4))]+[lathe([(.28,H_),(.42,H_+.12),(.36,H_+.5),(.10,H_+.75),(0,H_+.78)],12,WOODC*.95,'wood',(px,0,pz))]
    else: # colonnade
        h=5.2;b,W,D=body(g,s,w,d,y0,h,lod,q,(.95,3.1),0,1,True);M.append(b);K=column(g,h*.96,.36,lod);xs=np.linspace(-w+.45,w-.45,g['cols']);z1=d+porch-.5;wood=s in('mud','brick') and g['land']=='clayplain'
        if wood:cl=J([lathe([(.52,0),(.52,.2),(.36,.3),(.31,h*.85),(.46,h*.92),(.5,h*.96)],(16,10,6)[lod],mix(g['dye'],WOODC,.45),'wood'),block((-.55,h*.96-.18,-.55),(.55,h*.96,.55),OAK,'wood',3)]);K=cl
        for x in xs:M.append(K.at(x,y0,z1))
        M+=[K.at(x,y0,d+porch*.42) for x in(xs[0],xs[-1])];ec,et=(WOODC*1.0,'wood') if wood else(g['stone']*1.06,'marble')
        M+=[block((-w-.05,y0+h*.96,d-.1),(w+.05,y0+h*.96+.6,d+porch-.1),ec,et if et!='wood' else 'plank',2,bottom=True),doorway(g,0,d+.03,.95,3.1,y0,g['stone']*1.1 if not wood else OLDOAK*1.2,'marble' if not wood else 'wood',lod,False)] if 0 else [block((-w-.05,y0+h*.96,d-.1),(w+.05,y0+h*.96+.6,d+porch-.1),ec,et if et!='wood' else 'plank',2,bottom=True)]+doorway(g,0,d+.03,.95,3.1,y0,g['stone']*1.1 if not wood else OLDOAK*1.2,'marble' if not wood else 'wood',lod,False)
        M+=frieze(g,-w*.96,w*.96,d+porch-.07,y0+h*.96+.08,.46,mix(g['dye'],ec,.35),'plaster',lod);yt=y0+h+.36
        if g['roof']=='flat' or s=='coral':
            M.append(block((-w-.3,yt,-d-.3),(w+.3,yt+.28,d+porch+.2),col*1.08,'marble',2));c_=crest(g,w+.1,d+porch/2,0,col*1.03,tag,lod,True);M+=[m.at(0,yt+.28,porch/2) for m in c_]
            if 'arch' in tr or s=='coral':M.append(dome(2.7,2.9,(32,18,9)[lod],(9,6,3)[lod],col*1.08,'plaster',c=(0,yt+.9,-1.2)));M.append(roundwall(2.75,2.75,yt+.2,yt+1.0,col*1.05,'plaster',[],(32,18,9)[lod],.2).at(0,0,-1.2))
        else:
            gg=dict(g,pitch=.42);rf,r=gable(gg,w+.1,d+porch/2,yt,lod,q,g['roof'],oh=1.0,wallc=(col*1.05,'plaster'));M+=[m.at(0,0,porch/2) for m in rf]
            if lod<2:
                zz=d+porch+.85
                M+=[lathe([(.0,0),(.34,.0),(.36,.06),(.20,.10),(0,.12)],14,mix(cc,TERRA,.4),'marble').xf(trs((0,0,0),0,math.pi/2)).at(x,y,zz-.0) for x,y,cc in((0,r-.75,g['dye']),)]
                for z in np.linspace(-d-.2,d+porch+.4,6):M.append(lathe([(.24,0),(.16,.25),(.24,.5),(.30,.95),(.18,1.2),(.22,1.45),(.14,1.7),(0,1.78)],10,mix(TERRA,g['dye2'],.25),'marble',(0,r+.1,z)))
                for s_ in(1,-1):
                    for z in np.linspace(-d-.6,d+porch+.7,14):M.append(tg(lathe([(.17,0),(.15,.05),(0,.07)],9,mix(g['dye'],TERRA,.4),'marble').xf(trs((0,0,0),s_*math.pi/2,0)).xf(trs((0,0,0),0,0)).at(s_*(w+1.12),yt-.35,z),'marble'))
    return grime(bake(J([m for m in M if m is not None and m is not False]),2.4,(16,10,7)[lod]),.9,.28)

def palm(seed,h=7.):
    q=np.random.default_rng(seed);M=[];b=q.uniform(-.9,.9,2);P=np.array([(b[0]*t*t,h*t,b[1]*t*t) for t in np.linspace(0,1,7)]);M.append(tg(tube(P,[.24,.19,.17,.16,.16,.17,.20],lin('#6f5d47'),8),'wood'));top=P[-1]
    for i in range(22):
        a=i*2.4+q.uniform(-.2,.2);up=q.uniform(-.15,1.0);L=q.uniform(2.4,3.1);d=V(math.cos(a),0,math.sin(a));R=[top+d*L*t+V(0,up*L*.62*t-1.25*L*.55*t*t,0) for t in np.linspace(0,1,7)];c=lin('#5a6a3a')*q.uniform(.7,1.2) if i<17 else lin('#8a7a4a')
        for j in range(1,7):
            for sd in(1,-1):
                s_=np.cross(d,V(0,1,0))*sd
                for k in(0,.5):
                    o=R[j-1]+(R[j]-R[j-1])*k;l=.62*(1-.55*(j/7)**2);M.append(ribbon([o,o+s_*l*.6+d*l*.5-V(0,.05,0),o+s_*l+d*l*.8-V(0,.30,0)],[.05,.07,.01],c))
        M.append(tube(np.array(R),[.04,.035,.03,.025,.02,.015,.01],c*.9,4,False))
    return J(M)
