"""Running for wild animals and people. Bones are laid over the sculpted rest pose; legs follow a stance-swing cycle.
python3 gait.py <texdir> <framesdir> [first last]"""
import sys,os
from beasts import *
import early
A2=lambda v:math.atan2(v[0],-v[1]) # angle from straight down, forward positive
def leg(P,o):return [np.array(p,float) for p in P],o
RIG={
 'wolf':dict(U=.8,fore=lambda s:[(.21,.56),(.17+.0425*s,.40),(.20+.098*s,.13),(.245+.106*s,.028)],hind=lambda s:[(-.37,.60),(-.30-.034*s,.41),(-.46-.0765*s,.25),(-.435-.0935*s,.05)],z=(.078,.079),r=(.075,.038,.026,.030),rh=(.10,.055,.028,.030),mid=(-.06,.66),neck=(.36,.72),head=(.56,.81),heads=[((.58,.82),(.84,.77),.075),((.575,.86),(.585,.97),.05)],tail=(-.50,.72),tails=((-.56,.66),(-.62,.34)),
   duty=.24,F=42,B=44,flex=95,ph=dict(h1=0.,h_1=.12,f_1=.52,f1=.64),bend=11,rise=.05,tailup=48,cyc=2),
 'reindeer':dict(U=1.2,fore=lambda s:[(.27,.84),(.31+.085*s,.47),(.29+.1275*s,.17),(.33+.1275*s,.05)],hind=lambda s:[(-.37,.88),(-.27-.085*s,.65),(-.47-.085*s,.46),(-.43-.119*s,.17)],z=(.105,.105),r=(.10,.045,.034,.045),rh=(.15,.08,.042,.040),mid=(-.05,.96),neck=(.42,1.03),head=(.84,1.20),heads=[((.86,1.22),(1.15,1.04),.085),((.84,1.30),(.62,1.62),.06),((.62,1.62),(.60,1.88),.09),((.60,1.88),(.92,2.2),.12),((.86,1.33),(1.12,1.40),.06),((.80,1.28),(.70,1.32),.08)],tail=(-.60,1.02),tails=((-.62,1.0),(-.68,.9)),
   duty=.25,F=36,B=38,flex=88,ph=dict(h1=0.,h_1=.14,f1=.50,f_1=.66),bend=6,rise=.08,tailup=40,cyc=2),
 'mammoth':dict(U=3.,fore=lambda s:[(.70,1.62),(.72+.10*s,.78),(.74+.18*s,.22),(.78+.18*s,.08)],hind=lambda s:[(-.95,1.55),(-.86-.10*s,.80),(-.96-.17*s,.26),(-.93-.18*s,.08)],z=(.43,.40),r=(.36,.26,.24,.26),rh=(.40,.25,.22,.24),mid=(-.2,1.9),neck=(1.05,2.3),head=(1.45,2.45),heads=[((1.6,2.9),(1.9,2.2),.42),((2.0,2.1),(2.7,1.1),.22),((2.7,1.1),(3.6,1.3),.25),((3.6,1.3),(3.5,2.1),.25)],tail=(-1.5,2.0),tails=((-1.6,1.8),(-1.7,1.0)),
   duty=.52,F=21,B=21,flex=34,ph=dict(h1=0.,f1=.22,h_1=.5,f_1=.72),bend=0,rise=0.,tailup=14,cyc=1)}
def smooth(x):return x*x*(3-2*x)
def swing(p,R):
    """thigh swing angle and joint fold for phase p"""
    d=R['duty'];F,B=R['F'],R['B']
    if p<d:u=p/d;return F-(F+B)*u,R['flex']*.10*math.sin(math.pi*u)
    u=(p-d)/(1-d);return -B+(F+B)*smooth(min(1,u*1.12)),R['flex']*math.sin(math.pi*min(1,u*1.18))**1.25 if u<.85 else 0.
def T2(piv,deg):
    a=math.radians(deg);c,s=math.cos(a),math.sin(a);M=np.eye(4);M[:2,:2]=[[c,-s],[s,c]];M[:2,3]=np.array(piv)-M[:2,:2]@np.array(piv);return M
