"""Goat, sheep and cattle sculpted over the live rig's rest joints (skeletons.json from export-skeletons.mjs)."""
from hwkit import *
from scipy.spatial import cKDTree
HERE=os.path.dirname(os.path.abspath(__file__));SK=json.load(open(os.environ.get('HW_SKEL',HERE+'/skeletons.json')))
COATS={
 'goat':{'a':dict(back='#4a3527',flank='#6e5038',belly='#a58f73',legs='#2c221b',face='#3a2a20',blaze='#cdbb9c',muz='#8d7a66',patch='#d8ccb4',pt=.0,horn='#6d5f4b'),'b':dict(back='#b9a582',flank='#cbb995',belly='#ddd0b4',legs='#8a745a',face='#a48d6b',blaze='#e2d8c2',muz='#6b5648',patch='#5a4331',pt=.35,horn='#7a6b54')},
 'sheep':{'a':dict(back='#cfc4a8',flank='#d6ccb2',belly='#b3a88f',legs='#3f342b',face='#3b3129',blaze='#5c4d40',muz='#2a221d',patch='#bfb294',pt=0,horn='#8d7c61'),'b':dict(back='#6a4f3a',flank='#7d6049',belly='#8f7459',legs='#33271f',face='#30251e',blaze='#4a3a2e',muz='#231b16',patch='#5a422f',pt=0,horn='#7b6b53')},
 'cattle':{'a':dict(back='#5a3a28',flank='#6d4a34',belly='#8d6f55',legs='#40291d',face='#4e3324',blaze='#7c5a42',muz='#c9b093',patch='#d9cdb8',pt=0,horn='#cbbd9b'),'b':dict(back='#3a2f29',flank='#463930',belly='#6b5848',legs='#2a211c',face='#352a24',blaze='#d6cab4',muz='#a99680',patch='#d3c7b1',pt=.2,horn='#c3b592')}}
def flow(p,n,k):
    """lie of the hair: nose to poll on the face, back and down over neck and barrel, straight down the legs"""
    U,L=k['U'],k['L'];hd,S,hs=k['head'];n0,n1=k['neck'];y=p[:,1]/U;d=np.stack([np.full(len(p),-1.),-.35-.9*np.clip(-y*1.6+.15,0,1),np.zeros(len(p))],1)
    leg=np.clip((-.13-y)*7,0,1)[:,None];d=d*(1-leg)+np.array([-.12,-1,0])*leg;a=np.clip((p-n0)@(n1-n0)/((n1-n0)@(n1-n0)),0,1)[:,None];d=d*(1-a)+(unit(n0-n1)+np.array([0,-.45,0]))*a
    q=(p-hd[:3,3])@hd[:3,:3];hx=q[:,0]/k['hl'];h=np.clip((hx+.05)*6,0,1)[:,None]*np.clip((1.75-np.hypot(q[:,1]/S[1][2],q[:,2]/S[1][3])/hs)*3,0,1)[:,None]*(hx<1.3)[:,None];d=d*(1-h)+(-hd[:3,0]+hd[:3,1]*.25)*h
    d=d+.35*np.stack([noise(p,5/U,s) for s in(3,4,5)],1);d=unit(d);return unit(d-n*(d*n).sum(1,keepdims=True)),hx,h[:,0]
def strands(p,d,f,ln,steps,seed):
    """noise smeared along the hair direction"""
    o=0
    for s in np.linspace(-ln,ln,steps):o=o+fast(p+d*s,f,seed)
    return o/math.sqrt(steps)*1.6
def surface(p,n,k):
    """per texel colour and shading normal"""
    C=[];N=[]
    for i in range(0,len(p),400000):
        q,m=p[i:i+400000],n[i:i+400000];g=grad(k['body'],q,.0022*k['U']);U=k['U'];d,hx,on=flow(q,g,k);b=np.cross(g,d);tex=k['w'];e=tex*.4
        def height(a):return .62*strands(a,d,1/tex,tex*8,21,7)+.34*strands(a,d,.28/tex,tex*22,17,13)
        if k['wool']:
            base_=height;hw_=1-np.clip((hx+.02)*8,0,1)*on;lw=np.clip((q[:,1]/U+.21)*14,0,1)*hw_
            def height(a,_b=base_):
                w1=np.stack([fast(a,60,s) for s in(31,32,33)],1)*.006;return _b(a)*(1-.75*lw)+lw*(1.25*np.abs(fast(a+w1,95,41))+.9*np.abs(fast(a+w1*1.6,210,42))-.75)*1.5
        h0=height(q);hd_=height(q+d*e);hb=height(q+b*e);nose=on*np.clip((hx-.90)*14,0,1);short=1-.55*on;amp=tex*.46*short*(1-nose)*(1+2.6*lw if k['wool'] else 1)
        gr=(d*((hd_-h0)*amp/e)[:,None]+b*((hb-h0)*amp/e)[:,None])
        if nose.max()>0:
            cb=noise(q,190/U,3);cx=np.stack([noise(q+np.eye(3)[a]*.0012*U,190/U,3)-cb for a in range(3)],1)*.0009/.0012;gr=gr+cx*nose[:,None]
        c=k['paint'](q,g);t=np.clip(.5+.42*h0,0,1);c=c*(.80+.36*t)[:,None]*(1-.10*np.clip(-h0,0,1))[:,None];c=c*(1+.07*noise(q,2.4/U,21))[:,None]
        y=(q[:,1]-k['feet'])/U;dust=np.clip(.55-y*3.6,0,1)*.45*(.6+.4*noise(q,18/U,8));c=mix(c,lin('#7d6a4c'),dust);c=c*(1-.25*nose)[:,None];C.append(c);N.append(unit(g-gr))
    return np.vstack(C),np.vstack(N)
