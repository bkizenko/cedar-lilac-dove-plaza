"""Game-weight people: 3 detail levels + baked walk. Writes ../scale/site/a/folk.json (little-endian base64 arrays)."""
from folk import *
import base64
OUT='/home/claude/scale/site/a/'
MID={'suede':(.52,.455,.39),'cloth':(.52,.49,.44),'hair':(.42,.38,.35),'hide':(.50,.42,.34)}
def gains():
    import cv2
    return {k:float((cv2.imread(f'{TX}/{k}_base.jpg')[...,::-1].astype('f4')/255)[::8,::8].mean()) for k in('suede','cloth','hair','hide')}
def meanlin(k):
    import cv2
    a=(cv2.imread(f'{TX}/{k}_base.jpg')[...,::-1].astype('f4')/255)[::8,::8];l=np.where(a<=.04045,a/12.92,((a+.055)/1.055)**2.4);return l.reshape(-1,3).mean(0)
ML={k:meanlin(k)*hwkit.GAIN for k in('suede','cloth','hair','hide')}
def simplify(m,w,target):
    """fewer triangles; colours, weights, tags and uv taken from the nearest source point"""
    if len(m.t)<=target:return m,w
    # weld first so the reducer sees one surface
    key=np.round(m.v*2e4).astype(int);_,fi,inv=np.unique(key,axis=0,return_index=True,return_inverse=True);inv=inv.reshape(-1);t=inv[m.t];t=t[(t[:,0]!=t[:,1])&(t[:,1]!=t[:,2])&(t[:,0]!=t[:,2])]
    v,t=decimate(m.v[fi],t,target);t=np.array(t);d,i=cKDTree(m.v).query(v,k=3);q=1/(d+1e-4);q/=q.sum(1,keepdims=True)
    x=Mesh(v,t,(m.c[i]*q[...,None]).sum(1));x.n=unit(.35*x.n+.65*unit((m.n[i]*q[...,None]).sum(1)));x.k=m.k[i[:,0]];ww=(w[i]*q[...,None]).sum(1)
    if m.uv is not None:x.uv=m.uv[i[:,0]]
    return x,ww
def mask(P,j):
    """which tint a part takes: 1 cloth, 2 hair, 3 skin, 0 none"""
    m=P.parts[j][0];c=[i for i,(x,_) in enumerate(P.parts) if x is P.tunic][0]
    if j==0:return 3
    if j in(c,c+1):return 1
    return 2 if hwkit.TAGS[int(m.k[0])]=='hair' and len(m.t)!=12600 else 0
def level(P,budget,flat):
    """budget: function(part index, triangles, tag) -> target"""
    M=[];Wt=[]
    for j,(m,w) in enumerate(P.parts):
        mk_=mask(P,j);t=budget(j,len(m.t),hwkit.TAGS[int(m.k[0])],m)
        if t<=0:continue
        m2,w2=simplify(m,w,t)
        if flat:
            c=m2.c.copy()
            for k in ML:c[m2.k==hwkit.TAGS.index(k)]*=ML[k]
            m2=Mesh(m2.v,m2.t,c,m2.n);m2.k=np.zeros(len(m2.v),int)
        m2.k=m2.k+100*mk_
        M.append(m2);Wt.append(w2)
    x=join(M);return x,np.vstack(Wt)
b64=lambda a:base64.b64encode(a.tobytes()).decode()
def enc(m,w):
    top=np.argsort(-w,1)[:,:2];a=np.take_along_axis(w,top,1);a=a/np.maximum(a.sum(1,keepdims=True),1e-6);return top,a[:,0]
