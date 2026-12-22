"""Dressed Stone Age people on the CC0 body. Metres, +Y up, facing +Z."""
from people import *
import hwkit
from scipy.spatial import cKDTree
hwkit.TAGS+=['cloth','hair','suede'];hwkit.SCALE.update(suede=(.5,.5),cloth=(.21,.21),hair=(.22,.5),hide=(.9,.9));hwkit.TEXTAGS+=['cloth','hair','suede'];TX='/home/claude/mh/tex'
def tg(m,n):m.k=np.full(len(m.v),hwkit.TAGS.index(n));return m
REST.update({'clavicle.L':rot((0,0,1),-7),'clavicle.R':rot((0,0,1),7),'shoulder01.L':rot((0,0,1),-13),'shoulder01.R':rot((0,0,1),13),'upperarm01.L':rot((1,0,0),7)@rot((0,0,1),-17),'upperarm01.R':rot((1,0,0),7)@rot((0,0,1),17),'lowerarm01.L':rot((0,1,0),18)@rot((1,0,0),4),'lowerarm01.R':rot((0,1,0),-18)@rot((1,0,0),4),'upperleg01.L':rot((0,0,1),-4.5),'upperleg01.R':rot((0,0,1),4.5),'foot.L':rot((0,0,1),4),'foot.R':rot((0,0,1),-4)})
for i_ in range(1,6):
    for j_ in range(1,4):
        for s_,g_ in(('L',-1),('R',1)):REST[f'finger{i_}-{j_}.{s_}']=rot((0,0,1),g_*((14+i_*2.5) if i_>1 else 7))
CB=['hips','spine','chest','neck','head','upperarmL','forearmL','handL','upperarmR','forearmR','handR','thighL','shinL','footL','thighR','shinR','footR'];CP=[None,0,1,2,3,2,5,6,2,8,9,0,11,12,0,14,15]
def cg(b):
    s=b[-1] if b[-2:] in('.L','.R') else ''
    for p,q in(('upperarm','upperarm'),('lowerarm','forearm'),('wrist','hand'),('finger','hand'),('metacarpal','hand'),('upperleg','thigh'),('lowerleg','shin'),('foot','foot'),('toe','foot')):
        if b.startswith(p) and not b.startswith('tongue'):return q+s
    if b in('root','spine05') or b.startswith('pelvis'):return 'hips'
    if b in('spine04','spine03'):return 'spine'
    if b in('spine02','spine01') or b.startswith(('breast','clavicle','shoulder')):return 'chest'
    return 'neck' if b.startswith('neck') else 'head'
CW=np.zeros((len(BV),len(CB)),'f4')
for i,b in enumerate(BN):CW[:,CB.index(cg(b))]+=W[:,i]
CD=CW.argmax(1);HEADB=dict(hips='root',spine='spine04',chest='spine02',neck='neck01',head='head',**{q+s:p+'.'+s for s in 'LR' for q,p in(('upperarm','upperarm01'),('forearm','lowerarm01'),('hand','wrist'),('thigh','upperleg01'),('shin','lowerleg01'),('foot','foot'))})
def shell(V,quads,off,smooth=4,col=(1,1,1),rim=.012,tag='cloth',puff=None):
    """cloth layer over part of the body, hems turned under"""
    q=np.array(quads);u,i=np.unique(q,return_inverse=True);q=i.reshape(q.shape);v=V[u].copy();m=Mesh(v,tri(q));n0=m.n.copy()
    from scipy.sparse import coo_matrix
    e=np.concatenate([q[:,[0,1]],q[:,[1,2]],q[:,[2,3]],q[:,[3,0]]]);A=coo_matrix((np.ones(len(e)*2),(np.r_[e[:,0],e[:,1]],np.r_[e[:,1],e[:,0]])),shape=(len(v),)*2).tocsr();A.data[:]=1
    es=np.sort(e,1);_,ix,ct=np.unique(es,axis=0,return_index=True,return_counts=True);bd=e[ix[ct==1]];isb=np.zeros(len(v),bool);isb[bd.reshape(-1)]=1;B=coo_matrix((np.ones(len(bd)*2),(np.r_[bd[:,0],bd[:,1]],np.r_[bd[:,1],bd[:,0]])),shape=(len(v),)*2).tocsr()
    p=v+n0*(off(v,n0)[:,None] if callable(off) else off);dg=np.maximum(np.asarray(A.sum(1)),1);dgb=np.maximum(np.asarray(B.sum(1)),1)
    for _ in range(smooth):
        s=(A@p)/dg;sb=(B@p)/dgb;p=np.where(isb[:,None],p*.5+sb*.5,p*.4+s*.6);d=((p-v)*n0).sum(1);lo=.006;p+=n0*np.maximum(lo-d,0)[:,None]
    if puff is not None:p+=puff(p,n0)
    m=Mesh(p,tri(q),col);m.src=u;C=[m]
    if rim and len(bd):
        a,b=bd[:,0],bd[:,1];bv=np.unique(bd);mp=np.full(len(v),-1);mp[bv]=np.arange(len(bv));inn=p[bv]-m.n[bv]*rim;k=len(bv);t=np.concatenate([np.stack([mp[b],mp[a],mp[a]+k],1),np.stack([mp[b],mp[a]+k,mp[b]+k],1)]);r=Mesh(np.r_[p[bv],inn],t,m.c[np.r_[bv,bv]]*np.r_[np.ones(k),np.full(k,.35)][:,None]);r.src=np.r_[u[bv],u[bv]];C.append(r)
    for x in C:tg(x,tag)
    if len(C)>1:s=np.concatenate([x.src for x in C]);k=np.concatenate([x.k for x in C]);m=join(C);m.src=s;m.k=k
    return m
