"""Parts for permanent buildings: bars, walls with openings, roofs, columns, turned shapes, baked soft shade. Metres, +Y up, front +Z."""
from stone import *
import hwkit
for t in('ashlar','rubble','brick','tile','plank','plaster','shingle','marble','crag','cloth'):
    if t not in hwkit.TAGS:hwkit.TAGS.append(t);hwkit.TEXTAGS.append(t)
hwkit.SCALE.update(ashlar=(3.4,3.4),rubble=(3.,3.),brick=(1.5,1.5),tile=(2.3,2.3),plank=(1.7,2.2),plaster=(3.2,3.2),shingle=(2.4,2.4),marble=(3.2,3.2),crag=(4.2,4.2),cloth=(.9,.9))
V=lambda *a:np.array(a,float)
def tg(m,n):m.k=np.full(len(m.v),hwkit.TAGS.index(n));return m
def flatq(Q,col,tag,uv=None):
    """separate quads (k,4,3), counter-clockwise from outside"""
    Q=np.asarray(Q,float).reshape(-1,4,3);k=len(Q);t=(np.array([(0,1,2),(0,2,3)])[None]+np.arange(k)[:,None,None]*4).reshape(-1,3);m=Mesh(Q.reshape(-1,3),t,col);
    if uv is not None:m.uv=np.asarray(uv,float).reshape(-1,2)+.013
    return tg(m,tag)
def bar(a,b,w,h,col,tag='wood',up=(0,1,0),ch=.12,bend=0,r=None):
    """squared timber or dressed stone, corners taken off; grain runs along it"""
    a,b=np.array(a,float),np.array(b,float);d=unit(b-a);up=np.array(up,float);up=up if abs(d@unit(up))<.96 else V(1,0,0) if abs(d[0])<.9 else V(0,0,1);s=unit(np.cross(d,up));u=np.cross(s,d);c=ch*min(w,h);x,y=w/2,h/2;P=[(x-c,-y),(x,-y+c),(x,y-c),(x-c,y),(-x+c,y),(-x,y-c),(-x,-y+c),(-x+c,-y)];L=np.linalg.norm(b-a);n=3 if bend else 2;R=[]
    for i in range(n):
        t=i/(n-1);o=a+(b-a)*t+u*bend*math.sin(math.pi*t);R.append([o+s*p+u*q for p,q in P])
    Q=[];U=[];off=(abs(a).sum()*3.7+abs(b).sum()*1.9)%1;pr=np.concatenate([[0],np.cumsum([math.dist(P[i],P[(i+1)%8]) for i in range(8)])])
    for i in range(n-1):
        for j in range(8):k=(j+1)%8;Q.append((R[i][j],R[i][k],R[i+1][k],R[i+1][j]));U.append([(pr[j]+off,L*i/(n-1)+off),(pr[j+1]+off,L*i/(n-1)+off),(pr[j+1]+off,L*(i+1)/(n-1)+off),(pr[j]+off,L*(i+1)/(n-1)+off)])
    m=flatq(Q,col,tag,U);E=[]
    for q,sg in((R[0],-1),(R[-1],1)):e=Mesh(np.array(q),[(0,i,i+1) if sg>0 else (0,i+1,i) for i in range(1,7)],np.array(col)*.9);E.append(tg(e,tag))
    m=J([m]+E);f=(m.n[0]@(m.v[0]-(a+b)/2));return m
def J(ms):
    ms=[m for m in ms if m is not None and len(m.t)];return join(ms)
def fixwind(m,c=None):return m
def pane(p00,p10,p11,p01,col,tag,step=.7,uv0=(0,0),nz=.10,seed=1,bulge=0.,flip=False):
    """a wall or roof face with its own map: u along p00>p10, v along p00>p01; subdivided so shade can be baked"""
    p00,p10,p11,p01=(np.array(x,float) for x in(p00,p10,p11,p01));W=max(np.linalg.norm(p10-p00),np.linalg.norm(p11-p01));H=max(np.linalg.norm(p01-p00),np.linalg.norm(p11-p10))
    if W<1e-3 or H<1e-3:return Mesh()
    nu,nv=max(1,int(math.ceil(W/step))),max(1,int(math.ceil(H/step)));u=np.linspace(0,1,nu+1)[:,None,None];v=np.linspace(0,1,nv+1)[None,:,None];A=(p00*(1-u)+p10*u)*(1-v)+(p01*(1-u)+p11*u)*v;N_=unit(np.cross(p10-p00 if W>0 else p11-p01,p01-p00));N_=-N_ if flip else N_
    if bulge:A=A+N_*bulge*(noise(A,.5,seed)[...,None])
    t=[]
    for i in range(nu):
        for j in range(nv):a=i*(nv+1)+j;b=a+nv+1;t+=[(a,b,b+1),(a,b+1,a+1)] if not flip else [(a,b+1,b),(a,a+1,b+1)]
    m=Mesh(A.reshape(-1,3),t,col);m.n=np.repeat(N_[None],len(m.v),0) if not bulge else m.n;m.c=m.c*(1+nz*noise(m.v,.7,seed)+nz*.7*noise(m.v,2.3,seed+1))[:,None];uu,vv=np.meshgrid(np.linspace(0,W,nu+1)+uv0[0],np.linspace(0,H,nv+1)+uv0[1],indexing='ij');m.uv=np.stack([uu,vv],-1).reshape(-1,2)+.013;return tg(m,tag)
