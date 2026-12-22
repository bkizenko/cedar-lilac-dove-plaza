from farm import *
from animals import build
import sys
def field(kind,stage,x0,z0,w,d,fn,soilk='tilled',lod=0):
    for i in range(int(w/2)):
        for k in range(int(d/2)):place(soil(soilk,0),M=trs((x0+1+2*i,-.03,z0+1+2*k)))
    vs=[fn(q) for q in range(1)];
    for i in range(int(w)):
        for k in range(int(d/.4)):
            r=np.random.default_rng(i*991+k*17);place(vs[0],M=trs((x0+.5+i,.06,z0+.2+k*.4),ry=0 if r.random()<.5 else math.pi,k=(1,r.uniform(.9,1.1),1)),foliage=True)
if __name__=='__main__':
    scene_reset(ground='#586a30',sun=4.2)
    x=0
    for kind in('wheat','barley','legume','flax'):
        for si,st in enumerate(STAGES):
            fn=(lambda q,s=st,kk=kind:cereal(kk,s,0)) if kind in('wheat','barley') else (lambda q,s=st:legume(s,0)) if kind=='legume' else (lambda q,s=st:flax(s,0))
            field(kind,st,x,si*2.0,2,2,fn,'stubble' if st=='stubble' else 'tilled')
        x+=2.0
    shot('/tmp/crops.png',(10.2,4.6,13.2),(4.0,.3,3.6),(1700,950),42,48)