class Runner:
    def __init__(s,k,meshes):
        s.R=RIG[k];R=s.R;s.k=k;s.M=meshes;s.ids=['rear','chest','neck','head','tail']+[f'{g}{x}{q}' for g in 'fh' for q in(1,-1) for x in 'ULH'];s.W=[s.weigh(m.v) if len(m.t) else None for m in meshes]
    def weigh(s,p):
        R=s.R;ix={b:i for i,b in enumerate(s.ids)};D=np.full((len(p),len(s.ids)),1e3)
        def seg(b,a,c,r,z=None):
            a,c=(np.array([q[0],q[1],0. if z is None else z]) for q in(a,c));d=c-a;h=np.clip((p-a)@d/(d@d+1e-9),0,1);e=(p-a-h[:,None]*d)*(np.array([1,1,.55]) if z is None else 1.);D[:,ix[b]]=np.minimum(D[:,ix[b]],np.linalg.norm(e,axis=1)/r)
        U=R['U'];m=np.array(R['mid']);f0=np.array(R['fore'](0)[0]);h0=np.array(R['hind'](0)[0]);nk,hd=R['neck'],R['head']
        seg('rear',(h0[0]-.05*U,m[1]+.01*U),(m[0]-.10*U,m[1]),.17*U);seg('chest',(m[0]+.10*U,m[1]),(f0[0]+.03*U,m[1]),.18*U);seg('neck',nk,hd,.13*U)
        for a,c,r in R['heads']:seg('head',a,c,r)
        seg('tail',*R['tails'],.05*U)
        for g,L,rs,z in(('f',R['fore'],R['r'],R['z'][0]),('h',R['hind'],R['rh'],R['z'][1])):
            for q in(1,-1):
                J=L(q);u=np.array(J[0]);w=np.array(J[1]);seg(f'{g}U{q}',u+(w-u)*.35,w,rs[0],z*q);seg(f'{g}L{q}',J[1],J[2],rs[1],z*q);seg(f'{g}H{q}',J[2],J[3],rs[2],z*q)
                far=np.sign(p[:,2])==-q
                for x in 'ULH':D[far,ix[f'{g}{x}{q}']]=1e3
        W=1/(D+.06)**6;W[W<W.max(1,keepdims=True)*.02]=0;return W/W.sum(1,keepdims=True)
    def pose(s,t,lift=None):
        """t in 0..1 is one stride"""
        R=s.R;w=TAU*t;b=R['bend']*math.sin(w+.6);pitch=R['bend']*.35*math.sin(w+2.2);m=R['mid'];B=T2(m,pitch);G={'rear':B@T2(m,-b),'chest':B@T2(m,b*.8)}
        G['neck']=G['chest']@T2(R['neck'],-b*.7-pitch*.6);G['head']=G['neck']@T2(R['head'],-b*.3+(2.5*math.sin(2*w) if s.k=='mammoth' else 0));G['tail']=G['rear']@T2(R['tail'],-R['tailup']-6*math.sin(w))
        feet=[]
        for g,L,root in(('f',R['fore'],'chest'),('h',R['hind'],'rear')):
            for q in(1,-1):
                J=[np.array(x) for x in L(q)];N=[np.array(x) for x in L(0)];ph=R['ph'][('f' if g=='f' else 'h')+('1' if q==1 else '_1')];a,fx=swing((t-ph)%1,R);d=[a+(.30*fx if g=='h' else .10*fx),a-(.62 if g=='h' else .95)*fx,a+(.35 if g=='h' else -1.35)*fx*1.]
                rest=[math.degrees(A2(J[i+1]-J[i])) for i in range(3)];neu=[math.degrees(A2(N[i+1]-N[i])) for i in range(3)];want=[neu[i]+d[i] for i in range(3)]
                if s.k=='mammoth':want[2]=neu[2]+a*.2-fx*.8
                rt=G[root];base=(rt@np.r_[J[0],0,1])[:2];M=np.eye(4);pos=base
                for i,x in enumerate('ULH'):
                    dg=want[i]-rest[i];Q=T2(J[i],dg);Q[:2,3]+=pos-J[i];G[f'{g}{x}{q}']=Q;pos=(Q@np.r_[J[i+1],0,1])[:2]
                feet.append(pos[1]-J[3][1])
        s.low=min(feet);A=np.stack([G[b] for b in s.ids]);dy=0. if lift is None else lift;O=[]
        for me,W in zip(s.M,s.W):
            if W is None:O.append(me);continue
            X=np.einsum('vb,bij->vij',W,A);v=np.einsum('vij,vj->vi',X[:,:3,:3],me.v)+X[:,:3,3];x=Mesh(v+[0,dy,0],me.t,me.c,unit(np.einsum('vij,vj->vi',X[:,:3,:3],me.n)),uv=me.uv);x.k=me.k;O.append(x)
        return O
    def lifts(s,n=24):
        """body height through the stride so planted feet stay on the ground"""
        L=[]
        for i in range(n):s.M_,s.W_=s.M,s.W;s.M,s.W=[],[];s.pose(i/n);s.M,s.W=s.M_,s.W_;L.append(-s.low)
        L=np.array(L);g=gaussian_filter1d(np.r_[L,L,L],1.3)[n:2*n];return np.maximum(g,L-.004*s.R['U'])
