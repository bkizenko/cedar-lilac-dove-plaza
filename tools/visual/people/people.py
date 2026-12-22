"""People for Hearthwild, from the CC0 MakeHuman base body. Every figure leaves here clothed. Game space: metres, +Y up, faces +Z."""
import sys,os,json;sys.path.insert(0,'/home/claude/hwvis/tools/visual')
from hwkit import *
D='/home/claude/mh/src/makehuman/data/'
def obj():
    V=[];F={};g=None;UV=[]
    for l in open(D+'3dobjs/base.obj'):
        p=l.split()
        if not p:continue
        if p[0]=='v':V.append([float(x) for x in p[1:4]])
        elif p[0]=='vt':UV.append([float(x) for x in p[1:3]])
        elif p[0]=='g':g=p[1]
        elif p[0]=='f':F.setdefault(g,[]).append([int(x.split('/')[0])-1 for x in p[1:]])
    return np.array(V),F
BV,BF=obj();_T={}
def target(n):
    if n not in _T:
        i=[];d=[]
        for l in open(D+'targets/'+n+'.target'):
            if l[0]=='#' or not l.strip():continue
            p=l.split();i.append(int(p[0]));d.append([float(x) for x in p[1:4]])
        _T[n]=(np.array(i,int),np.array(d,float).reshape(-1,3))
    return _T[n]
SK_=json.load(open(D+'rigs/default.mhskel'));WT=json.load(open(D+'rigs/default_weights.mhw'))['weights'];BN=list(SK_['bones'])
W=np.zeros((len(BV),len(BN)),'f4')
for b,l in WT.items():
    a=np.array(l);W[a[:,0].astype(int),BN.index(b)]=a[:,1]
W/=np.maximum(W.sum(1,keepdims=True),1e-6);PAR=[SK_['bones'][b]['parent'] for b in BN]
def rot(ax,deg):
    ax=unit(np.array(ax,float));a=math.radians(deg);K=np.array([[0,-ax[2],ax[1]],[ax[2],0,-ax[0]],[-ax[1],ax[0],0]]);return np.eye(3)+math.sin(a)*K+(1-math.cos(a))*K@K
def body(sex,age,eth,muscle='average',weight='average',extra={}):
    v=BV.copy();s={'m':'male','f':'female'}[sex]
    L=[(f'macrodetails/{e}-{s}-{age}',k) for e,k in eth.items()]+[(f'macrodetails/universal-{s}-{age}-{muscle}muscle-{weight}weight',1.)]+list(extra.items())
    for n,k in L:i,d=target(n);v[i]+=d*k
    return v
def pose(v,R):
    """R: {bone: 3x3 in world axes}; children follow"""
    J={b:v[SK_['joints'][SK_['bones'][b]['head']]].mean(0) for b in BN};G={}
    def glob(b):
        if b in G:return G[b]
        p=SK_['bones'][b]['parent'];A=glob(p) if p else np.eye(4);r=R.get(b)
        if r is not None:
            M=np.eye(4);M[:3,:3]=r;c=J[b];M[:3,3]=c-r@c;A=A@M
        G[b]=A;return A
    A=np.stack([glob(b) for b in BN]);H=np.concatenate([v,np.ones((len(v),1))],1);return np.einsum('vb,bij,vj->vi',W,A,H)[:,:3],{b:(A[i]@np.append(J[b],1))[:3] for i,b in enumerate(BN)}
def tri(q):q=np.array(q);return np.concatenate([q[:,[0,1,2]],q[:,[0,2,3]]]) if q.shape[1]==4 else q
def sub(V,quads,col):
    t=tri(quads);u,i=np.unique(t,return_inverse=True);m=Mesh(V[u],i.reshape(-1,3),col);m.src=u;return m
REST={'upperarm01.L':rot((0,0,1),-38),'upperarm01.R':rot((0,0,1),38),'lowerarm01.L':rot((1,0,0),-14),'lowerarm01.R':rot((1,0,0),-14)}
if __name__=='__main__':
    print({k:len(v) for k,v in BF.items() if not k.startswith('joint')})
    scene_reset(bg=('#c3cbd0',1.1),ground=None,sun=4)
    for x,(a) in enumerate([('m','young',{'caucasian':.6,'african':.2,'asian':.2}),('f','young',{'caucasian':.6,'african':.2,'asian':.2}),('m','old',{'caucasian':1.}),('f','child',{'caucasian':1.})]):
        v,_=pose(body(*a),REST);v=v/10;ft=v[BF['body']].reshape(-1,3)[:,1].min();v[:,1]-=ft
        for g,c in(('helper-tights','#7b6a58'),('helper-skirt','#a08058'),('helper-hair','#3a2a20')):place(sub(v,BF[g],lin(c)),g,trs((x*1.0-1.5,0,0)))
        hd=[f for f in BF['body'] if v[f][:,1].mean()>v[:,1].max()*.80 or abs(v[f][:,0]).mean()>.36 or v[f][:,1].mean()<.08];place(sub(v,hd,lin('#b98a68')),'b',trs((x*1.0-1.5,0,0)))
        print(a[0],a[1],round(float(v[BF['body']].reshape(-1,3)[:,1].max()),2))
    shot('/tmp/mh.png',(0,1.3,6.4),(0,.88,0),(1300,760),62,20)
