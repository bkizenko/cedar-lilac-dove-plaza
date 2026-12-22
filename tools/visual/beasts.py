"""Wild animals of the Old Stone Age, sculpted as one skin plus hair locks. Metres, +Y up, facing +X, lod 0..2.
python3 beasts.py <texdir> <out.png>"""
import sys
sys.path[:0]=['people','/home/claude/mh','.']
import folk
from stone import *
def V(*a):return np.array(a,float)
def spline(P,n):
    P=np.asarray(P,float);t=np.r_[0,np.cumsum(np.linalg.norm(np.diff(P,axis=0),axis=1))];from scipy.interpolate import CubicSpline;return CubicSpline(t,P)(np.linspace(0,t[-1],n))
def chainc(f,P,R,k,sz=1.):
    for a,b,r0,r1 in zip(P,P[1:],R,R[1:]):f.cone(a,b,r0,r1,k,sz)
def locks(f,v,t,n,seed,length,flow,color,wd=.05,lift=.35,weight=None,seg=3,soft=0.):
    """pointed locks of hair laid along the flow field and kept outside the skin"""
    q=np.random.default_rng(seed);a,b,c=(v[t[:,i]] for i in range(3));A=np.linalg.norm(np.cross(b-a,c-a),axis=1);mid=(a+b+c)/3;A=A*(weight(mid) if weight else 1);i=q.choice(len(t),n,p=A/A.sum());r=np.sqrt(q.random(n))[:,None];s=q.random(n)[:,None];p=a[i]*(1-r)+b[i]*r*(1-s)+c[i]*r*s
    g=grad(f,p,.01);L=length(p,g)*q.uniform(.6,1.25,n);kp=L>(.004 if soft==0 else .019);p,g,L=p[kp],g[kp],L[kp];n=len(p);d=flow(p,g);d=unit(d+q.normal(0,.13,(n,3)));d=unit(d-g*(d*g).sum(1,keepdims=True)*.85);sd=unit(np.cross(d,g));w=np.minimum(wd*q.uniform(.7,1.3,n),L*.45)
    P=[];x=p-g*(.004 if soft==0 else .002)
    for j in range(seg+1):
        u=j/seg;y=p+d*(L*u)[:,None]+g*(L*lift*u*(1-.55*u))[:,None]+V(0,-1,0)*(L*.22*u*u)[:,None];e=f(y);y=y+g*np.clip((.006+.012*j)*(1 if soft==0 else .17)-e,0,.2)[:,None];P.append(y)
    C=color(p,g)*q.uniform(.72+.14*soft,1.28-.14*soft,n)[:,None];VV=[];CC=[];UV=[];u0=q.random((n,1))
    for j in range(seg):
        ww=w*(1.,1.05,.72,.5)[j];tone=1+((.50,.82,1.08,1.15)[j]-1)*(1-.55*soft)
        for sg in(-1,1):VV.append(P[j]+sd*(sg*ww/2)[:,None]);CC.append(C*tone);UV.append(np.concatenate([u0+sg*.03,u0+(L*j/seg)[:,None]],1))
    VV.append(P[-1]);CC.append(C*1.25);UV.append(np.concatenate([u0,u0+L[:,None]],1));m=2*seg+1;X=np.stack(VV,1).reshape(-1,3);T=[]
    for j in range(seg-1):T+=[(2*j,2*j+1,2*j+2),(2*j+1,2*j+3,2*j+2)]
    T.append((2*seg-2,2*seg-1,2*seg));T=(np.array(T)[None]+np.arange(n)[:,None,None]*m).reshape(-1,3);M=Mesh(X,T,np.stack(CC,1).reshape(-1,3));tn=np.cross(X[T[:,1]]-X[T[:,0]],X[T[:,2]]-X[T[:,0]]);G_=np.repeat(g,m,0)
    if (tn*G_[T[:,0]]).sum()<0:M.t=T[:,::-1]
    M.n=unit(G_+.35*np.repeat(d,m,0));M.uv=np.stack(UV,1).reshape(-1,2);return folk.tg(M,'hair')
