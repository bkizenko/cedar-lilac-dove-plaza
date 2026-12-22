"""Old Stone Age people doing jobs, with the load in their hands. Hide and fur only."""
import sys
sys.path[:0]=['..']
from folk import *
from era0 import *
import folk
def chain(p,R):
    G=[]
    for i,b in enumerate(CB):
        A=G[CP[i]] if CP[i] is not None else np.eye(4)
        if R and b in R:M=np.eye(4);M[:3,:3]=R[b];M[:3,3]=p.J[b]-R[b]@p.J[b];A=A@M
        G.append(A)
    return G
def grip(p,R,side,dy=-.085):
    """palm centre and rotation of a hand in this pose"""
    i=CB.index('hand'+side);G=chain(p,R)[i];h=p.J['hand'+side];f=p.J['forearm'+side];d=unit(h-f);return (G@np.r_[h+d*.085,1])[:3],G[:3,:3]
def act(p,R,*props):
    """body in pose R plus props built from hand points, dropped so the lowest point rests on the ground"""
    b=p.posed(R);dy=-b.v[:,1].min();L,_=grip(p,R,'L');Q,_=grip(p,R,'R');o=[b]
    for f in props:o.append(f(L,Q,p))
    m=join(o);m.v=m.v+[0,dy,0];return m
def skinbag(P,k=1.,ry=0.,full=True):
    """hide bucket hung from a cord loop; open top showing water"""
    q=G(31);u=np.linspace(0,1,12);r=np.array([.03,.075,.100,.112,.118,.119,.117,.113,.109,.107,.108,.112])*k;y=-.50*k+.29*k*u;m=tube(np.stack([0*u,y,0*u],1),r,HIDE[4]*.95*(1+.0*u)[:,None],18,False);a=np.arctan2(m.v[:,0],m.v[:,2]);m.v[:,[0,2]]*=(1+.05*np.sin(a*5)*np.clip((m.v[:,1]-y[6])/(y[-1]-y[6]),0,1)+.03*np.sin(a*2+1))[:,None];m.c=m.c*(.72+.4*np.clip((m.v[:,1]-y[0])/(y[-1]-y[0]),0,1)+.10*noise(m.v*18,1.,4))[:,None];M=[tg(m,'suede')]
    i=m.copy() if hasattr(m,'copy') else Mesh(m.v*[.95,1,.95],m.t[:,::-1],m.c*.5);M.append(tg(i,'plain'));a=np.linspace(0,TAU,19);M.append(tg(tube(np.stack([r[-1]*np.cos(a),0*a+y[-1],r[-1]*np.sin(a)],1),.008,lin('#7b5b38'),6,False),'wood'))
    w=np.linspace(0,TAU,19);M.append(tg(sheet(np.stack([np.stack([R_*np.cos(w),0*w+y[-1]-.045*k,R_*np.sin(w)],1) for R_ in(.103*k,.001)],1),lin('#4a5a58'),(0,1,0)),'plain'))
    for s in(-1,1):M.append(tg(tube([(s*r[-1],y[-1],0),(s*r[-1]*.80,y[-1]+.09*k,0),(s*.018,-.02,0),(0,0,0)],.006,CORD,5,False),'plain'))
    return join(M).at(*P,ry=ry)
def eggflask(P,k=1.):
    """ostrich eggshell flask in a cord net"""
    b=blob((0,-.27,0),(.062*k,.078*k,.062*k),lin('#d6c9a8'),20,14);M=[tg(b,'plain')]
    for a in np.linspace(0,TAU,7)[:-1]:M.append(tube([(.066*math.sin(t)*math.cos(a+.5*math.cos(t)),-.27-.082*math.cos(t),.066*math.sin(t)*math.sin(a+.5*math.cos(t))) for t in np.linspace(0,math.pi,9)],.0028,CORD*.8,4,False))
    M.append(tube([(0,-.19,0),(.004,-.09,0),(0,0,0)],.004,CORD,4,False));M.append(tg(tube([(0,-.198,0),(0,-.175,0)],[.012,.010],lin('#5b4630'),7),'wood'));return join(M).at(*P)
def bundle(L,Q,p):
    """branches across the right shoulder, steadied by the right hand"""
    q=G(33);sh=p.J['upperarmR'];c=np.array([sh[0]+(-.035 if sh[0]<0 else .035),sh[1]+.115,sh[2]-.30]);M=[]
    for i in range(15):a=q.uniform(0,TAU);r=.085*math.sqrt(q.random());o=np.array([r*math.cos(a),r*math.sin(a),0]);l=q.uniform(.55,.80);M.append(log(c+o+[.05*q.normal(),.05*q.normal()-.10,-l],c+o*1.1+[.05*q.normal(),.05*q.normal()+.10,l],q.uniform(.013,.026),mix(WOOD,lin('#6f675c'),q.random())*q.uniform(.75,1.25),q,6,5,.65,CUT,.05))
    for z in(-.32,.30):M.append(tube([c+[.10*math.cos(a),.10*math.sin(a),z] for a in np.linspace(0,TAU,13)],.008,ROPE*.8,5,False))
    return join(M)
def spear(L,Q,p):
    q=G(35);M=[log((Q[0]+.0,-.0,Q[2]+.02),(Q[0]+.01,2.02,Q[2]-.02),.0135,WOOD*1.15,q,8,5,.85,None,.01)];t=np.array([Q[0]+.01,2.02,Q[2]-.02]);M.append(tube([t-[0,.07,0],t+[0,.02,0]],.016,CORD*.9,7));M.append(tg(tube([t,t+[0,.05,0],t+[0,.15,0]],[.012,.026,.002],FL*1.3,6,False,.35),'rock'));return join(M)