def pack(m,w,flat):
    out=[];top,a=enc(m,w);C=m.t.reshape(-1)
    G=[('plain',np.arange(len(m.t)))] if flat else [(hwkit.TAGS[g],np.where(m.k[m.t[:,0]]%100==g)[0]) for g in np.unique(m.k[m.t[:,0]]%100)]
    bu=boxuv(m)
    for nm,ix in G:
        lo=(ix[:,None]*3+np.arange(3)).reshape(-1);tx=nm in hwkit.SCALE
        if tx:
            own=nm=='hair' and m.uv is not None;uv=(m.uv[C[lo]] if own else bu[lo])/np.array(hwkit.SCALE[nm]);key=np.c_[C[lo],np.round(uv*2048)]
        else:uv=np.zeros((len(lo),2));key=C[lo][:,None]
        _,fi,inv=np.unique(key,axis=0,return_index=True,return_inverse=True);s=C[lo][fi];assert len(s)<65536
        out.append({'m':nm,'n':len(s),'p':b64((m.v[s]*8192).round().astype('<i2')),'r':b64((unit(m.n[s])*127).round().astype('i1')),'c':b64((np.clip(m.c[s]*(hwkit.GAIN if tx else 1),0,4)/4*65535).round().astype('<u2')),'u':b64((uv[fi]).astype('<f4')) if tx else '','j':b64(np.c_[top[s],np.round(a[s]*255)[:,None],(m.k[s]//100)[:,None]].astype('u1')),'i':b64(inv.reshape(-1).astype('<u2')),'t':len(ix)})
    return out
def walk(P,n=32):
    """one stride; matrices per frame and bone, 3 rows of 4"""
    F=[]
    for f in range(n):
        t=2*math.pi*f/n;R={}
        for s,ph,sg in(('L',0,1),('R',math.pi,-1)):
            a=t+ph;hip=-math.degrees(.42)*math.cos(a)-3;kn=6+48*max(0,math.sin(a+.25+math.pi))**1.6+7*max(0,math.sin(a+.4));ft=-10*math.cos(a)+12*max(0,math.sin(a+math.pi-.5))-kn*.18
            R['thigh'+s]=rot(X,hip);R['shin'+s]=rot(X,kn);R['foot'+s]=rot(X,ft);R['upperarm'+s]=rot(X,22*math.cos(a)+3)@rot(Z,sg*3);R['forearm'+s]=rot(X,-20+10*math.cos(a))
        R['hips']=rot(Y,-5*math.cos(t))@rot(Z,2.2*math.sin(t));R['spine']=rot(X,3)@rot(Z,-1.6*math.sin(t));R['chest']=rot(Y,9*math.cos(t));R['head']=rot(X,-2)@rot(Y,-4*math.cos(t));G=[]
        for i,b in enumerate(CB):
            A=G[CP[i]] if CP[i] is not None else np.eye(4)
            if b in R:M=np.eye(4);M[:3,:3]=R[b];M[:3,3]=P.J[b]-R[b]@P.J[b];A=A@M
            G.append(A)
        G=np.array(G);sole=min((G[CB.index('foot'+s)]@np.append(P.J['foot'+s]*[1,0,1]+[0,0.0,dz],1))[1] for s in 'LR' for dz in(-.05,.13));G[:,1,3]-=sole;F.append(G[:,:3])
    return np.array(F)
def person(name,**k):
    f=dict(man=man,woman=woman)[name.split('_')[0]];hi=f(**k);tt=hi.tufts
    def b0(j,n,tag,m):
        f=len(m.t);y=m.v[:,1].mean()
        if j==0:return 2300
        if f==140 or(f<200 and tag=='plain'):return 60 if y>1.3 and np.ptp(m.v[:,0])<.05 else 200
        if tag=='hair' and np.ptp(m.uv[:,0])>0 and f>7000:return f
        return {'hair':900}.get(tag,max(120,min(900,int(f*.28)))) if f>300 else f
    return hi,b0
if __name__=='__main__':
    import io
    import people
    res={'bones':CB,'people':[]}
    from folk import child,elder,eldress
    for nm,mkp,k in(('man',man,{}),('woman',woman,{}),('man_b',man,dict(mantle=0,seed=7,hair='#17100b',muscle='average',hem=.54,tunic='#8f7452')),('woman_b',woman,dict(cloth='suede',tunic='#a2825c',band='#4a2c1c',seed=9,hem=.42)),('child',child,{}),('elder',elder,{}),('eldress',eldress,{})):
        k={**k,'skin':'#a5734f'};P=mkp(**k);info=[(j,len(m.t),hwkit.TAGS[int(m.k[0])]) for j,(m,w) in enumerate(P.parts)]
        if nm in('man','woman'):print(nm,info)
        T=lambda B:B
        def mk(scale):
            def b(j,n,tag,m):
                if n==144:return n
                if j==0:return int(4600*scale) if scale>.5 else int(1700*scale)+60
                if n==140:return int(70*scale) if scale>.5 else 0
                if tag=='hair' and n in(12600,7800,4200*3,2600*3):return -1
                if tag=='plain' and n<=1000:return int(n*.35) if scale>.5 else 0
                if tag=='hair':return int(min(n,1300)*scale)
                if n>1500:return int(1150*scale)
                return int(max(n*.5,60)*scale)+16
            return b
        L=[]
        for lv,sc in enumerate((.72,.24,.055)):
            m,w=level(P,mk(sc),lv>0);extra=[]
            # fur and beard as fewer, larger tufts
            for (pm,pw) in P.parts:
                if hwkit.TAGS[int(pm.k[0])]=='hair' and len(pm.t) in(12600,7800):
                    n=len(pm.t)//3;fur=len(pm.t)==12600;keep={0:(620 if fur else 330),1:(130 if fur else 70),2:(26 if fur else 12)}[lv];g=np.random.default_rng(4);id_=g.choice(n,keep,replace=False);gr=(n/keep)**.42;V=pm.v.reshape(n,5,3)[id_];c0=V[:,:2].mean(1,keepdims=True);sd=V-c0;ax=unit(V[:,1]-V[:,0])[:,None];lat=(sd*ax).sum(2,keepdims=True)*ax;V=c0+(sd-lat)*min(gr,1.6 if fur else 1.35)+lat*gr*1.25;tt=(np.array([(0,1,2),(1,3,2),(2,3,4)])[None]+np.arange(keep)[:,None,None]*5).reshape(-1,3);sel=(id_[:,None]*5+np.arange(5)).reshape(-1);c=pm.c[sel]*(ML['hair'] if lv else 1);x=Mesh(V.reshape(-1,3),tt,c,pm.n[sel],uv=pm.uv[sel]);x.k=np.full(len(x.v),(0 if lv else hwkit.TAGS.index('hair'))+(0 if fur else 200));extra.append((x,pw[sel]))
            if extra:mm=join([m]+[e[0] for e in extra]);w=np.vstack([w]+[e[1] for e in extra]);m=mm
            L.append((m,w))
        L.append(simplify(*L[2],190))
        print(nm,[len(m.t) for m,_ in L]);A=walk(P)
        res['people'].append({'name':nm,'height':float(P.H),'lods':[pack(m,w,i>0) for i,(m,w) in enumerate(L)],'walk':b64(A.astype('<f4')),'frames':len(A)});P.L=L;P.A=A
        if nm=='man':KEEP=[P]
        elif nm=='woman':KEEP.append(P)
    json.dump(res,open(OUT+'folk.json','w'),separators=(',',':'));print(os.path.getsize(OUT+'folk.json')//1024,'KB')
    sys.exit()
    scene_reset(bg=('#b8c4cc',.75),ground=None,sun=4.2);import bpy;bpy.data.lights['sun'].color=(1,.94,.86);g=box((-60,-.3,-60),(60,0,60),lin('#8d7a5c'));place_real(tg(g,'earth'),TX,'g')
    def fr(P,l,f):
        m,w=P.L[l];top,a=enc(m,w);G=np.concatenate([P.A[f],np.tile([[[0,0,0,1.]]],(17,1,1))],1);A=G[top[:,0]]*a[:,None,None]+G[top[:,1]]*(1-a)[:,None,None];x=Mesh(np.einsum('vij,vj->vi',A[:,:3,:3],m.v)+A[:,:3,3],m.t,m.c,unit(np.einsum('vij,vj->vi',A[:,:3,:3],m.n)),uv=m.uv);x.k=m.k;return x
    for i in range(1,4):
        for j,P in enumerate(KEEP):place_real(fr(P,i,[3,12][j]),TX,'p',trs((-3.6+i*1.75+j*.8,0,0),.75))
    shot('/tmp/lod.png',(.0,1.35,5.6),(0,.88,0),(1500,760),52,36)