def skin(f,paint,lod,tg_,res,unitk):
    lo,hi=f.bounds();key=id(f)
    if key not in skin.c:skin.c[key]=isosurface(f,lo,hi,res)
    v,t=skin.c[key];v2,t2=decimate(v,t,tg_[lod]);n=grad(f,v2,.004*unitk);m=Mesh(v2,t2,paint(v2,n)*(ao(f,v2,n,unitk)**1.1)[:,None],n);m.uv=np.stack([v2[:,2]+v2[:,0]*.5,v2[:,1]],1);return folk.tg(m,'plain'),v,t
skin.c={}
def eye(c,r,col,s,lod):return folk.tg(join([blob(c,(r,r,r*.8),lin(col),12,8),blob(V(*c)+V(r*.18,0,s*r*.42),(r*.55,r*.55,r*.45),lin('#050403'),10,6)]),'plain') if lod==0 else Mesh()
def flat_ear(a,b,w,col,s,lod,curl=.25,side=None):
    a,b=V(*a),V(*b);n=(7,4,3)[lod];d=b-a;sd=unit(np.cross(d,[0,0,s])) if side is None else unit(V(*side)*V(1,1,s));up_=unit(np.cross(sd,d));up_=up_*np.sign(up_[0] if side else up_[2]*s);O=[]
    for u in np.linspace(0,1,n):ww=w*math.sin(math.pi*(u*.80+.20))**.8*(1-u**4);O.append([a+d*u+sd*ww*x+(V(0,0,s)*(-abs(x)*ww*curl*2+.02*ww) if side is None else up_*abs(x)*ww*curl*2) for x in(-.5,0,.5)])
    G_=np.array(O);fr=V(0,0,s) if side is None else up_;m=sheet(G_,col,fr);k=Mesh(m.v-fr*.006,m.t[:,::-1],m.c*.7);return folk.tg(join([m,k]),'plain')