def build(sp_id,sex,young,coat,fleece=1.,targets=(2300,620,130),res=None,hires=0,tex=None):
    K=SK[f'{sp_id}_{sex}'];sp=K['spec'];L=K['L'];B={b['id']:np.array(b['m']).reshape(4,4).T for b in K['bones']};P=lambda i:B[i][:3,3]
    U=L/.8;C={k:(lin(v) if isinstance(v,str) else v) for k,v in COATS[sp_id][coat].items()};male=sex=='m' and not young;wool=sp_id=='sheep' and fleece>0;cow=sp_id=='cattle'
    bulk=1.0+(.08 if male else 0)-(.10 if young else 0);f=Sdf();k=.05*U
    # barrel from the rig's own cross sections, so clothing/packs still fit
    T=sp['T']
    for (s0,t0,b0,w0),(s1,t1,b1,w1) in zip(T,T[1:]):
        for h in(0,.33,.66):
            s,t,b,w=(x+(y-x)*h for x,y in((s0,s1),(t0,t1),(b0,b1),(w0,w1)));belly=1+(.05 if not male and not young else 0)*math.exp(-((s+.05)/.2)**2);f.ell((s*L*(.93 if s>.3 else 1),(t+b*belly)/2,0),((.115 if s<.3 else .075)*L,(t-b*belly)/2*.98,w*bulk*1.02),k*.8)
    f.ell((T[-1][0]*L*.93,(T[-1][1]+T[-1][2])/2+.02*U,0),(.045*L,.10*U,T[-1][3]*1.0*bulk),k) # breast
    # spine/withers/hip points give the back its landmarks
    f.ell((.33*L,T[5][1]-.012*U,0),(.10*L,.028*U,.03*U),.03*U);f.ell((-.36*L,T[1][1]-.02*U,0),(.09*L,.035*U,.055*U*bulk),.03*U)
    if cow:
        for z in(-1,1):f.ell((-.33*L,T[1][1]-.05,z*.15),(.09,.035,.045),.07)
        f.ell((.41*L,-.25,0),(.12,.09,.04),.07);f.ell((.50*L,-.08,0),(.08,.17,.035),.07) # dewlap/brisket
    nk=B['neck'];hd=B['head'];n0,n1=P('neck'),P('head');r0,r1=sp['neck']['r0'],sp['neck']['r1'];thick=1.18 if male else .88 if young else 1.0
    f.cone(n0-nk[:3,0]*.06*U,n0+(n1-n0)*.5,r0[0]*.92*thick,(r0[0]*.42+r1[0]*.55)*thick,k,.76);f.cone(n0+(n1-n0)*.45,n1+hd[:3,0]*.02*U,(r0[0]*.42+r1[0]*.55)*thick,r1[0]*.95*thick,k*.8,.78)
    if male and cow:f.ell(n0+(n1-n0)*.45+np.array([0,.09,0]),(.24,.10,.10),.08,.15)
    # legs: shoulder and haunch masses, then bone by bone
    for s in(-1,1):
        for g,leg in(('fore',sp['fore']),('hind',sp['hind'])):
            u,m,c,h=(P(f'{g}{x}{s}') for x in 'UMCH');R,r=leg['r'];R*=(1.08 if male else 1);z=np.array([0,0,s*1.]);foot=np.array([h[0]+.022*U,K['feetY'][f'{g}H{s}'],h[2]])
            if g=='fore':
                f.ell(u+np.array([.02*U,.035*U,0])-z*.004*U,(.085*U,.125*U,.040*U*bulk),.045*U,-.25);f.cone(u,m,R*1.55,R*1.18,.04*U,.8);f.ell(m+np.array([-.022*U,.014*U,0]),(.03*U,.035*U,.024*U),.02*U)
                f.cone(m,m+(c-m)*.45,R*1.12,R*.86,.025*U);f.cone(m+(c-m)*.4,c,R*.84,r*.98,.02*U);f.ell(c,(r*1.22,r*1.35,r*1.12),.014*U)
            else:
                f.ell(u+np.array([-.02*U,-.03*U,0])-z*.002*U,(.12*U,.15*U,.055*U*bulk),.05*U,.30);f.cone(u+np.array([-.01*U,-.05*U,0]),m,R*2.05,R*1.35,.045*U,.74);f.cone(m,m+(c-m)*.55,R*1.38,R*.86,.03*U,.85);f.cone(m+(c-m)*.5,c,R*.82,r*.92,.02*U)
                f.ell(c+np.array([-.010*U,.010*U,0]),(r*1.05,r*1.5,r*.98),.012*U,-.3);f.cone(c+np.array([-.012*U,.012*U,0]),m+(c-m)*.62+np.array([-.02*U,0,0]),r*.45,r*.5,.012*U)
            f.cone(c,h,r*.86,r*.80,.014*U,.86);f.ell(h,(r*1.12,r*1.02,r*1.05),.012*U);f.cone(h,h+(foot-h)*.62,r*.86,r*.98,.01*U)
    # head in its own frame
    hs=1.0+(0.0 if not young else .12);H=lambda x,y,z:hd[:3,3]+hd[:3,0]*x*hs+hd[:3,1]*y*hs+np.array([0,0,z*hs]);hp=math.atan2(hd[1,0],hd[0,0]);S=sp['head']['sec'];hl=sp['head']['len'];e=.018*U
    for a,b in zip(S,S[1:]):
        for t in(0,.5):q=[x+(y-x)*t for x,y in zip(a,b)];f.ell(H(q[0],q[1],0),(hl*.17*hs,q[2]*.98*hs,q[3]*.98*hs),e,hp)
    q=S[-1];f.ell(H(q[0]-.004*U,q[1],0),(hl*.10*hs,q[2]*(1.16 if cow else 1.04)*hs,q[3]*(1.32 if cow else 1.10)*hs),e,hp)
    ey=sp['head']['eye']
    for s in(-1,1):
        if not hires:f.ell(H(ey[0]-.012*U,ey[1]+S[1][2]*.36,s*S[1][3]*.60),(hl*.13,S[1][2]*(.17 if not hires else .10),S[1][3]*((.27 if not cow else .20) if not hires else .15)),.030*U,hp) # brow
        f.ell(H(S[1][0]*.95,S[1][1]-S[1][2]*.45,s*S[1][3]*.5),(hl*.17,S[1][2]*.52,S[1][3]*.42),.02*U,hp) # cheek
    # tail root
    tb=P('tail');td=np.array([-1,-.15,0]) if not cow else np.array([-1,-1.5,0]);td=unit(td);tl=sp['tail']['len']
    if not cow:
        if sp_id=='goat':f.cone(tb,tb+unit([-1,.55,0])*tl*.8,.026,.010,.02,.7)
        else:f.cone(tb+np.array([0,-.02,0]),tb+np.array([-.05,-tl*.8,0]),.036,.024,.02,.7)
    if not male and not young:
        f.ell((-.27*L,T[2][2]*.86-.02*U,0),(.085*U*(1.25 if cow else .8),.055*U*(1.25 if cow else .8),.055*U*(1.2 if cow else .8)),.025*U)
    EYE={}
    if hires:
        for s in(-1,1):
            z=np.array([0,0,s*1.])
            f.ell(P(f'foreU{s}')+np.array([-.05*L,.02*U,0])+z*.012*U,(.055*U,.07*U,.022*U),.03*U,.5)             # triceps
            f.ell(P(f'hindU{s}')+np.array([.055*L,-.055*U,0])+z*.010*U,(.05*U,.10*U,.026*U),.035*U,.45)           # stifle fold
            for g_ in('fore','hind'):h_=P(f'{g_}H{s}');f.ell(h_+np.array([-.020*U,-.004*U,s*.007*U]),(.0085*U,.011*U,.007*U),.004*U);f.ell(h_+np.array([-.020*U,-.004*U,-s*.007*U]),(.0085*U,.011*U,.007*U),.004*U) # dewclaws
            zz=np.linspace(.02*U,.30*U,400);l_=np.stack([H(ey[0],ey[1]*(.42 if not cow else .62)+S[1][2]*.04,0)+[0,0,s*z_] for z_ in zz]);E_=l_[np.argmax(f(l_)>0)];EYE[s]=E_;fx=hd[:3,0];fy=hd[:3,1]
            f.cut(E_+z*.003*U,(.0185*U,.0105*U,.0085*U),.008*U,hp)
            for sg_,rr_ in((1,.0042),):                                                                  # lids follow the eyeball
                a_=np.linspace(-1,1,5);pl=[E_+fx*(.0175*U*q)+fy*sg_*.0092*U*(1-q*q)**.6+z*(-.0010*U-.0035*U*q*q) for q in a_]
                for u_,v_ in zip(pl,pl[1:]):f.cone(u_,v_,rr_*U*.8,rr_*U*.8,.0035*U)
            q_=S[-1];f.cut(H(q_[0]+hl*.055,q_[1]+q_[2]*.32,s*q_[3]*(.74 if cow else .62)),(.0105*U,.0065*U,.0075*U),.006*U,hp+.5) # nostril
            f.ell(H(q_[0]+hl*.035,q_[1]+q_[2]*.52,s*q_[3]*(.72 if cow else .60)),(.013*U,.005*U,.010*U),.007*U,hp+.4)
            f.cut(H(hl*.86,S[-1][1]-S[-1][2]*.42,s*S[-1][3]*1.05),(hl*.16,.0026*U,.010*U),.005*U,hp-.05)           # mouth
            f.cut(H(hl*.58,S[2][1]-S[2][2]*.15,s*S[2][3]*1.55),(hl*.16,S[2][2]*.35,S[2][3]*.42),.020*U,hp)         # hollow below cheekbone
    body=f
    if wool:
        rng=np.random.default_rng(4);pts=rng.uniform([-1.1*L/1.6,-.4,-.3],[.9*L,.55,.3],(3000,3));tree=cKDTree(pts);zone=Sdf()
        for s,t,b,w in T:zone.ell((s*L*.98,(t+b)/2,0),(.14*L,(t-b)/2+.012,w+.012),.06)
        zone.cone(n0,n0+(n1-n0)*.80,r0[0]*1.10,r1[0]*1.28,.05,.85)
        for s in(-1,1):zone.ell(P(f'foreU{s}')+[0,.02,0],(.07,.10,.045),.05);zone.ell(P(f'hindU{s}')+[-.02,-.04,0],(.105,.125,.055),.05)
        def body(q,_f=f):
            d,_=tree.query(q,k=1,distance_upper_bound=.09);d=np.where(np.isfinite(d),d,.09);w=zone(q)-.022*fleece-.017*fleece*np.sqrt(np.clip(1-(d/.050)**2,0,1));b=_f(q);h=np.clip(.5+.5*(b-w)/.012,0,1);return b*(1-h)+w*h-.012*h*(1-h)
    lo,hi=f.bounds();v,t=isosurface(body,lo,hi,res or ((.0085*U if not wool else .009) if not hires else .0052*U));lods=[]
    if young:pass
    feet=min(K['feetY'].values())
    def paint(p,n):
        nz=noise(p,7/U,1);fine=noise(p,34/U,5);up=n[:,1];x=p[:,0]/L;y=p[:,1]/U
        c=mix(C['flank'],C['back'],np.clip(.5+up*.75+nz*.25+ (y-.08)*2,0,1));c=mix(c,C['belly'],np.clip((-up-.15+nz*.2)*1.5,0,1)*(p[:,1]<.02*U)*np.clip((y+.36)*8,0,1))
        leg=np.clip((-.19-y+nz*.03)*9,0,1);c=mix(c,C['legs'],leg)
        # head zones measured along the head axis
        q=(p-hd[:3,3])@hd[:3,:3];hx=q[:,0]/(hl*hs);onhead=np.clip((hx+.12)*7,0,1)*np.clip((1.75-np.hypot(q[:,1]/S[1][2],q[:,2]/S[1][3])/hs)*3,0,1)*(hx<1.3);c=mix(c,C['face'],onhead)
        c=mix(c,C['blaze'],onhead*np.clip((q[:,1]/(S[1][2]*hs)-.35)*3,0,1)*np.clip(1-np.abs(q[:,2])/(S[1][3]*.5*hs),0,1)*(hx>.12)*(1 if sp_id!='sheep' else .5));c=mix(c,C['muz'],onhead*np.clip((hx-.80+nz*.03)*9,0,1))
        for s in(-1,1):nd=np.linalg.norm((p-H(S[-1][0]+.008*U,S[-1][1]+S[-1][2]*.25,s*S[-1][3]*.55))/(.014*U),axis=1);c=mix(c,lin('#17100d'),np.clip(1.5-nd,0,1)*.85)
        c=mix(c,lin('#2a1c16'),np.clip(1-np.abs(q[:,1]-(S[-1][1]-S[-1][2]*.30)*hs)/(.007*U),0,1)*onhead*(hx>.68)*.6) # mouth line
        if C['pt']>0:c=mix(c,C['patch'],np.clip((noise(p,3.1/U,9)+(.16*noise(p,13/U,2)+.10*noise(p,60/U,6) if hires else 0)-.28+C['pt']*.3)*(7 if not hires else 16),0,1)*(1-leg)*(1-onhead))
        if sp_id=='goat' and coat=='a':c=mix(c,lin('#1f1814'),np.clip(1-np.abs(p[:,2])/(.022*U),0,1)*(up>.5)*(1-onhead)) # eel stripe
        if wool:
            w=np.clip((.012-(zone(p)-.045*fleece))*60,0,1);d,_=tree.query(p);wc=mix(C['belly']*.72,mix(C['flank'],C['back'],nz*.5+.5)*1.08,np.clip(1.25-d/.034,0,1));c=mix(c,wc,w*(1-onhead*(hx>.05)))
        return c*(1+.10*nz+.09*fine)[:,None]*(ao(body,p,n,U)**(1.15-.75*onhead))[:,None]
    ids=[b['id'] for b in K['bones']];ix={i:n for n,i in enumerate(ids)}
    def skin(p,force=None):
        if force is not None:j=np.zeros((len(p),4),int);j[:,0]=ix[force];w=np.zeros((len(p),4));w[:,0]=1;return j,w
        D=np.full((len(p),len(ids)),1e3)
        def seg(i,a,b,r):
            a,b=np.asarray(a,float),np.asarray(b,float);d=b-a;h=np.clip((p-a)@d/(d@d+1e-9),0,1);D[:,ix[i]]=np.minimum(D[:,ix[i]],np.linalg.norm(p-a-h[:,None]*d,axis=1)/r)
        seg('torso',(-.40*L,.03*U,0),(.34*L,.02*U,0),.17*U);seg('neck',n0,n1,r0[0]);seg('head',H(.03*U,0,0),H(hl,S[-1][1],0),S[1][2]);seg('tail',tb+unit([-1,-.1,0])*.03*U,tb+unit([-1,.3 if sp_id=='goat' else -2,0])*tl,.03*U)
        for s in(-1,1):
            for g,leg in(('fore',sp['fore']),('hind',sp['hind'])):
                u,m,c,h=(P(f'{g}{x}{s}') for x in 'UMCH');R,r=leg['r'];seg(f'{g}U{s}',u+(m-u)*.25,m,R*1.25);seg(f'{g}M{s}',m,c,R*.95);seg(f'{g}C{s}',c,h,r);seg(f'{g}H{s}',h,h+(0,-.05*U,0),r)
                for x in 'UMCH':D[np.sign(p[:,2])==-s,ix[f'{g}{x}{s}']]=1e3
        W=1/(D+.05)**7;j=np.argsort(-W,1)[:,:4];w=np.take_along_axis(W,j,1);w[w<w[:,:1]*.03]=0;return j,w/w.sum(1,keepdims=True)
    def sk(m,bone=None):m.j,m.w=skin(m.v,bone);return m
    gloss=[];ctx=dict(body=body,paint=paint,U=U,L=L,H=H,hl=hl*hs,head=(hd,S,hs),neck=(n0,n1),wool=wool,feet=feet,eyes=EYE,zone=zone if wool else None)
    for li,target in enumerate(targets):
        V,TT=decimate(v,t,hires if hires and li==0 else target)
        if hires and li==0 and tex:
            n=grad(body,V,.004*U);V2,T2,uv,src=unwrap(V,TT);N2=n[src];y_,x_,p_,nn_,ta_,bi_=texels(V2,T2,uv,N2,tex['size'])
            q_=p_.copy()
            q_=q_-nn_*np.clip(body(q_),-.02*U,.02*U)[:,None]
            col,nrm=surface(q_,nn_,dict(body=body,paint=paint,U=U,L=L,H=H,hl=hl*hs,head=(hd,S,hs),sp=sp_id,legs=[(P(f'{g}{x}{s}')) for g in('fore','hind') for s in(-1,1) for x in 'UMCH'],w=.0021*U**.5*(1 if cow else 1.7),wool=wool,male=male,neck=(n0,n1),feet=min(K['feetY'].values())))
            nt=np.stack([(nrm*ta_).sum(1),(nrm*bi_).sum(1),np.maximum(.2,(nrm*nn_).sum(1))],1);nt=unit(nt);sz=tex['size'];A=np.zeros((sz,sz,3));Bm=np.zeros((sz,sz,3));mk=np.zeros((sz,sz),bool);A[y_,x_]=srgb(col);Bm[y_,x_]=nt*.5+.5;mk[y_,x_]=True;A=dilate(A,mk);Bm=dilate(Bm,mk);A[:max(4,sz//170),:max(4,sz//170)]=1;Bm[:max(4,sz//170),:max(4,sz//170)]=(.5,.5,1)
            from PIL import Image
            Image.fromarray((A[::-1]*255+.5).astype('u1')).save(tex['base']);Image.fromarray((Bm[::-1]*255+.5).astype('u1')).save(tex['normal']);m0=Mesh(V2,T2,(1,1,1),N2);m0.uv=uv;sk(m0);parts=[m0]
        else:n=grad(body,V,.004*U)
        if not(hires and li==0 and tex):
            mn=Mesh(V,TT).n;n=unit((.25 if wool else 1)*n*((n*mn).sum(1,keepdims=True)>0)+(1. if wool else .35)*mn);parts=[sk(Mesh(V,TT,paint(V,n),n))]
        ear=sp['head']['ear']
        for s in(-1,1):
            b=B[f'ear{s}'];el=ear['len']*(1.2 if young else 1)*(1.4 if not cow else 1.12);out=unit(np.array([-.14,.05 if not cow else -.02,s*1.]));up=unit(np.cross(out,[1,0,0])*s);up=up*np.sign(up[1]);fw=unit(np.cross(up,out)*s);fw=fw*np.sign(fw[0]);nu,nv=((9,8),(5,4),(3,2),(2,1))[li] if hires or li else (6,5);Vv=[];Cc=[]
            for sd_ in(0,1):
                for iu in range(nu+1):
                    u=iu/nu;wd=ear['w']*1.45*(.42+1.5*u-.35*u*u)*(1-u**3.2)**.75 if u<1 else .0;c0=b[:3,3]+out*(el*u-.012*U)+np.array([0,-.16*el*u*u,0])
                    for iv in range(nv+1):
                        v_=iv/nv*2-1;cup=ear['w']*(1.05*(1-.55*u))*(1-v_*v_);q_=c0+up*wd*v_*.62-fw*cup*.62+(fw if sd_ else -fw)*.0016*U*(1-abs(v_)**4);Vv.append(q_);Cc.append(mix(mix(C['face'],lin('#8f6557'),.40)*(.34+.42*u),C['belly']*.9,abs(v_)**3) if sd_ else C['face']*(.82+.2*u))
            n1_=(nu+1)*(nv+1);Tt=[]
            for sd_ in(0,1):
                for iu in range(nu):
                    for iv in range(nv):
                        a_=sd_*n1_+iu*(nv+1)+iv;q4=[(a_,a_+1,a_+nv+1),(a_+1,a_+nv+2,a_+nv+1)];Tt+=q4 if sd_ else [x[::-1] for x in q4]
            m=Mesh(Vv,Tt,Cc)
            if (m.n[n1_:]@fw).mean()<0:m=Mesh(Vv,np.array(Tt)[:,::-1],Cc)
            parts.append(sk(m,f'ear{s}'))
            if hires and li==0 and tex:
                rg_=np.random.default_rng(7);P0=np.array(Vv)[n1_:].reshape(nu+1,nv+1,3)
                for _ in range(46):
                    iu=rg_.integers(1,nu-1);ed=rg_.choice([0,nv]);o_=P0[iu,ed]+(P0[iu+1,ed]-P0[iu,ed])*rg_.random();dr=unit(out*.8+(up*(1 if ed else -1))*.45+rg_.normal(0,.18,3)+[0,-.25,0]);ln_=el*rg_.uniform(.10,.20);parts.append(sk(ribbon([o_,o_+dr*ln_*.6,o_+dr*ln_-[0,ln_*.2,0]],[.0028*U,.0022*U,0],C['face']*rg_.uniform(.8,1.7),side=fw),f'ear{s}'))
            # hooves: two claws
            for g in('fore','hind'):
                h=P(f'{g}H{s}');fy=K['feetY'][f'{g}H{s}'];r=sp[g]['r'][1];hc=lin('#211c18');top=fy+.040*U
                for zz in((-1,1) if li==0 else (0,)):
                    w_=r*(.52 if li==0 else 1.05);x0=h[0]+.004*U;zc=h[2]+zz*r*.50
                    if li>=len(targets)-1:break
                    Vh=[(x0-r*.95,fy,zc-w_),(x0+r*1.75,fy,zc-w_*.62),(x0+r*1.75,fy,zc+w_*.62),(x0-r*.95,fy,zc+w_),(x0-r*.75,top,zc-w_*.82),(x0+r*.80,top,zc-w_*.62),(x0+r*.80,top,zc+w_*.62),(x0-r*.75,top,zc+w_*.82)]
                    parts.append(sk(Mesh(Vh,[(0,2,1),(0,3,2),(4,5,6),(4,6,7),(0,1,5),(0,5,4),(1,2,6),(1,6,5),(2,3,7),(2,7,6),(3,0,4),(3,4,7)],[hc]*4+[hc*1.5]*4).flat(),f'{g}H{s}'))
            if li==0:
                e_=EYE[s]-np.array([0,0,s*(.0060 if not cow else .0040)*U*(1 if tex else 1.35)]) if EYE else H(ey[0]+.004*U,ey[1]+S[1][2]*.12,s*S[1][3]*.83);r_=((1.28 if tex else 1.02) if EYE else 1)*.0112*U*((1.0 if not EYE else .92) if not cow else 1.0);(gloss if hires else parts).append(sk(blob(e_,(r_,r_*(.85 if not EYE else .92),r_*(.62 if not EYE else .85)),(lin('#15100c') if not EYE else lin('#2e1b10')) if sp_id!='goat' else lin('#b98a35' if not EYE else '#7a5a26'),12 if hires else 6,8 if hires else 4),'head'))
                if sp_id=='goat':(gloss if hires else parts).append(sk(blob(e_+np.array([0,0,s*r_*(.42 if not EYE else .60)]),(r_*.62,r_*(.22 if not EYE else .26),r_*(.3 if not EYE else .36)),lin('#0c0907'),5 if not EYE else 10,3 if not EYE else 6),'head'))
            # horns
            hf=0 if young else ({'goat':(1,.55),'sheep':(1,0),'cattle':(1.05,.85)}[sp_id][0 if male else 1])
            if hf:
                N=((34 if sp_id!='cattle' else 18) if hires else 13,7,4,3)[li];uu=np.linspace(0,1,N);base=H(.018*U,S[0][2]*.72,s*S[0][3]*.42)
                if sp_id=='goat':Lh=.34*hf;pth=np.array([base+hd[:3,1]*0+np.array([.04*u-.62*u*u,.92*u-.42*u*u,s*(.10*u+.34*u*u)])*Lh for u in uu]);rad=.021*(1-.88*uu)*(.7+.3*hf);sq=.62;rg=(.13*np.sin(uu*N*math.pi*1.0) if not(hires and li==0) else .10*np.tile([1,-.2,-1],N)[:N]*(1-uu)**.5)
                elif sp_id=='sheep':an=uu*4.9;Rr=.092*(1-.45*uu);pth=np.array([base+np.array([-.045-.0*u+R_*math.cos(a+1.4)*1.0,-.035+R_*math.sin(a+1.4),s*(.03+.115*u)]) for a,R_,u in zip(an,Rr,uu)]);rad=.036*(1-.80*uu);sq=.75;rg=(.10*np.sin(uu*N*math.pi) if not(hires and li==0) else .08*np.tile([1,-.2,-1],N)[:N])
                else:Lh=.30*hf;pth=np.array([base+np.array([.10*u+.34*u*u,.10*u+.42*u*u,s*(.86*u-.36*u*u)])*Lh for u in uu]);rad=.032*(1-.86*uu)*(1.15 if male else .85);sq=1;rg=None
                hc=C['horn'];cc=mix(hc*.72,hc*1.05,uu) if sp_id!='cattle' else mix(hc,lin('#2b231d'),np.clip((uu-.62)*3.4,0,1));cc=cc*(1+(0 if rg is None else 1)*(.18*np.cos(uu*N*math.pi) if not(hires and li==0) else (0*uu if rg is None else rg*3.2)))[:,None];parts.append(sk(tube(pth,rad,cc,(7,5,3,3)[li],True,sq,ridge=rg),'hornL' if s<0 else 'hornR'))
            if not male and not young and li==0:
                for xx in(-1,1):
                    q_=np.array([-.27*L+xx*.025*U,T[2][2]*.86-.085*U*(1 if cow else .78),s*.022*U]);parts.append(sk(tube([q_+[0,.02*U,0],q_],[.008*U,.005*U],lin('#a97c68'),4),'torso'))
        if cow:
            u=np.linspace(0,1,(9,6,3,3)[li]);pth=np.array([tb+np.array([-.13*min(1,x*3.2)-.01*x,-tl*x+.015,0]) for x in u]);rd=np.where(u<.74,.021*(1-.5*u),.030*np.sin(np.clip((u-.68)/.32,0,1)*math.pi*.92)+.004);parts.append(sk(tube(pth,rd,mix(C['back'],lin('#1b1410'),np.clip((u-.62)*5,0,1)),(6,5,3,3)[li]),'tail'))
        if hires and li==0 and cow:
            rg_=np.random.default_rng(3);e0_=pth[int(len(pth)*.66)]
            for _ in range(130):
                a_=rg_.uniform(0,6.28);o_=e0_+np.array([math.cos(a_)*.012,-rg_.uniform(0,.12),math.sin(a_)*.012]);ln_=rg_.uniform(.14,.30);sp_=rg_.uniform(.02,.075);q3=np.array([math.cos(a_)*sp_,-ln_,math.sin(a_)*sp_]);parts.append(sk(ribbon([o_,o_+q3*[.9,.45,.9],o_+q3*[.75,1,.75]],[.006,.0055,0],lin('#1d1511')*rg_.uniform(.7,2.6),side=[math.sin(a_),0,-math.cos(a_)]),'tail'))
            top_=H(.02*U,S[0][2]*.95,0)
            for _ in range(90):
                o_=top_+np.array([rg_.normal(0,.022),rg_.normal(-.004,.008),rg_.normal(0,.034)]);dr=hd[:3,0]*rg_.uniform(.6,1)+hd[:3,1]*rg_.uniform(.1,.5)+np.array([0,0,rg_.normal(0,.35)]);ln_=rg_.uniform(.05,.10);parts.append(sk(ribbon([o_,o_+dr*ln_*.6,o_+dr*ln_+hd[:3,1]*-.02],[.006,.005,0],C['face']*rg_.uniform(.8,1.8),side=[0,0,1]),'head'))
        if hires and li==0 and sp_id=='goat' and not young and not tex:
            ctx['beard']=(H(hl*.80,S[-1][1]-S[-1][2]*.80,0),hl*.10,1.5 if male else .85);ctx['tail']=tb
        elif hires and li==0 and sp_id=='goat' and not young:
            rg_=np.random.default_rng(5);bl=1.5 if male else .85
            for _ in range(120):
                a_=H(hl*rg_.uniform(.70,.90),S[-1][1]-S[-1][2]*.80,rg_.normal(0,.007));q3=np.array([-.03+rg_.normal(0,.014),-.095*bl*rg_.uniform(.55,1.1),rg_.normal(0,.014)]);parts.append(sk(ribbon([a_,a_+q3*[.3,.55,.6],a_+q3],[.0042,.0036,0],C['face']*rg_.uniform(.55,1.25),side=[rg_.normal(0,.6),0,1]),'head'))
            for _ in range(70):
                o_=tb+td*0+np.array([-.02-rg_.random()*.05,.02+rg_.random()*.05,rg_.normal(0,.010)]);q3=np.array([-.05,rg_.uniform(-.02,.05),rg_.normal(0,.02)]);parts.append(sk(ribbon([o_,o_+q3*.6,o_+q3-[0,.02,0]],[.006,.005,0],C['back']*rg_.uniform(.7,1.4)),'tail'))
        elif sp_id=='goat' and not young and li<2:
            for q_ in((0,0),(.012,.006),(-.012,-.006)) if li==0 else((0,0),):
                a_=H(hl*.80,S[-1][1]-S[-1][2]*.85,q_[1]);parts.append(sk(tube([a_,a_+np.array([-.012+q_[0],-.045*(1.35 if male else .8),0]),a_+np.array([-.028+q_[0],-.10*(1.35 if male else .7),0])],[.013,.009,.001],[C['face']*.9,C['face']*.7,C['face']*.5],4),'head'))
        if male and cow and li==0:pass
        m=join(parts);m.v=m.v+np.array([0,-feet,0]);lods.append(m)
        if gloss and li==0:g0_=join(gloss);g0_.v=g0_.v+np.array([0,-feet,0]);m.gloss=g0_
    ctx['ears']=[ix['ear-1'],ix['ear1']];lods[0].ctx=ctx
    bones=[dict(b) for b in K['bones']];lift=-feet
    if young:
        # juvenile proportions: smaller body on longer legs, bigger head; applied to mesh and joints alike
        y=sp['young'];g_=y['size'];leg=y['leg'];hk=y['head']/1.12;top=-T[3][2]*.55+lift*0;bel=lift+T[3][2]*.80
        hj=hd[:3,3]+[0,lift,0]
        def warp(p):
            p=np.array(p,float);yy=p[...,1];ny=np.where(yy<bel,yy*leg,bel*leg+(yy-bel)*.92);q=np.stack([p[...,0]*.86,ny,p[...,2]*.90],-1);return q*g_
        def whead(p,w):
            a=warp(p);c_=warp(hj);return a+(a-c_)*(hk-1)*w[:,None]
        for m in lods:
            hw=np.zeros(len(m.v))
            for nme in('head','ear-1','ear1','hornL','hornR'):hw+=(m.w*(m.j==ix[nme])).sum(1)
            m.v=whead(m.v,hw)
            if getattr(m,'gloss',None) is not None:m.gloss.v=whead(m.gloss.v,np.ones(len(m.gloss.v)))
        for b in bones:
            M=np.array(b['m']).reshape(4,4).T.copy();q=warp(M[:3,3]+[0,lift,0])
            if b['id'].startswith('ear'):c_=warp(hj);q=q+(q-c_)*(hk-1)
            M[:3,3]=q;b['m']=M.T.reshape(-1).tolist()
        lift=0
    return lods,bones,lift