A=lambda x=0,y=0,z=0:rot(Y,y)@rot(X,x)@rot(Z,z)
STEP=lambda a=1:{k:v for k,v in WALK(a).items() if 'arm' not in k}
CARRY2={**STEP(1),'upperarmL':A(4,0,9),'forearmL':A(-6),'upperarmR':A(4,0,-9),'forearmR':A(-6),'spine':A(4)}
CARRY1={**STEP(-1),'upperarmL':A(3,0,3),'forearmL':A(-5),'upperarmR':A(6,0,-34),'forearmR':A(-14),'spine':rot(Z,5)@rot(X,3),'chest':rot(Z,3)}
SHOULDER={**STEP(1),'upperarmR':A(-52,0,-22),'forearmR':A(-118),'upperarmL':A(14,0,4),'forearmL':A(-16),'spine':rot(Z,-2)@rot(X,6),'head':rot(Z,6)}
KNEEL={'hips':A(20),'thighL':A(-92),'shinL':A(72),'footL':A(0),'thighR':A(-22),'shinR':A(98),'footR':A(28),'spine':A(24),'chest':A(12),'head':A(-6),'upperarmL':A(-34,0,6),'forearmL':A(-30),'upperarmR':A(-60,0,-4),'forearmR':A(-14)}
GUARD={**STAND,'upperarmR':A(-20,0,-10),'forearmR':A(-74)}
THROW={'thighL':A(-30),'shinL':A(16),'footL':A(6),'thighR':A(24),'shinR':A(14),'footR':A(10),'spine':A(-4,-14),'chest':A(-2,-18),'head':A(4,26),'upperarmL':A(-72,0,14),'forearmL':A(-14),'upperarmR':A(28,0,-62),'forearmR':A(-96)}
STALK={'hips':A(24),'thighL':A(-72),'shinL':A(48),'footL':A(0),'thighR':A(-20),'shinR':A(66),'footR':A(20),'spine':A(20),'chest':A(8),'head':A(-34),'upperarmL':A(-34,0,8),'forearmL':A(-34),'upperarmR':A(-14,0,-8),'forearmR':A(-46)}
def lance(aim=(0,.10,1.)):
    """spear held level, pointing forward through the right hand"""
    def f(L,Q,p):
        q=G(35);d=unit(np.array(aim));a=Q-d*.80;b=Q+d*1.25;return join([log(a,b,.017,WOOD*1.15,q,8,5,.85,None,.01),tube([b-d*.08,b+d*.02],.015,CORD*.9,7),tg(tube([b,b+d*.05,b+d*.15],[.012,.025,.002],FL*1.3,6,False,.35),'rock')])
    return f
WORK={'hips':A(16),'thighL':A(-100,0,10),'shinL':A(112),'footL':A(-22),'thighR':A(-100,0,-10),'shinR':A(112),'footR':A(-22),'spine':A(20),'chest':A(10),'head':A(-8),'upperarmL':A(-52,0,4),'forearmL':A(-34),'upperarmR':A(-56,0,-4),'forearmR':A(-40)}
def crew():
    fw=dict(cloth='suede',band=None,beads=0);W1=woman(**{**fw,'seed':21,'tunic':'#8a6c4c','legs':'#5f4a36','skin':'#96684a'});W2=woman(**{**fw,'seed':22,'tunic':'#6f573f','hem':.46,'hair':'#17110d','skin':'#7d5238','legs':'#77603f'});M1=man(seed=23,mantle=1,tunic='#80664a',style='short');M2=man(seed=24,mantle=0,tunic='#6b5139',hair='#3a2618',hem=.56,skin='#8d5f43');M3=man(seed=25,mantle=1,fur='#4b3a2c',tunic='#93795a',hair='#1a130e')
    b2=lambda L,Q,p:join([skinbag(L,.95,.3),skinbag(Q,.95,1.2)]);b1=lambda L,Q,p:skinbag(L,1.05,.6);eg=lambda L,Q,p:eggflask(Q,1.);dip=lambda L,Q,p:skinbag((L+Q)/2+[0,.05,.03],.95,.2)
    kn=lambda L,Q,p:tg(tube([Q,Q+[.01,-.05,.05],Q+[.0,-.09,.10]],[.014,.016,.002],FL*1.2,6,False,.4),'rock')
    return dict(water2=act(W1,CARRY2,b2),water1=act(W2,CARRY1,b1),flask=act(M2,CARRY2,eg),wood=act(M1,SHOULDER,bundle),fill=act(W1,KNEEL,dip),guard=act(M3,GUARD,spear),work=act(M2,WORK,kn),work2=act(W2,WORK),throw=act(M3,THROW,lance((0,.16,1.))),throw2=act(M2,THROW,lance((0,.10,1.))),stalk=act(M1,STALK,lance((0,.03,1.))),stalk2=act(W2,STALK,lance((0,.03,1.))))
if __name__=='__main__':
    C=crew();sc=scene_reset(bg=('#b9c5cc',1.0),ground=None,sun=4.6);import bpy;g=box((-60,-.3,-60),(60,0,60),lin('#8d7a5c'));place_real(tg(g,'earth'),TX,'g');bpy.data.lights['sun'].color=(1,.94,.86)
    ry=dict(water2=.35,water1=.2,flask=-.2,wood=.5,fill=.9,guard=.1,work=-.7,work2=.6)
    for i,(k,m) in enumerate([x for x in C.items() if x[0] in ry]):print(k,len(m.t));place_real(m,TX,'p',trs((-3.55+i*1.01,0,0),ry[k]))
    shot(sys.argv[1],(0,1.5,12.2),(0,.95,0),(2200,700),52,40)
