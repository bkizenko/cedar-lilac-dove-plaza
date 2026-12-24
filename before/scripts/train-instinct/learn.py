"""Fit the instinct network to the lessons. args: out.json lessons.jsonl... Pure numpy, a few minutes on one core."""
import sys,json,numpy as np
out,files=sys.argv[1],sys.argv[2:]
rows=[json.loads(l) for f in files for l in open(f)]
rng=np.random.default_rng(1);rng.shuffle(rows)
V,T,H=int(max(a[0] for r in rows for a in r['a']))+1,9,40
V=max(V,27);S=len(rows[0]['x']);cut=int(len(rows)*.9);M=max(len(r['a']) for r in rows)
X=np.array([r['x'] for r in rows],np.float32);n=len(rows)
vi=np.zeros((n,M),int);tf=np.zeros((n,M,T),np.float32);mask=np.zeros((n,M),bool);c=np.array([r['c'] for r in rows])
for i,r in enumerate(rows):
    for j,a in enumerate(r['a']):
        vi[i,j]=a[0];mask[i,j]=1
        if len(a)>1:tf[i,j]=a[1:]
P={'s':rng.normal(0,.2,(S,H)),'v':rng.normal(0,.3,(V,H)),'t':rng.normal(0,.2,(T,H)),'b':np.zeros(H),'o':rng.normal(0,.2,H),'vo':np.zeros(V)}
P={k:v.astype(np.float32) for k,v in P.items()};m={k:np.zeros_like(v) for k,v in P.items()};v2={k:np.zeros_like(v) for k,v in P.items()}
def fwd(i):
    z=(X[i]@P['s']+P['b'])[:,None,:]+P['v'][vi[i]]+tf[i]@P['t'];h=np.maximum(z,0);y=h@P['o']+P['vo'][vi[i]];y=np.where(mask[i],y,-1e9)
    y=y-y.max(1,keepdims=True);p=np.exp(y);p/=p.sum(1,keepdims=True);return h,p
def score(i):
    _,p=fwd(i);r=np.arange(len(i));return float((p.argmax(1)==c[i]).mean()),float(-np.log(p[r,c[i]]+1e-9).mean()),float((np.argsort(-p,1)[:,:3]==c[i][:,None]).any(1).mean())
tr=np.arange(cut);te=np.arange(cut,n);step=0;best=(9,None)
for ep in range(40):
    rng.shuffle(tr);lr=3e-3*(.93**ep)
    for a in range(0,cut,256):
        i=tr[a:a+256];h,p=fwd(i);d=p.copy();d[np.arange(len(i)),c[i]]-=1;d/=len(i);d=d.astype(np.float32)
        gz=d[:,:,None]*P['o']*(h>0);gs=gz.sum(1);G={'o':np.einsum('ij,ijk->k',d,h),'b':gs.sum(0),'s':X[i].T@gs,'t':np.einsum('ijt,ijk->tk',tf[i],gz)}
        G['v']=np.zeros_like(P['v']);np.add.at(G['v'],vi[i].ravel(),gz.reshape(-1,H));G['vo']=np.zeros_like(P['vo']);np.add.at(G['vo'],vi[i].ravel(),d.ravel());step+=1
        for k in P:
            g=G[k]+1e-4*P[k];m[k]=.9*m[k]+.1*g;v2[k]=.999*v2[k]+.001*g*g;P[k]-=(lr*(m[k]/(1-.9**step))/(np.sqrt(v2[k]/(1-.999**step))+1e-8)).astype(np.float32)
    s=score(te)
    if s[1]<best[0]:best=(s[1],{k:x.copy() for k,x in P.items()},s,ep)
chance=float((1/mask[te].sum(1)).mean());print('lessons',n,'held-out: picks the same act',round(best[2][0],3),'in its top 3',round(best[2][2],3),'chance',round(chance,3),'epoch',best[3])
P=best[1];r=lambda a:[round(float(x),3) for x in a.ravel()]
json.dump({'h':H,'s':r(P['s']),'v':r(P['v']),'t':r(P['t']),'b':r(P['b']),'o':r(P['o']),'vo':r(P['vo'])},open(out,'w'),separators=(',',':'))