class Person:
    def __init__(s,sex='m',age='young',eth=None,seed=1,skin='#9c6b49',hair='#2a1d14',tunic='#a5835a',legs='#6d543c',shoe='#4a3423',hem=.52,fur='#5b4330',grey=0,**o):
        s.r=np.random.default_rng(seed);s.o=o;s.sex=sex;v=body(sex,age,eth or {'caucasian':.4,'african':.3,'asian':.3},o.get('muscle','average'),o.get('weight','average'),o.get('extra',{}))
        v,J=pose(v,REST);v=v/10;f=v[np.unique(BF['body'])][:,1].min();v[:,1]-=f;s.v=v;s.J={c:J[HEADB[c]]/10-[0,f,0] for c in CB};s.H=v[np.unique(BF['body'])][:,1].max();s.parts=[];s.bn=Mesh(v,tri(BF['body'])).n
        s.skin=lin(skin);s.hc=lin(hair)*1.7*(1-grey)+lin('#a9a197')*grey;s.tc=lin(tunic);s.lc=lin(legs);s.sc=lin(shoe);s.fc=lin(fur);s.hem=hem*s.H/1.74;s.build()
    def add(s,m,rigid=None,w=None):
        if w is None:
            if rigid:w=np.zeros((len(m.v),len(CB)));w[:,CB.index(rigid)]=1
            elif hasattr(m,'src'):w=CW[m.src]
            else:
                bi=np.unique(BF['body']);d,i=cKDTree(s.v[bi]).query(m.v,k=8);q=1/(d+.02);w=(CW[bi[i]]*q[...,None]).sum(1)/q.sum(1)[:,None]
        s.parts.append((m,np.asarray(w)));return m
    def hull(s,y,dy=.05,arms=False):
        t=np.unique(BF['helper-tights']);ok=~np.isin(CD[t],[5,6,7,8,9,10]);p=s.v[t[ok]];p=p[np.abs(p[:,1]-y)<dy];c=np.array([0,(p[:,2].max()+p[:,2].min())/2]);return p[:,[0,2]]-c,c
    def build(s):
        o=s.o;v=s.v;J=s.J;r=s.r;ny=J['neck'][1];hy=J['head'][1];by=J['spine'][1]+.045*s.H/1.74;T=BF['helper-tights'];cd=lambda f:np.bincount(CD[f]).argmax();cen=lambda f:v[f].mean(0);s.by=by
        chin=J['head'];U=lambda *a:[CB.index(x) for x in a]
        # skin: head, neck, forearms, hands
        k=[f for f in BF['body'] if (cd(f) in U('head','neck')) or (cd(f) in U('chest','upperarmL','upperarmR') and cen(f)[1]>ny-.25 and abs(cen(f)[0])<.13*s.H/1.74) or cd(f) in U('forearmL','forearmR','handL','handR') or (o.get('bare') and cd(f) in U('shinL','shinR','footL','footR'))]
        m=sub(v,k,s.skin);V=m.v;n=s.bn[m.src];m.n=n;c=np.repeat(s.skin[None],len(V),0)
        E=v[BF['helper-l-eye']].reshape(-1,3).mean(0);s.E=E;L=hy;top=s.H;ex,ey,ez=abs(E[0]),E[1],E[2];fh=top-ey;s.fh=fh
        mouth=np.array([0,ey-fh*.60,ez+.035]);hd=np.isin(CD[m.src],U('head'));x=np.abs(V[:,0]);yy=(V[:,1]-ey)/fh;fr=V[:,2]-ez
        g=lambda a,b:np.exp(-(a/b)**2)
        ck=g(x-ex*1.25,.026)*g(yy+.33,.16)*(fr>-.01)*hd;ns=g(x,.017)*g(yy+.27,.10)*(fr>.0)*hd;c=mix(c,s.skin*[1.28,.82,.72],np.clip(ck*.55+ns*.55,0,1))
        sk=g(x-ex,.021)*g(yy-.02,.085)*(fr>-.02)*hd;c=mix(c,s.skin*[.52,.44,.42],sk*.55)
        s.mouthy=None
        br=(np.abs(yy-(.175-.05*np.clip((x-ex)/.02,-1,1)**2))<.032+.004*(s.sex=='m'))*(x>.009)*(x<ex+.021)*(fr>0)*hd;c=mix(c,s.hc*.8,br*(.9 if s.sex=='m' else .75))
        ear=(x>.068)*hd;c=mix(c,s.skin*[1.15,.85,.78],ear*.4);c*=1+.10*noise(V*38,1.,3)[:,None]
        cav=np.clip(((V-E*[1,1,1])*0).sum(1),0,1);kn=np.isin(CD[m.src],U('handL','handR'));c=mix(c,s.skin*[.78,.70,.66],kn*.45)
        # lips from the mesh's own mouth bones
        lw=W[m.src][:,[i for i,b in enumerate(BN) if b.startswith('oris')]].sum(1);c=mix(c,s.skin*[.92,.52,.48],np.clip((lw-.55)*2.2,0,1)*(fr>.0)*.75)
        if s.sex=='m':
            jaw=hd*(yy<-.28)*(yy>-1.2)*(fr>-.075);c=mix(c,s.hc*1.3+s.skin*.25,jaw*.5*(1-np.clip((lw-.5)*3,0,1)))
        m.c=c;tg(m,'plain');s.add(m)
        for sd in 'lr':
            e=sub(v,BF[f'helper-{sd}-eye'],lin('#cfc6ba'));q=e.v-e.v.mean(0);rr=np.linalg.norm(q,axis=1).max();d=np.hypot(q[:,0],q[:,1])/rr;fz=q[:,2]>0;e.c=np.where((fz&(d<.62))[:,None],lin('#2c1a10'),e.c);e.c=np.where((fz&(d<.30))[:,None],lin('#050302'),e.c);s.add(tg(e,'plain'))
        # leggings and shoes
        if not o.get('bare'):
            lg=[f for f in T if cd(f) in U('thighL','thighR','shinL','shinR','footL','footR','hips') and cen(f)[1]<s.hem+.05];fo=lambda q,n:.010+.004*np.sin(q[:,1]*95+noise(q*14,1.,5)*3)
            m=shell(v,lg,fo,2,s.lc,0,'suede');s.add(m)
            for sd in 'LR':
                a,b=J['shin'+sd],J['foot'+sd];nn=90;t=np.linspace(.16,.97,nn);ctr=a+(b-a)*t[:,None];pp=v[np.unique(T)];pp=pp[CD[np.unique(T)]==CB.index('shin'+sd)]
                for ph,sg in((0,1),(math.pi,-1)):
                    an=ph+sg*t*2*math.pi*5;path=[]
                    for c0,a0 in zip(ctr,an):
                        d=np.array([math.sin(a0),0,math.cos(a0)]);sl=pp[np.argsort(np.abs(pp[:,1]-c0[1]))[:18]];path.append(c0+d*(max(((sl-c0)@d).max(),.03)+.013))
                    s.add(tg(tube(path,.0042,lin('#8d7350'),4,False),'plain'),w=None)
            sh=[f for f in T if cen(f)[1]<J['footL'][1]+.045 and cd(f) in U('footL','footR','shinL','shinR')];m=shell(v,sh,lambda q,n:.017+.004*noise(q*30,1.,9),3,s.sc,.012,'suede');m.v[:,1]=np.maximum(m.v[:,1],0);s.add(m)
        # tunic: upper shell, then a hung skirt below the belt
        sl=o.get('sleeve',.55);vn=o.get('vneck',.075)
        def inside(f):
            p=cen(f);d=cd(f)
            if d in U('forearmL','forearmR','handL','handR'):
                a=J['forearm'+CB[d][-1]];b=J['hand'+CB[d][-1]];return (p-a)@(b-a)/((b-a)@(b-a))<sl-.0 if d in U('forearmL','forearmR') else False
            if d in U('upperarmL','upperarmR','chest','spine','neck','hips'):return p[1]>by-.05 and p[1]<ny+.015-max(0,(p[2]-J['neck'][2])*1.0)*(1 if abs(p[0])<.07*s.H/1.74 else .3)-(vn if abs(p[0])<.030 and p[2]>0 else 0)
            return False
        up=[f for f in T if inside(f)];ez_=o.get('ease',.017);K=s.H/1.74
        def off(q,n):
            a=np.clip((q[:,1]-by)/.10,0,1);arm=np.abs(q[:,0])>.19*K;sh_=np.clip((q[:,1]-(ny-.16*K))/(.10*K),0,1)*(np.abs(q[:,0])>.09*K);return (1-.62*sh_)*( ez_*(.75+.25*a)+arm*.009+.006*noise(q*[16,7,16],1.,11))
        def puff(q,n):
            z=np.clip(1-np.abs(q[:,1]-(by+.045))/.05,0,1);arm=np.abs(q[:,0])>.20*K;fold=.0055*np.sin(np.arctan2(q[:,0],q[:,2])*17+q[:,1]*13+noise(q*9,1.,12)*3);ar=.0045*np.sin(q[:,1]*85+q[:,0]*30);return n*np.where(arm,ar,z*.019+fold*(1-z*.4)*np.clip((ny-.02-q[:,1])/.15,0,1))[:,None]
        m=shell(v,up,off,5,s.tc,.012,o.get('cloth','suede'),puff);s.shade(m);s.tunic=m
        # skirt
        na=72;th=np.linspace(0,2*math.pi,na,endpoint=False);D=np.stack([np.sin(th),np.cos(th)],1);ys=np.linspace(by+.012,s.hem,20);R=None;VV=[]
        for i,y in enumerate(ys):
            p,c=s.hull(y);h=(p@D.T).max(0);rr=np.array([min(h[j]/max(math.cos(th[j]-a),1e-3) for j in range(na) if math.cos(th[j]-a)>.15) for a in th]);f=i/19;rr=rr+ez_*.9+.035*f*o.get('flare',1);R=rr if R is None else np.maximum(rr,R*.992)
            fold=(.55*np.sin(th*9+1.3*math.sin(3*y)+s.r.uniform(-.05,.05))+.45*np.sin(th*14+2+4*y))*.017*f**.8;sl_=(np.abs(np.sin(th))**14)*.0;q=R+fold+sl_;yy=y+(.012*np.sin(th*5+1)+.008*np.sin(th*13))*f;VV.append(np.stack([c[0]+q*D[:,0],yy,c[1]+q*D[:,1]],1))
        I=[VV[-1]*[.965,1,.965]+[0,.010,0]];A=np.vstack(VV+I);t=[]
        for i in range(20):
            for j in range(na):a=i*na+j;b=i*na+(j+1)%na;t+=[(a,a+na,b),(b,a+na,b+na)]
        m=Mesh(A,t,s.tc);tg(m,o.get('cloth','suede'));m.c[-na:]*=.3;fo=np.concatenate([np.linalg.norm(x[:,[0,2]],axis=1)-np.linalg.norm(x[:,[0,2]],axis=1).mean() for x in VV]+[np.zeros(na)]);s.shade(m);a=np.concatenate([np.full(na,i/19) for i in range(20)]+[np.ones(na)])
        wt=np.zeros((len(A),len(CB)));sx=np.clip(A[:,0]/.14,-1,1)*.5+.5;leg=np.clip(a*1.35-.12,0,.97);wt[:,0]=1-leg;wt[:,CB.index('thighL')]=leg*sx;wt[:,CB.index('thighR')]=leg*(1-sx);s.add(m,w=wt);s.skirt=VV
        # belt
        p,c=s.hull(by);h=(p@D.T).max(0);rr=np.array([min(h[j]/max(math.cos(th[j]-a),1e-3) for j in range(na) if math.cos(th[j]-a)>.15) for a in th])+ez_+.010
        ring=lambda dy,e:np.stack([(rr+e)*D[:,0],by+dy+.004*np.sin(th*2),c[1]+(rr+e)*D[:,1]],1);bc=lin(o.get('belt','#3d2a1b'));A=np.vstack([ring(.021,-.010),ring(.019,.003),ring(0,.005),ring(-.019,.003),ring(-.021,-.012)]);t=[]
        for i in range(4):
            for j in range(na):a=i*na+j;b=i*na+(j+1)%na;t+=[(a,a+na,b),(b,a+na,b+na)]
        s.add(tg(Mesh(A,t,bc),'hide'),'hips');s.rr=rr;s.cz=c[1];fz=c[1]+rr[0]+.004
        s.add(tg(join([tube([(-.012,by,fz),(.0,by-.004,fz+.010),(.014,by+.002,fz)],.012,bc*1.2,7),tube([(.004,by,fz+.006),(.012,by-.07,fz+.016),(.006,by-.16,fz+.017)],[.008,.007,.005],bc*1.3,5),tube([(-.004,by,fz+.006),(-.016,by-.06,fz+.014),(-.022,by-.12,fz+.016)],[.008,.007,.005],bc*1.2,5)]),'hide'),'hips')
        for f in(s.mantle if o.get('mantle') else None,s.pouch,s.necklace if o.get('beads',1) else None,s.trim):
            if f:f()
        s.hairdo()
    def shade(s,m):
        """dirt near the hem, wear on high spots, darker in the folds"""
        q=m.v;d=((q-(np.stack([np.zeros(len(q)),q[:,1],np.zeros(len(q))],1)))[:,[0,2]]);b=1+.16*noise(q*[7,4,7],1.,21)+.08*noise(q*28,1.,22);g=np.clip((s.hem+.16-q[:,1])/.16,0,1)*.35;m.c=m.c*b[:,None];m.c=mix(m.c,lin('#4b3b2a'),g)
        if hasattr(m,'src'):s.add(m)
    def trim(s):
        if not s.o.get('band'):return
        c=lin(s.o['band']);na=72
        for i,hh in s.o.get('rows',((17,.016),(15,.008))):
            a=s.skirt[i]*[1,1,1];n=unit(a*[1,0,1]-[0,0,s.cz]);A=np.vstack([a+n*.0035+[0,hh/2,0],a+n*.0045+[0,-hh/2,0]]);t=[]
            for j in range(na):b=(j+1)%na;t+=[(j,j+na,b),(b,j+na,b+na)]
            m=tg(Mesh(A,t,c),s.o.get('cloth','suede'));wt=np.zeros((len(A),len(CB)));f=i/19;sx=np.clip(A[:,0]/.14,-1,1)*.5+.5;leg=np.clip(f*1.35-.12,0,.97);wt[:,0]=1-leg;wt[:,CB.index('thighL')]=leg*sx;wt[:,CB.index('thighR')]=leg*(1-sx);s.add(m,w=wt)
    def pouch(s):
        x=(-.115 if s.sex=='m' else .12)*s.H/1.74;j=np.argmin(np.abs(np.linspace(0,2*math.pi,72,endpoint=False)-(math.atan2(x,.09)%(2*math.pi))));th=2*math.pi*j/72;R=s.rr[j]+.022;p=np.array([R*math.sin(th),s.by-.055,s.cz+R*math.cos(th)]);b=blob((0,0,0),(.042,.05,.022),s.sc*1.5,12,8);b.c*=(1+.3*noise(b.v*40,1.,3))[:,None];f=blob((0,.022,.004),(.044,.03,.024),s.sc*1.1,12,6)
        s.add(tg(join([b,f]).xf(trs(p,th)),'hide'),'hips')
        if s.sex=='m':
            q=np.array([.13,s.by-.03,s.cz+.07]);j=int((math.atan2(.13,.05))/(2*math.pi)*72);R=s.rr[j]+.018;a=2*math.pi*j/72;q=np.array([R*math.sin(a),s.by,s.cz+R*math.cos(a)]);s.add(tg(join([tube([q+[0,.03,0],q+[.004,-.05,0]],[.011,.013],lin('#6a4a2c'),6),tube([q+[.004,-.05,0],q+[.012,-.13,.0]],[.017,.012],s.sc,6,squash=.5)]),'hide'),'hips')
    def necklace(s):
        J=s.J;c=J['neck']+[0,.0,.0];n=44;P=[];bi=np.unique(np.concatenate([np.unique(BF['helper-tights'])]));vv=s.v[bi]
        for i in range(n):
            a=2*math.pi*i/n;d=np.array([math.sin(a),0,math.cos(a)]);y=c[1]+.012-(.075+.02*(s.sex=='m'))*(math.cos(a)*.5+.5)**2-.0;q=np.array([c[0],y,c[2]]);sl=vv[np.abs(vv[:,1]-y)<.02];sl=sl[(np.abs((sl-q)@np.array([d[2],0,-d[0]]))<.03)];h=((sl-q)@d);h=h[h<.092*s.H/1.74];P.append(q+d*((h.max() if len(h) else .06)+s.o.get('ease',.017)+.012))
        P=np.array(P);
        for _ in range(3):P=(P+np.roll(P,1,0)+np.roll(P,-1,0))/3
        M=[tube(np.vstack([P,P[:1]]),.0026,lin('#3a2a1c'),4,False)]
        for i in list(range(0,10,1))+list(range(n-9,n,1)):
            q=P[i];o=unit(q-c)*[1,0,1]
            if i%2 and not s.o.get('round'):M.append(tube([q+o*.004,q+o*.008-[0,.017,0],q+o*.006-[0,.031,0]],[.0052,.0045,.0006],lin('#d9cba8'),5))
            else:M.append(blob(q+o*.004-[0,.005,0],.0062,lin(s.o.get('bead','#8d3b22')),6,4))
        s.add(tg(join(M),'plain'),'chest')
    def tufts(s,pts,nrm,dirn,L,wd,col,n,seed,tag='hair'):
        r=np.random.default_rng(seed);M=[];c0=[];src=r.integers(0,len(pts),n)
        for i in src:
            p=pts[i];N=nrm[i];d=unit(dirn[i]+r.normal(0,.22,3));l=L*r.uniform(.6,1.25);sd=unit(np.cross(d,N));k=col*r.uniform(.55,1.35);a=p+N*.002;b=p+N*(.35*l)+d*l*.55;e=p+N*(.24*l)+d*l;V=[a-sd*wd/2,a+sd*wd/2,b-sd*wd*.4,b+sd*wd*.4,e];M.append(V);c0.append([k*.45,k*.45,k,k,k*1.25])
        V=np.array(M).reshape(-1,3);t=(np.array([(0,1,2),(1,3,2),(2,3,4)])[None]+np.arange(n)[:,None,None]*5).reshape(-1,3);m=Mesh(V,t,np.array(c0).reshape(-1,3),np.repeat(unit(nrm[src]+dirn[src]*.2),5,0));m.uv=np.tile([(0,0),(.02,0),(0,.05),(.02,.05),(.01,.1)],(n,1))+np.repeat(r.random((n,1)),5,0);return tg(m,tag),src
    def mantle(s):
        v=s.v;J=s.J;ny=J['neck'][1];T=BF['helper-tights'];cen=lambda f:v[f].mean(0);low=lambda x,z:ny-.20-.05*math.sin(x*23+1)-.03*math.sin(x*57)-(.13 if z<J['neck'][2] else 0)
        def ok(f):p=cen(f);d=np.bincount(CD[f]).argmax();return d in[2,3,5,8,1] and p[1]>low(p[0],p[2]) and p[1]<ny+.03-max(0,(p[2]-J['neck'][2])*1.1) and not(abs(p[0]+.0)<.018+.35*max(0,ny-.03-p[1]) and p[2]>J['neck'][2])
        m=shell(v,[f for f in T if ok(f)],lambda q,n:.036+.008*noise(q*12,1.,31),5,s.fc,.02,'hide');m.c*=(1+.25*noise(m.v*9,1.,32))[:,None];s.add(m)
        dr=unit(np.stack([m.v[:,0]*1.2,np.full(len(m.v),-.8),(m.v[:,2]-J['neck'][2])*1.2],1));dr=unit(dr-m.n*(dr*m.n).sum(1,keepdims=True)*.8);a=np.random.default_rng(3);f=m.t[a.integers(0,len(m.t),4200)];b=a.dirichlet([1,1,1],4200);P=(m.v[f]*b[...,None]).sum(1);N=unit((m.n[f]*b[...,None]).sum(1));Dn=unit((dr[f]*b[...,None]).sum(1));t,src=s.tufts(P,N,Dn,.055,.013,s.fc*1.25,4200,8);sv=m.src[f[:,0]][src];s.add(t,w=CW[sv].repeat(5,0))
        z=J['neck']+[0,-.055,0];p=np.array([0,z[1],s.v[np.unique(T)][:,2][np.abs(s.v[np.unique(T)][:,1]-z[1])<.02].max()+.045]);s.add(tg(join([tube([p+[-.035,.004,-.012],p,p+[.035,.004,-.012]],.005,lin('#c9b48a'),6),tube([p+[-.030,.006,-.004],p+[-.008,.012,.010],p+[.006,.004,.012],p+[-.008,-.006,.010],p+[-.030,-.004,-.004]],.003,lin('#3a2618'),5)]),'plain'),'chest')
    def hairdo(s):
        v=s.v;E=s.E;fh=s.fh;ey,ez=E[1],E[2];st=s.o.get('style',{'m':'long','f':'braid'}[s.sex]);H=s.H;cx=ez-.085
        def scalp(p):
            x,y,z=abs(p[0]),(p[1]-ey)/fh,p[2]-ez;line=.60+.05*math.sin(p[0]*140)-.20*max(0,(x-.03)/.04) if z>-.02 else(.56-.38*min(1,(-z-.02)/.03) if z>-.055 else(-.02 if z>-.085 else -.50));return y>line
        f=[q for q in BF['body'] if np.bincount(CD[q]).argmax()==4 and scalp(v[q].mean(0)) and not(abs(v[q].mean(0)[0])>.071 and v[q].mean(0)[1]<ey+.03 and v[q].mean(0)[2]>ez-.11)]
        cr=np.array([0,H-.012,ez-.10])
        def off(q,n):
            a=np.arctan2(q[:,0],q[:,2]-cx);z=q[:,2]-ez;edge=np.clip((-z+.03)/.07,0,1);return .003+edge*(.010+.010*np.clip((q[:,1]-ey)/fh,0,1))+.0028*edge*np.sin(a*27+noise(q*25,1.,41)*2)
        m=shell(v,f,off,2,s.hc,.010,'hair');d=m.v-(cr if st!='braid' else np.array([0,ey-.01,ez-.19]));a=np.arctan2(d[:,0],d[:,2]) if st!='braid' else np.arctan2(d[:,0],d[:,1]);m.uv=np.stack([a*.09,np.linalg.norm(d,axis=1)],1);m.c*=(1+.22*np.sin(a*21+noise(m.v*20,1.,42)*2.))[:,None];s.add(m,'head')
        r=s.r;M=[];capt=cKDTree(m.v);N=int(s.o.get('locks',150))
        if st!='braid':
            L=.05 if st=='short' else .20;src=np.where((m.v[:,2]<ez-.035)&(m.v[:,1]<ey+.095)&(m.v[:,1]>ey-.06))[0];tn=s.tunic;tt_=cKDTree(tn.v);need=.046 if s.o.get('mantle') else .012
            for i in r.choice(src,N):
                p0=m.v[i]+m.n[i]*r.uniform(.001,.007);n=12;ln=(p0[1]-(ey-.06))+L*r.uniform(.75,1.2);wv=r.uniform(0,6.28);o0=unit((p0-[0,p0[1],ez-.095])*[1,0,1]);P=[]
                for j in range(n):
                    f_=j/(n-1);q=p0+np.array([0,-ln*f_,0])+o0*(.010*math.sin(3.1*f_))+np.cross(o0,[0,1,0])*.006*math.sin(wv+f_*7)
                    for _ in range(2):
                        dd,ix=capt.query(q);h=(q-m.v[ix])@m.n[ix]
                        if dd<.04 and h<.004:q=q+m.n[ix]*(.005-h)
                        dd,ix=tt_.query(q);h=(q-tn.v[ix])@tn.n[ix]
                        if dd<.10 and h<need:q=q+tn.n[ix]*(need-h)
                    P.append(q)
                p=np.array(P)
                for _ in range(3):p[1:-1]=p[1:-1]*.4+(p[2:]+p[:-2])*.3
                tt=np.linspace(0,1,n);wd=.020*r.uniform(.7,1.3)*np.clip(1.2-tt**4*1.15,.05,1)*np.clip(tt*6+.35,0,1);c=s.hc*r.uniform(.7,1.4);T_=unit(np.gradient(p,axis=0));o_=unit((p-np.array([0,ey-.05,ez-.095]))*[1,.3,1]);sd=unit(np.cross(T_,o_));V=np.stack([p-sd*wd[:,None]/2,p+o_*.004,p+sd*wd[:,None]/2],1).reshape(-1,3);t=[]
                for j in range(n-1):
                    for k in(0,1):b=j*3+k;t+=[(b,b+1,b+3),(b+1,b+4,b+3)]
                x=Mesh(V,t,np.repeat(c[None]*(.75+.4*np.sin(tt*3)[:,None]),3,0));
                if (x.n*np.repeat(o_,3,0)).sum()<0:x=Mesh(V,np.array(t)[:,::-1],x.c)
                x.n=unit(np.repeat(o_,3,0)+np.tile([[-.4],[0],[.4]],(n,1))*np.repeat(sd,3,0));l=np.r_[0,np.cumsum(np.linalg.norm(np.diff(p,axis=0),axis=1))];u0=r.random();x.uv=np.stack([np.tile([0,.5,1],n)*.026+u0,np.repeat(l,3)+u0],1);M.append(tg(x,'hair'))
            x=join(M);nk=np.clip((s.J['head'][1]+.02-x.v[:,1])/.10,0,1);w=np.zeros((len(x.v),len(CB)));w[:,4]=1-nk*.65;w[:,2]=nk*.65;s.add(x,w=w)
        if st=='braid':
            b=np.array([0,ey-fh*.35,ez-.158]);k=26;t=np.linspace(0,1,k);P=np.stack([.045*t**1.4*0+.02*np.sin(t*3),b[1]-.36*t,b[2]-.012-.045*np.clip(t*3,0,1)+.0*t],1);tt=[]
            for ph in range(3):
                a=t*math.pi*2*4.2+ph*2*math.pi/3;p=P+np.stack([np.sin(a)*.014,0*a,np.cos(a*2+.5)*.008],1)*(1-.45*t)[:,None];y=tube(p,.0135*(1-.45*t),s.hc*(1+.15*ph)*(.8+.4*(np.sin(a)*.5+.5))[:,None],7);tt.append(tg(y,'hair'))
            e=P[-1];tt.append(tg(tube([e+[0,.012,0],e-[0,.012,0]],.0115,lin('#8d3b22'),8),'plain'));tt.append(tg(tube([e-[0,.01,0],e-[0,.045,0]],[.008,.002],s.hc,6),'hair'));x=join(tt);nk=np.clip((s.J['head'][1]+.05-x.v[:,1])/.12,0,1);w=np.zeros((len(x.v),len(CB)));w[:,4]=1-nk*.8;w[:,2]=nk*.8;s.add(x,w=w)
        if s.sex=='m' and s.o.get('beard',1):
            L=s.o.get('beard',1);hf=[q for q in BF['body'] if np.bincount(CD[q]).argmax() in(4,3)];b=sub(v,hf,s.hc);b.n=s.bn[b.src];lw=W[b.src][:,[i for i,z in enumerate(BN) if z.startswith('oris')]].sum(1);yy=(b.v[:,1]-ey)/fh;x=np.abs(b.v[:,0]);z=b.v[:,2]-ez
            on=((yy<-.36-.10*np.clip((.045-x)/.03,0,1))|((yy<-.40)&(yy>-.60)&(x<.034)&(lw<.5)&(z>0)))&(yy>-1.02)&(z>-.075)&(lw<.45)&~((x<.030)&(yy>-.74)&(yy<-.55))&(b.n[:,1]>-.95)|((yy<-.05)&(yy>-.45)&(z<-.050)&(z>-.078)&(x>.055));fc=b.t[on[b.t].all(1)];q=np.random.default_rng(5);n=int(2600);ff=fc[q.integers(0,len(fc),n)];u=q.dirichlet([1,1,1],n);P=(b.v[ff]*u[...,None]).sum(1);N=unit((b.n[ff]*u[...,None]).sum(1));D=np.tile([0,-1.,.12],(n,1))+N*.12+np.stack([-P[:,0]*3.,np.zeros(n),np.zeros(n)],1);D=unit(D);t,_=s.tufts(P,N*np.array([1,.3,1]),D,(.019)*L,.0055,s.hc*1.1,n,6);s.add(t,'head')
    def posed(s,R=None):
        """R {bone:3x3}; linear blend"""
        G=[]
        for i,b in enumerate(CB):
            A=G[CP[i]] if CP[i] is not None else np.eye(4)
            if R and b in R:M=np.eye(4);M[:3,:3]=R[b];M[:3,3]=s.J[b]-R[b]@s.J[b];A=A@M
            G.append(A)
        G=np.array(G);O=[]
        for m,w in s.parts:
            w=w/np.maximum(w.sum(1,keepdims=True),1e-6);A=np.einsum('vb,bij->vij',w,G);x=Mesh(np.einsum('vij,vj->vi',A[:,:3,:3],m.v)+A[:,:3,3],m.t,m.c,unit(np.einsum('vij,vj->vi',A[:,:3,:3],m.n)),uv=m.uv);x.k=m.k;O.append(x)
        return join(O)