def wall(a,b,y0,y1,col,tag,holes=(),depth=.32,seed=1,step=.7,rev=None):
    """wall from ground point a to b (x,z); outside on the right-hand side walking a>b is away from the inside. holes: (centre along, half width, bottom, top)"""
    a,b=V(a[0],0,a[1]),V(b[0],0,b[1]);L=np.linalg.norm(b-a);d=(b-a)/L;nrm=np.cross(d,V(0,1,0));P=lambda s,y,o=0:a+d*s+V(0,y,0)+nrm*o;H=sorted(holes);xs=[0]+sorted({x for c,w,_,_ in H for x in(c-w,c+w)})+[L];M=[]
    for x0,x1 in zip(xs,xs[1:]):
        if x1-x0<1e-4:continue
        hs=sorted([(lo,hi) for c,w,lo,hi in H if c-w<=x0+1e-4 and c+w>=x1-1e-4]);y=y0
        for lo,hi in hs+[(y1,None)]:
            if lo-y>1e-4:M.append(pane(P(x0,y),P(x1,y),P(x1,lo),P(x0,lo),col,tag,step,(x0,y),seed=seed))
            y=hi
    rc=np.array(rev if rev is not None else col)*.8
    for c,w,lo,hi in H:
        x0,x1=c-w,c+w;D=-depth;M+=[pane(P(x0,lo,D),P(x0,lo),P(x0,hi),P(x0,hi,D),rc,tag,step,flip=True),pane(P(x1,lo),P(x1,lo,D),P(x1,hi,D),P(x1,hi),rc,tag,step,flip=True),pane(P(x0,hi),P(x1,hi),P(x1,hi,D),P(x0,hi,D),rc,tag,step,flip=True),pane(P(x0,lo,D),P(x1,lo,D),P(x1,lo),P(x0,lo),rc*1.15,tag,step,flip=True),pane(P(x0,lo,D),P(x1,lo,D),P(x1,hi,D),P(x0,hi,D),(.012,.010,.008),'plain',3)]
    return J(M)
def ring4(x0,x1,z0,z1):return [((x0,z1),(x1,z1)),((x1,z1),(x1,z0)),((x1,z0),(x0,z0)),((x0,z0),(x0,z1))]
def block(lo,hi,col,tag,step=.9,top=True,bottom=False,seed=1,batter=0.):
    """solid with own maps; batter leans the sides in"""
    x0,y0,z0=lo;x1,y1,z1=hi;b=batter;B=[(x0,z1),(x1,z1),(x1,z0),(x0,z0)];T_=[(x0+b,z1-b),(x1-b,z1-b),(x1-b,z0+b),(x0+b,z0+b)];M=[];off=0
    for i in range(4):
        j=(i+1)%4;M.append(pane((B[i][0],y0,B[i][1]),(B[j][0],y0,B[j][1]),(T_[j][0],y1,T_[j][1]),(T_[i][0],y1,T_[i][1]),col,tag,step,(off,y0),seed=seed+i));off+=math.dist(B[i],B[j])
    if top:M.append(pane((T_[0][0],y1,T_[0][1]),(T_[1][0],y1,T_[1][1]),(T_[2][0],y1,T_[2][1]),(T_[3][0],y1,T_[3][1]),np.array(col)*1.03,tag,step,seed=seed+7))
    return J(M)
def lathe(prof,n,col,tag,c=(0,0,0),flute=0,fd=.05,a0=0,a1=TAU,cap=True):
    """turned shape from (radius, height) points; flute>0 cuts that many channels"""
    p=np.array(prof,float);k=len(p);full=a1-a0>TAU-1e-3;A=np.linspace(a0,a1,n+1);ln=np.concatenate([[0],np.cumsum(np.linalg.norm(np.diff(p,axis=0),axis=1))]);VV=np.zeros((n+1,k,3));R=float(p[:,0].max())
    for i,a in enumerate(A):
        f=1-fd*abs(math.sin(a*flute/2)) if flute else 1
        VV[i]=np.stack([p[:,0]*f*math.sin(a),p[:,1],p[:,0]*f*math.cos(a)],1)
    t=[]
    for i in range(n):
        for j in range(k-1):q=i*k+j;w=q+k;t+=[(q,w,w+1),(q,w+1,q+1)]
    m=Mesh(VV.reshape(-1,3),t,col);nn=m.n.reshape(n+1,k,3)
    if full:nn[0]=nn[-1]=unit(nn[0]+nn[-1])
    m.n=nn.reshape(-1,3);m.uv=np.stack([np.repeat(A*R,k),np.tile(ln,n+1)],-1)+.013;m=tg(m,tag);O=[m]
    if cap and p[-1,0]>1e-3:O.append(tg(Mesh(np.vstack([[0,p[-1,1],0],VV[:-1,-1]]),[(0,1+i,1+(i+1)%n) for i in range(n)],col),tag))
    return J(O).at(*c)