# ------------------------------------------------------------------ mammoth
def mammoth(lod,young=False):
    if 'm' not in BODY:
        f=Sdf();k=.20
        f.ell((.62,1.92,0),(.86,.86,.66),k);f.ell((-.20,1.86,0),(.96,.76,.70),k);f.ell((-1.02,1.68,0),(.60,.70,.57),k);f.ell((.72,2.52,0),(.62,.44,.34),.3);f.cone((.95,2.25,0),(1.55,2.42,0),.58,.46,k,.86)
        f.ell((1.62,2.95,0),(.33,.44,.31),.16,-.12);f.ell((1.80,2.45,0),(.33,.50,.33),.16);f.ell((1.62,2.10,0),(.30,.26,.24),.14)
        chainc(f,[(1.98,2.42,0),(2.20,2.02,0),(2.33,1.55,0),(2.34,1.08,0),(2.26,.66,0),(2.32,.36,0),(2.50,.27,0)],[.25,.21,.17,.14,.115,.095,.075],.07)
        for s in(-1,1):
            f.cone((1.90,2.30,s*.17),(2.10,1.88,s*.23),.17,.125,.10);o=.10*s
            f.ell((.70,1.75,s*.42),(.40,.66,.24),.16);chainc(f,[(.70,1.35,s*.43),(.72+o,.78,s*.43),(.74+o*1.8,.16,s*.44)],[.32,.225,.215],.08);f.ell((.78+o*1.8,.10,s*.44),(.26,.11,.235),.06)
            f.ell((-.98,1.45,s*.36),(.44,.60,.25),.16);chainc(f,[(-.92,1.20,s*.40),(-.86-o,.74,s*.40),(-.98-o*1.8,.18,s*.40)],[.33,.215,.195],.08);f.ell((-.93-o*1.8,.10,s*.40),(.24,.11,.215),.06)
            f.ell((1.97,2.52,s*.24),(.12,.07,.08),.08)
        f.cone((-1.52,2.02,0),(-1.70,1.55,0),.12,.05,.08);f.cone((-1.70,1.55,0),(-1.70,1.15,0),.05,.025,.03);BODY['m']=f
    f=BODY['m'];D,M_,R=lin('#2b201a'),lin('#4a372a'),lin('#6b5140')
    def paint(p,n):c=mix(M_,D,np.clip(.45+.6*noise(p,1.6,3)+(1.4-p[:,1])*.35,0,1));tr=np.clip((p[:,0]-2.05)*4,0,1)*(p[:,1]<2.1);c=mix(c,lin('#5b4a3e'),tr*.6);return c*(1+.10*noise(p,6,4)+.22*np.sin(p[:,1]*42)*tr*.6)[:,None]*(1-.35*np.clip(.25-p[:,1],0,1)*2)[:,None]
    body,v,t=skin(f,paint,lod,(9000,2600,420),.040,3.);P=[body];F=[]
    for s in(-1,1):
        T=spline([(2.06,1.98,s*.23),(2.24,1.55,s*.36),(2.62,1.16,s*.60),(3.12,1.02,s*.72),(3.55,1.28,s*.64),(3.70,1.74,s*.40),(3.56,2.08,s*.17)],(34,14,7)[lod]);u=np.linspace(0,1,len(T));T=T if not young else T[0]+(T-T[0])*.16;ic=mix(lin('#d8c8a2'),lin('#a68a5c'),np.clip(.55-u*1.4,0,1))*(1+.10*noise(T,3,5))[:,None];P.append(folk.tg(tube(T,(.098*(1-u**1.7*.86))*(.7 if young else 1),ic,(14,8,5)[lod]),'plain'))
        P.append(flat_ear((1.50,2.62,s*.36),(1.30,2.28,s*.52),.30,M_*.9,s,lod));P.append(eye((2.045,2.50,s*.262),.036,'#4a2c16',s,lod))
        if lod<2:
            for fx,w in((.78+.18*s,.235),(-.93-.18*s,.215)):
                for a in(-.9,-.3,.3,.9):
                    if lod==0:P.append(folk.tg(blob((fx+math.cos(a)*w*1.02,.085,s*(.44 if fx>0 else .40)+math.sin(a)*w*.98),(.035,.055,.05),lin('#8b7a62'),8,5),'plain'))
    y=lambda p:p[:,1]
    def ln(p,g):
        x,h=p[:,0],p[:,1];L=.30+.34*np.clip((2.0-h)*1.1,0,1)*(h>1.0)*(x<1.4);L=np.where(h<1.0,.10+.28*np.clip((h-.25)/.75,0,1),L);hd=(x>1.35)&(h>2.0);L=np.where(hd,.20+.22*np.clip((h-3.0)*4,0,1),L);tr=(x>2.02)&(h<2.3);L=np.where(tr,.07,L);L=np.where((x>1.25)&(x<1.95)&(h<2.15)&(h>1.6),.48,L);L=np.where(h<.22,0,L);return np.where((np.abs(p[:,0]-2.05)<.1)&(np.abs(h-2.5)<.11)&(np.abs(p[:,2])>.18),0,L)
    fl=lambda p,g:np.stack([np.where(p[:,0]>1.5,.25,-.42),np.full(len(p),-1.),.10*np.sign(p[:,2])],1)
    col=lambda p,g:mix(mix(M_,R,np.clip(.45+.9*noise(p,1.1,7)+.35*(p[:,1]-1.6),0,1)),D*1.2,np.clip((1.15-p[:,1])*1.2+.4*noise(p,2.2,9),0,.85))
    N=(9500,1500,0)[lod]
    if N:
        F.append(locks(f,v,t,N,5,ln,fl,col,(.072,.20)[lod],.20,lambda m:1+1.6*(m[:,0]>1.3)-.8*(m[:,1]<.9),3 if lod==0 else 2))
        sk=lambda m:((m[:,1]>1.05)&(m[:,1]<1.75)&(m[:,0]<1.5))*1.+1e-6;F.append(locks(f,v,t,N//4,6,lambda p,g:np.where((p[:,1]>1.05)&(p[:,1]<1.75)&(p[:,0]<1.5),.72,0),lambda p,g:np.stack([-.15+0*p[:,0],-1+0*p[:,0],.05*np.sign(p[:,2])],1),lambda p,g:col(p,g)*.85,(.085,.24)[lod],.10,sk,3 if lod==0 else 2))
        q=np.random.default_rng(3)
        for _ in range((60,14)[lod]):a=q.uniform(0,TAU);o=V(-1.70+.03*math.cos(a),1.25-q.random()*.12,.03*math.sin(a));F.append(folk.tg(ribbon([o,o+[q.normal(0,.03),-.22,q.normal(0,.03)],o+[q.normal(0,.06),-.46,q.normal(0,.06)]],[.03*(1+lod),.026*(1+lod),0],D*q.uniform(.8,1.7),side=(math.sin(a),0,math.cos(a))),'hair'))
    k=.42 if young else 1.
    m,h=join(P),join(F)
    for x in(m,h):
        if len(x.t):x.v=x.v*k*(V(.92,1,1) if young else 1)
    return m,h
# ------------------------------------------------------------------ reindeer
def reindeer(lod,sex='m'):
    ma=sex=='m';key='r'+sex
    if key not in BODY:
        f=Sdf();k=.06;b=1. if ma else .90
        f.ell((.27,.93,0),(.29,.265*b,.185*b),k);f.ell((-.05,.915,0),(.34,.245*b,.205*b),k);f.ell((-.36,.95,0),(.25,.225*b,.175*b),k);f.ell((.32,1.13,0),(.18,.09,.065),.08);f.ell((-.42,1.10,0),(.14,.07,.09),.06)
        chainc(f,[(.40,1.00,0),(.62,1.08,0),(.83,1.19,0)],[.185*b,.145*b,.098],k,.76)
        f.ell((.87,1.225,0),(.105,.085,.072),.04,-.5);f.cone((.92,1.20,0),(1.13,1.055,0),.074,.050,.04,.86);f.ell((1.145,1.05,0),(.052,.048,.047),.025,-.4);f.cone((.90,1.12,0),(1.09,1.025,0),.050,.030,.03,.8)
        for s in(-1,1):
            o=.085*s;f.ell((.27,.88,s*.10),(.12,.19,.065),.05,-.2);chainc(f,[(.27,.78,s*.105),(.31+o,.47,s*.105),(.29+o*1.5,.17,s*.105),(.33+o*1.5,.075,s*.105)],[.075,.036,.025,.028],.03);f.ell((.31+o,.47,s*.105),(.036,.05,.034),.02)
            f.ell((-.37,.88,s*.095),(.17,.20,.08),.05,.3);chainc(f,[(-.34,.78,s*.105),(-.27-o,.65,s*.11),(-.47-o,.46,s*.105),(-.43-o*1.4,.17,s*.105),(-.38-o*1.4,.075,s*.105)],[.12,.072,.035,.025,.028],.03);f.ell((-.485-o,.47,s*.105),(.034,.05,.028),.02)
            f.ell((.945,1.225,s*.060),(.03,.018,.014),.03)
        f.cone((-.60,1.03,0),(-.68,.94,0),.040,.022,.03);BODY[key]=f
    f=BODY[key];B,G_,P_,L_=lin('#5f4c3c'),lin('#84715d'),lin('#cfc5b2'),lin('#3f3229')
    def coat(p,g):
        x,y=p[:,0],p[:,1];nz=noise(p,3.2,3);c=mix(G_,B,np.clip((y-.86)*2.6+.35*nz+.25*np.clip(g[:,1],0,1),0,1));c=mix(c,L_,np.clip((.70-y)*7,0,1));c=mix(c,P_,np.clip((.80-y)*6,0,1)*(y>.62)*np.clip(-g[:,1]*1.4,0,1));nk=np.clip((x-.36)*6,0,1)*np.clip((.87-x)*9,0,1);c=mix(c,P_,nk*np.clip(.95-.5*np.clip(g[:,1],0,1)+.3*nz,0,1)*(.95 if ma else .7));c=mix(c,P_,np.clip((-.52-x)*9,0,1)*(y>.78));c=mix(c,B*.85,np.clip((x-.86)*14,0,1));c=mix(c,P_*.72,np.clip((x-1.10)*30,0,1)*.8);c=mix(c,P_*.8,np.clip((.17-y)*18,0,1)*(y>.075));return c
    def paint(p,g):
        c=coat(p,g)*(1+.09*noise(p,18,5))[:,None];c=mix(c,lin('#1c1714'),(p[:,1]<.062)*1.)
        for s in(-1,1):c=mix(c,lin('#15100e'),np.clip(1.6-np.linalg.norm((p-V(1.178,1.062,s*.026))/.014,axis=1),0,1)*.9)
        return c
    body,v,t=skin(f,paint,lod,(7000,1700,320),.0145,1.);P=[body];F=[]
    for s in(-1,1):
        P.append(eye((.955,1.218,s*.066),.0145,'#1d120c',s,lod));P.append(flat_ear((.80,1.275,s*.055),(.70,1.315,s*.185),.075,G_,s,lod,.4))
        for hx,hz in((.33+.105*s,.105),(-.38-.098*s,.105)):
            for z in((-1,1) if lod==0 else (0,)):P.append(folk.tg(blob((hx+.025,.030,s*hz+z*.022),(.055,.032,.021*(1 if z else 2)),lin('#231d19'),(10,6,4)[lod],(6,4,3)[lod]),'plain'))
        h=.80 if ma else .46;n=(20,8,4)[lod];O=V(.835,1.295,s*.042);X=lambda *a:O+V(*a)*[h,h,h]*V(1,1,s);bc=lin('#8a6d50');sd=(8,5,3)[lod]
        beam=spline([X(0,0,0),X(-.10,.17,.09),X(-.25,.42,.20),X(-.27,.70,.28),X(-.12,.93,.28),X(.06,1.06,.21)],n);u=np.linspace(0,1,n);cc=mix(bc*.8,bc*1.55,u);P.append(folk.tg(tube(beam,.034*(1-.72*u)*(.65+.35*h),cc,sd),'plain'));at=lambda q:beam[int(q*(n-1))]
        def tine(q,pts,r,flat=1.):A_=at(q);W_=spline([A_]+[A_+V(*p)*h*V(1,1,s) for p in pts],(8,4,3)[lod]);uu=np.linspace(0,1,len(W_));P.append(folk.tg(tube(W_,1.45*r*(1-.85*uu)*(.65+.35*h),mix(bc,bc*1.7,uu),sd,squash=flat),'plain'));return W_
        W_=tine(.02,[(.12,.05,-.012),(.27,.055,-.030)],.018)
        if ma and s==1:
            e=W_[-1];q=np.array([e+V(-.10,-.03,0),e+V(-.03,.045,0),e+V(.05,.055,0),e+V(.075,.0,0),e+V(.03,-.05,0),e+V(-.06,-.065,0)]);c0=q.mean(0);R_=[np.vstack([c0+(q-c0)*k_+V(0,0,z_) for k_ in(1,.55,.02)]).reshape(3,6,3) for z_ in(.008,-.008)]
            for r_,z_ in zip(R_,(1,-1)):P.append(folk.tg(sheet(np.concatenate([r_,r_[:,:1]],1),bc*1.25,(0,0,z_)),'plain'))
        tine(.17,[(.13,.08,.03),(.24,.20,.05)],.017);tine(.24,[(.10,.05,.05),(.20,.06,.09)],.012);tine(.55,[(-.08,.04,.0),(-.15,.13,.0)],.012)
        for q_,a in((.74,(-.05,.20)),(.84,(.0,.21)),(.92,(.05,.17))):tine(q_,[(a[0]*.5,a[1]*.5,.0),(a[0],a[1],-.02)],.011)
    ln=lambda p,g:np.where(p[:,1]<.42,0,np.where(p[:,0]>.86,.011,.034+.012*(p[:,1]<.8)))*np.where(np.linalg.norm(np.abs(p)-V(.955,1.218,.066),axis=1)<.03,0,1)
    fl=lambda p,g:np.stack([-np.ones(len(p)),-.35-.8*np.clip((.75-p[:,1])*4,0,1),0*p[:,0]],1);N=(15000,1100,0)[lod]
    if N:
        F.append(locks(f,v,t,N,8,ln,fl,lambda p,g:coat(p,g)*1.06,(.0085,.045)[lod],.05,None,2,1.))
        nkz=lambda p:(p[:,0]>.44)&(p[:,0]<.84)&(p[:,1]<1.10)&(p[:,1]>.80);F.append(locks(f,v,t,int(N*(.12 if ma else .04)),9,lambda p,g:np.where(nkz(p)&(g[:,1]<.1),.125 if ma else .06,0),lambda p,g:np.stack([-.25+0*p[:,0],-np.ones(len(p)),0*p[:,0]],1),lambda p,g:mix(P_,G_,.15)*np.ones((len(p),1)),(.012,.06)[lod],.06,lambda m:nkz(m)*1.+1e-6,3 if lod==0 else 2,.8))
        q=np.random.default_rng(4)
        for _ in range((50,8)[lod]):o=V(-.66,.98,0)+q.normal(0,.016,3);F.append(folk.tg(ribbon([o,o+[-.03,-.05,0],o+[-.03+q.normal(0,.015),-.12,q.normal(0,.02)]],[.012*(1+lod*2),.010*(1+lod*2),0],P_*q.uniform(.8,1.15),side=(0,0,1)),'hair'))
    m,h_=join(P),join(F);k=1. if ma else .86
    for x in(m,h_):
        if len(x.t):x.v=x.v*k
    return m,h_
# ------------------------------------------------------------------ wolf
def wolf(lod,coat_='grey'):
    if 'w' not in BODY:
        f=Sdf();k=.045
        f.ell((.20,.625,0),(.21,.185,.118),k);f.ell((-.04,.645,0),(.24,.150,.115),k);f.ell((-.26,.675,0),(.18,.112,.092),k);f.ell((-.40,.665,0),(.14,.125,.095),k);f.ell((.20,.79,0),(.13,.05,.055),.05)
        chainc(f,[(.30,.70,0),(.43,.755,0),(.555,.800,0)],[.142,.122,.100],k,.84)
        f.ell((.61,.825,0),(.095,.076,.080),.03,-.1);f.ell((.655,.802,0),(.062,.058,.062),.03);f.cone((.68,.800,0),(.812,.773,0),.050,.034,.022,.88);f.ell((.822,.774,0),(.020,.024,.025),.014);f.cone((.65,.752,0),(.795,.733,0),.038,.021,.014,.88)
        for s in(-1,1):
            o=.085*s;f.ell((.22,.60,s*.075),(.07,.13,.045),.035,-.2);chainc(f,[(.20,.53,s*.078),(.17+o*.5,.40,s*.080),(.20+o*1.15,.13,s*.078),(.215+o*1.25,.045,s*.078)],[.055,.037,.022,.024],.02);f.ell((.245+o*1.25,.028,s*.078),(.044,.027,.031),.015)
            f.ell((-.38,.60,s*.070),(.105,.125,.050),.035,.25);chainc(f,[(-.36,.54,s*.078),(-.30-o*.4,.41,s*.082),(-.46-o*.9,.25,s*.080),(-.435-o*1.1,.05,s*.078)],[.082,.050,.024,.022],.02);f.ell((-.475-o*.9,.255,s*.080),(.018,.030,.017),.012);f.ell((-.405-o*1.1,.027,s*.078),(.042,.026,.030),.015)
            f.ell((.69,.835,s*.040),(.028,.014,.014),.018);f.ell((.60,.785,s*.056),(.055,.050,.032),.03)
        chainc(f,[(-.51,.72,0),(-.585,.63,0),(-.62,.49,0),(-.615,.34,0)],[.036,.048,.050,.018],.03);BODY['w']=f
    f=BODY['w'];A_=dict(grey=('#3a3632','#7d756a','#c9bda6','#8f7657'),pale=('#8c8678','#bdb5a3','#ddd5c3','#b3a184'),dark=('#1c1a19','#3f3a36','#7a7064','#4c4037'))[coat_];K,M_,P_,T_=map(lin,A_)
    def coat(p,g):
        x,y=p[:,0],p[:,1];nz=noise(p,7,3);c=mix(M_,K,np.clip((y-.72)*7*(x<.5)+.6*nz-.1+.5*np.clip(g[:,1],0,1),0,1)*(x<.56));c=mix(c,P_,np.clip((.60-y)*9,0,1)*(y>.46)*(np.abs(x)<.36));c=mix(c,T_,np.clip((.50-y)*9,0,1)*(np.abs(x+.02)<.62)*(x>-.56));c=mix(c,P_*.95,np.clip((.20-y)*8,0,.6)*(x>-.55));hd=np.clip((x-.52)*14,0,1);c=mix(c,mix(M_,T_,.35),hd*.8);c=mix(c,P_,hd*np.clip((.785-y)*30,0,1));c=mix(c,P_,hd*np.clip(1-np.abs(x-.65)/.05,0,1)*(np.abs(p[:,2])>.045)*.8);c=mix(c,K,np.clip((.40-y)*12,0,1)*(x<-.575));return c
    def paint(p,g):
        c=coat(p,g)*(1+.10*noise(p,26,5))[:,None];c=mix(c,lin('#0f0c0b'),np.clip((p[:,0]-.818)*120,0,1)*(p[:,1]>.758));c=mix(c,lin('#1c1512'),np.clip(1-np.abs(p[:,1]-(.763-(p[:,0]-.70)*.14))/.0045,0,1)*(p[:,0]>.69)*.8)
        for s in(-1,1):c=mix(c,K*.6,np.clip(1.7-np.linalg.norm((p-V(.695,.829,s*.047))/V(.020,.012,.016),axis=1),0,1)*.9)
        return c
    body,v,t=skin(f,paint,lod,(7000,1600,300),.0088,.8);P=[body];F=[]
    for s in(-1,1):
        P.append(eye((.698,.829,s*.0465),.0112,'#b5832f',s,lod));P.append(flat_ear((.572,.846,s*.050),(.578,.968,s*.080),.100,mix(M_,K,.35)*.9,s,lod,.35,(-.45,0,1.)))
        if lod==0:
            for px in(.245+.106*s,-.405-.094*s):
                for z in(-1.5,-.5,.5,1.5):P.append(folk.tg(blob((px+.040,.016,s*.078+z*.0135),(.012,.007,.005),lin('#1a1614'),6,4),'plain'))
    def ln(p,g):
        x,y=p[:,0],p[:,1];L=np.full(len(p),.040);L=np.where((x>.18)&(x<.56),.060,L);L=np.where(x<-.53,.070,L);L=np.where((y<.48)&(x>-.55),.013,L);L=np.where((y<.10)|((y<.24)&(x>-.55)),0.009,L);L=np.where(x>.60,.013,L);L=np.where(x>.70,.007,L);L=np.where((x>.52)&(x<.63)&(np.abs(p[:,2])>.045)&(y<.83),.055,L);return np.where((x>.80)|(np.linalg.norm(np.abs(p)-V(.698,.829,.0465),axis=1)<.020),0,L)
    fl=lambda p,g:np.stack([-np.ones(len(p))*np.where(p[:,0]<-.54,.25,1),-.40-.9*np.clip((.52-p[:,1])*6,0,1)-1.2*(p[:,0]<-.54),0*p[:,0]],1);N=(18000,1200,0)[lod]
    if N:F.append(locks(f,v,t,N,12,ln,fl,lambda p,g:coat(p,g)*1.08,(.0075,.042)[lod],.09,None,2,1.))
    return join(P),join(F)
BODY={}
BEASTS={'mammoth':mammoth,'mammoth_calf':lambda l:mammoth(l,True),'reindeer_bull':reindeer,'reindeer_cow':lambda l:reindeer(l,'f'),'wolf_grey':wolf,'wolf_pale':lambda l:wolf(l,'pale'),'wolf_dark':lambda l:wolf(l,'dark')}
def put_(ms,tex,M,name='b'):
    for m in ms:
        if len(m.t):place_real(m,tex,name,M)
if __name__=='__main__':
    sc=scene_reset(bg=('#b9c5cc',1.0),ground=None,sun=4.8);import bpy;g=box((-80,-.3,-80),(80,0,80),lin('#8d7a5c'));TX=sys.argv[1];place_real(folk.tg(g,'earth'),TX,'g');sn=bpy.data.objects['sun'];sn.data.color=(1,.93,.84);sn.rotation_euler=(math.radians(52),0,math.radians(-35))
    import time;W=sys.argv[3] if len(sys.argv)>3 else 'all'
    L=dict(mammoth=[('mammoth',-.4,0,0)],reindeer=[('reindeer_bull',-.95,0,-.35),('reindeer_cow',1.05,-.2,-.5)],wolf=[('wolf_grey',-.8,0,-.4),('wolf_pale',.75,.1,-.6)])[W]
    for k,x,z,a in L:t0=time.time();b=BEASTS[k](0);print(k,[len(m.t) for m in b],round(time.time()-t0,1));put_(b,TX,trs((x,0,z),a))
    c=dict(mammoth=((3.2,2.0,11.5),(.4,1.65,0)),reindeer=((1.2,1.5,6.4),(.1,1.05,0)),wolf=((1.0,1.0,4.3),(.05,.50,0)))[W];shot(sys.argv[2],c[0],c[1],(1100,800),50,40)