X,Y,Z=(1,0,0),(0,1,0),(0,0,1)
WALK=lambda a=1:{'thighL':rot(X,-27*a),'shinL':rot(X,9),'footL':rot(X,4),'thighR':rot(X,19*a),'shinR':rot(X,24),'footR':rot(X,12),'upperarmL':rot(X,21*a),'forearmL':rot(X,-8),'upperarmR':rot(X,-22*a),'forearmR':rot(X,-20),'spine':rot(X,3),'chest':rot(Y,5*a),'hips':rot(Y,-4*a)}
STAND={'thighR':rot(X,-5)@rot(Z,-2),'forearmL':rot(X,-12),'forearmR':rot(X,-14),'chest':rot(X,-2),'head':rot(Y,8)}
ETH={'caucasian':.45,'african':.25,'asian':.30}
def man(**k):return Person(**{**dict(sex='m',muscle='max',weight='average',seed=2,mantle=1,hem=.50,tunic='#8f7452',band=None),**k})
def woman(**k):return Person(**{**dict(sex='f',seed=4,hem=.36,tunic='#a89a7c',cloth='cloth',band='#7c3a22',legs='#7a6248',skin='#a87752',hair='#2f1f15',flare=1.2,sleeve=.35),**k})
def child(**k):return Person(**{**dict(sex='f',age='child',seed=11,hem=.62,vneck=.03,tunic='#a48a62',legs='#75603f',skin='#a06f4c',hair_=0,mantle=0,beads=0,sleeve=.45,flare=.8),**{a:b for a,b in k.items()}})
def elder(**k):return man(**{**dict(age='old',muscle='average',seed=13,mantle=1,fur='#7a6a58',grey=.8,tunic='#7d6b52',hem=.40,beard=1.9,eth={'caucasian':1.}),**k})
def eldress(**k):return woman(**{**dict(age='old',seed=15,cloth='cloth',tunic='#8f8064',band='#6b4a2c',grey=.75,hem=.24,eth={'caucasian':.6,'asian':.4}),**k})
if __name__=='__main__':
    import time;t0=time.time();a,b=man(),woman();F=[a,b,child(),elder(),eldress()];print('built',round(time.time()-t0,1),[(round(p.H,2),sum(len(m.t) for m,_ in p.parts)) for p in F])
    scene_reset(bg=('#b8c4cc',.75),ground=None,sun=4.2);g=box((-60,-.3,-60),(60,0,60),lin('#8d7a5c'));place_real(tg(g,'earth'),TX,'g');import bpy;bpy.data.lights['sun'].color=(1,.94,.86)
    which=sys.argv[1] if len(sys.argv)>1 else 'full'
    if which=='five':
        for i,p in enumerate(F):place_real(p.posed(STAND),TX,'p',trs((-1.75+i*.87,0,0),.2-.1*i))
        shot('/tmp/five.png',(0,1.3,5.6),(0,.86,0),(1500,860),56,40)
    elif which=='full':
        place_real(a.posed(STAND),TX,'a',trs((-1.05,0,0),.25));place_real(b.posed(STAND),TX,'b',trs((-.05,0,0),-.15));place_real(a.posed(WALK()),TX,'c',trs((.95,0,0),1.1));place_real(b.posed(WALK(-1)),TX,'d',trs((1.75,0,-.1),2.6));shot('/tmp/folk.png',(.35,1.35,5.2),(.35,.88,0),(1500,900),56,40)
    else:
        place_real(a.posed(STAND),TX,'a',trs((-.27,0,0),.25));place_real(b.posed(STAND),TX,'b',trs((.27,0,0),-.35));shot('/tmp/folk_face.png',(0,1.55,2.0),(0,1.44,0),(1400,850),62,48)
