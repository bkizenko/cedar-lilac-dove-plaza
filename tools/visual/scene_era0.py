"""Old Stone Age river camp. python3 scene_era0.py <texdir> <out.png> <camp|close>"""
import sys
src=open('scene_sets.py').read().split("if which=='harbour'")[0];sys.path[:0]=['people','/home/claude/mh','.'];exec(src)
from era0 import *
import early
HIDE[:]=[mix(h,lin('#8d7a60'),.35) for h in HIDE]
sun.rotation_euler=(math.radians(56),0,math.radians(-48));sun.data.color=(1,.87,.70)
shore=lambda X,Z:-(Z-10.5-1.8*np.sin(X*.13+.4)-.9*np.sin(X*.33+1))
SX,SZ=-9.5,-13
def hill(X,Z):
    a=np.clip((-(Z-SZ)-3.5)/9,0,1);b=np.clip(1.25-np.abs(X-SX)/17,0,1);far=np.clip((-Z-34)/70,0,1)**1.3*30*(1+.35*np.sin(X*.045+2))
    return 5.4*(a*a*(3-2*a))*(b*b*(3-2*b)).clip(0,1)+far
G=ground2(150,460,shore,[(-9,-9,7),(1,-2,8),(9,1,6),(-10,2,5.5),(3,7,6)],[((-9,-9),(0,-1),1.8),((0,-1),(5,10),1.6),((0,-1),(18,-5),1.2)],hill);water(-.42)
def soft(m):
    if len(m.t) and m.k is not None:m.k=np.where(m.k==hwkit.TAGS.index('hide'),hwkit.TAGS.index('suede'),m.k)
    return m
def two(k,x,z,ry=0,s=1.,y=None):putb([soft(m) for m in (ERA0[k](0) if k in ERA0 else ALL[k](0))],x,z,ry,s,y)
two('rock_shelter',SX,SZ,.12);two('hide_tent',4.2,-8.2,-.25,1.05);two('hide_tent',10.4,-6.8,-.6,.95);two('brush_hut',16.2,-3.0,-.9,1.);two('campfire',.6,-2.2,.3,1.15)
two('smoke_tent',8.2,.4,-.45,1.05);two('butcher_place',-7.2,-.4,.55,1.05);two('wood_pile',-2.6,-7.0,.9,1.05);two('stone_pile',13.4,2.4,0,1.);two('hide_rack',4.6,-3.4,-.35,1.05);two('meat_rack',-12.6,1.8,.75,1.05);two('toolmaking_spot',-3.4,3.6,.45,1.)
two('snare_line',18.8,3.6,-.7,1.1);two('raft',8.0,17.2,1.2,1.05,-.36);two('raft',-8.6,15.4,-1.25,1.,-.36)
C=early.crew()
for k,x,z,a in(('fill',2.6,14.2,.35),('water2',3.4,9.2,2.9),('water1',1.5,2.3,-2.7),('flask',5.9,4.2,2.3),('wood',-5.2,-4.6,1.5),('guard',11.6,6.8,.5),('work',-6.6,1.75,-2.7),('work2',-.9,-3.3,1.0),('work2',2.1,-1.2,-1.9),('guard',-15.6,-5.4,.9)):place_real(C[k],'/home/claude/mh/tex','p',trs((x,float(G((x,z)))+.015,z),a))
fl=[];q=np.random.default_rng(2)
for _ in range(40):a=q.uniform(0,TAU);p=np.array([.6+.22*q.random()*math.cos(a),float(G((.6,-2.2)))+.14,-2.2+.22*q.random()*math.sin(a)]);h=q.uniform(.2,.7);fl.append(ribbon([p,p+[q.normal(0,.05),h*.5,q.normal(0,.05)],p+[q.normal(0,.08),h,q.normal(0,.08)]],[.11,.08,0],lin('#ff9a3a')))
o=place(join(fl),'fire',foliage=True);m=bpy.data.materials.new('fire');m.use_nodes=True;b=m.node_tree.nodes['Principled BSDF'];b.inputs['Emission Color'].default_value=(1,.30,.05,1);b.inputs['Emission Strength'].default_value=14;o.data.materials.clear();o.data.materials.append(m)
av=lambda x,z:z>5 or(abs(x)<23 and z>-11.5) or(abs(x-SX)<13 and z>-23)
trees((-80,80,-85,5),620,av,(.7,1.35),.78)
sp=[(-9,-9,7),(1,-2,7),(9,1,5.5),(-10,2,5),(3,7,5)]
grass((-34,34,-26,10),2100,lambda x,z:float(shore(np.float64(x),np.float64(z)))<1.0 or min(math.hypot(x-a,z-b)/c for a,b,c in sp)<r.uniform(.85,1.1) or(abs(x-SX)<11 and -21<z<-9.5))
many([tg(rock((0,.1,0),.6,r,STONE*.42,9,.7),'crag')],[trs((x,float(G((x,z)))-.05,z),ry=r.uniform(0,6),k=r.uniform(.3,1.5)) for x,z in zip(r.uniform(-36,36,60),r.uniform(9.5,13.5,60)) if not(0<x<10)])
if which=='camp':shot(sys.argv[2],(5,13.5,38),(-.5,1.6,-3.0),(1500,900),34,44)
else:shot(sys.argv[2],(10.5,5.2,27),(-.6,1.3,2.0),(1500,900),40,48)