def slope(e0,e1,r1,r0,th,col,tag,lift=0.,sag=0.,nu=14,nv=5,under=(.10,.075,.055),utag='plank',edge=None,seed=1):
    """roof face from eave e0>e1 up to ridge r0>r1, with thickness. lift raises the eave ends, sag hollows the slope"""
    e0,e1,r0,r1=(np.array(x,float) for x in(e0,e1,r0,r1));u=np.linspace(0,1,nu+1)[:,None,None];v=np.linspace(0,1,nv+1)[None,:,None];A=(e0*(1-u)+e1*u)*(1-v)+(r0*(1-u)+r1*u)*v;y=(np.abs(u*2-1)**3.2)*lift*(1-v)**1.4-sag*np.sin(np.pi*v)**1.0;A=A+y*V(0,1,0);W=np.linalg.norm(e1-e0);S=np.linalg.norm((r0+r1)/2-(e0+e1)/2);t=[];n1=nv+1
    for i in range(nu):
        for j in range(nv):a=i*n1+j;b=a+n1;t+=[(a,b,b+1),(a,b+1,a+1)]
    m=Mesh(A.reshape(-1,3),t,col);m.c=m.c*(1+.13*noise(m.v,.6,seed)+.09*noise(m.v,2.2,seed+1))[:,None];wd=lambda q:(np.linalg.norm(A[-1]-A[0],axis=1)[None,:]*(u[...,0]-.5)+W/2);m.uv=np.stack([wd(0),np.repeat((v[0,:,0]*S)[None],nu+1,0)],-1).reshape(-1,2)+.013;m=tg(m,tag);N_=unit(np.cross(A[-1,0]-A[0,0],A[0,-1]-A[0,0]));B=A-N_*th;lo=Mesh(B.reshape(-1,3),[(a,c,b) for a,b,c in t],under);lo.uv=m.uv.copy();lo=tg(lo,utag);ec=np.array(edge if edge is not None else np.array(col)*.6);Q=[]
    for i in range(nu):Q.append((B[i,0],B[i+1,0],A[i+1,0],A[i,0]))
    for j in range(nv):Q+=[(B[0,j+1],B[0,j],A[0,j],A[0,j+1]),(B[-1,j],B[-1,j+1],A[-1,j+1],A[-1,j])]
    return J([m,lo,flatq(Q,ec,'plain')]),A
def quiet(c,k=.60):
    """pull colour toward its own grey: aged materials, not paint"""
    g=(c@np.array([.30,.59,.11]))[:,None];return g*np.array([1.05,1.,.93])+(c-g)*k
def dedupe(m):
    """drop faces that lie exactly on top of one another"""
    f=m.v[m.t];key=np.round(np.concatenate([np.sort(f.reshape(-1,3,3),axis=1).reshape(-1,9)],1)*500).astype(int);_,i=np.unique(key,axis=0,return_index=True);m.t=m.t[np.sort(i)];return m
def bake(m,dist=2.2,rays=22,lo=.50,ground=True):
    """soft shade in the corners and under the eaves, stored in the vertex colours"""
    from mathutils.bvhtree import BVHTree
    from mathutils import Vector
    m=dedupe(m);bvh=BVHTree.FromPolygons([tuple(x) for x in m.v],[tuple(int(i) for i in t) for t in m.t]);r=np.random.default_rng(2);D=unit(r.normal(size=(rays,3)));key=np.concatenate([np.round(m.v*200),np.round(m.n*4)],1);_,fi,inv=np.unique(key,axis=0,return_index=True,return_inverse=True);o=np.zeros(len(fi))
    for q,i in enumerate(fi):
        n=unit(m.n[i]);p=m.v[i]+n*.03;d=unit(D+n*1.02);h=0.
        for k in d:
            hit=bvh.ray_cast(Vector(p),Vector(k),dist)
            if hit[0] is not None:h+=1-.6*hit[3]/dist
            elif ground and k[1]<-.02 and p[1]/-k[1]<dist:h+=.55*(1-(p[1]/-k[1])/dist)
        o[q]=h/rays
    m.c=m.c*(1-(1-lo)*np.clip(o[inv.reshape(-1)]*1.30,0,1))[:,None];m.c=quiet(m.c);return m
def grime(m,h=.9,k=.35,top=None):
    """splash and moss at the foot, streaks from the top"""
    y=m.v[:,1];g=np.clip(1-y/h,0,1)**1.5*(.7+.5*noise(m.v,1.2,71));m.c=mix(m.c,m.c*np.array([.55,.52,.42]),np.clip(g*k*1.6,0,.8));return m