from scipy.ndimage import gaussian_filter1d
def man_run(t,arm=(92,-4),spear=False):
    """sprint: bones for folk.Person"""
    from folk import rot
    A=early.A;R={}
    for s,ph in(('L',0.),('R',.5)):
        p=(t-ph)%1;w=TAU*p
        th=np.interp(p,[0,.12,.32,.50,.72,.88,1],[-34,-8,30,22,-46,-56,-34]);kn=np.interp(p,[0,.12,.32,.50,.62,.80,.92,1],[14,26,12,82,108,74,26,14]);ft=np.interp(p,[0,.12,.32,.45,.7,1],[-8,-2,34,30,8,-8])
        R['thigh'+s]=A(th);R['shin'+s]=A(kn);R['foot'+s]=A(ft);sw=-math.cos(w+.35)*-1.;sg=1 if s=='L' else -1
        ar=np.interp(p,[0,.32,.5,.85,1],[38,-22,-38,24,38]);R['upperarm'+s]=A(ar,0,sg*7);R['forearm'+s]=A(-78+ar*.35)
    if spear:R['upperarmR']=A(-6,0,-20);R['forearmR']=A(-88)
    y=9*math.sin(TAU*t+.9);R['hips']=A(6,-y*.6);R['spine']=A(9,y*.5);R['chest']=A(5,y*.9);R['head']=A(-14,-y*.8);return R
if __name__=='__main__':
    TEX,out=sys.argv[1:3];a,b=(int(sys.argv[3]),int(sys.argv[4])) if len(sys.argv)>4 else(0,32);os.makedirs(out,exist_ok=True)
    from scene_real import tuft
    RUN={'mammoth':[Runner('mammoth',mammoth(0)),trs((1.2,0,-6.5))],'reindeer':[Runner('reindeer',reindeer(0)),trs((3.3,0,-1.5))],'cow':[Runner('reindeer',reindeer(0,'f')),trs((5.6,0,-3.0))],'wolf':[Runner('wolf',wolf(0)),trs((.7,0,.2))],'wolf2':[Runner('wolf',wolf(0,'dark')),trs((-1.0,0,-1.3))]}
    LF={k:r[0].lifts() for k,r in RUN.items()};fw=dict(cloth='suede',band=None,beads=0);H=[(early.man(seed=23,mantle=0,tunic='#80664a',style='short'),.0,(-2.7,0,.7),True),(early.woman(**{**fw,'seed':22,'tunic':'#6f573f','hem':.50,'hair':'#17110d','legs':'#77603f'}),.37,(-4.3,0,-.2),False)]
    tf=[tuft(80+i,'#6b6338','#b39a5e',14,.34) for i in range(4)];q=np.random.default_rng(6);TF=[(q.uniform(-14,14),q.uniform(-16,4.2),q.uniform(0,6),q.uniform(.6,1.3),i%4) for i in range(620)]
    st=[folk.tg(rock((0,.02,0),.12,q,STONE*.6,7,.6),'rock')]
    for fr in range(a,b):
        t=fr/32;sc=scene_reset(bg=('#b9c5cc',1.0),ground=None,sun=4.8);import bpy;sn=bpy.data.objects['sun'];sn.data.color=(1,.90,.76);sn.data.angle=.012;sn.rotation_euler=(math.radians(50),0,math.radians(-32));sc.view_settings.look='AgX - Medium High Contrast';sc.view_settings.exposure=.12
        SP=28.;off=-(t*SP/4*1.)%28 # ground speed: one quarter of the loop length per loop, tufts repeat every 7 m
        g=np.stack(np.meshgrid(np.linspace(-40,40,60),np.linspace(-70,20,60),indexing='ij'),-1);P3=np.stack([g[...,0],0*g[...,0],g[...,1]],-1);m=sheet(P3,lin('#6f6b48'),(0,1,0));m.uv=np.stack([P3[...,0]-off,P3[...,2]],-1).reshape(-1,2);place_real(mark(m,'grass'),TEX,'g')
        for k in range(4):
            V_=[]
            for x,z,ry,kk,i in TF:
                if i==k:x0=(x%7)-14+0;V_+=[tf[k].at(*(x0+7*j+(off%7)-0.,0,z),ry=ry,k=kk) for j in range(5) if (j+int(z*3))%2 or abs(z)>5]
            place_real(join(V_),TEX,'t')
        for k,(rn,M) in RUN.items():
            c=rn.R['cyc'];ph={'cow':.35,'wolf2':.42}.get(k,0);tt=(t*c+ph)%1;L=np.interp(tt*24,np.arange(25),np.r_[LF[k],LF[k][:1]]);put_(rn.pose(tt,L),TEX,M)
        for p,ph,pos,sp in H:
            R=man_run((t*2+ph)%1,spear=sp);props=[early.lance((0,.16,1.))] if sp else [];b_=p.posed(R);u=(t*4+ph*2)%1;lo=-b_.v[:,1].min()+.05*max(0,math.sin(TAU*u+3.6));L_,_=early.grip(p,R,'L');Q_,_=early.grip(p,R,'R');mm=join([b_]+[f(L_,Q_,p) for f in props]);mm.v=mm.v+[0,lo,0];place_real(mm,'/home/claude/mh/tex','p',trs(pos,math.pi/2))
        shot(f'{out}/{fr:03d}.png',(1.0,1.9,12.2),(.75,1.12,-1.5),(1120,460),43,12);print(fr,flush=True)
