"""Ice Age river grassland with the wild animals. python3 scene_steppe.py <texdir> <out.png> <herd|wolves>"""
import sys
src=open('scene_sets.py').read().split("if which=='harbour'")[0];sys.path[:0]=['people','/home/claude/mh','.'];exec(src)
from beasts import *
import early
sun.rotation_euler=(math.radians(60),0,math.radians(-52));sun.data.color=(1,.85,.68)
shore=lambda X,Z:-(Z-12.5-2.4*np.sin(X*.10+.6)-1.1*np.sin(X*.27+1))
hill=lambda X,Z:np.clip((-Z-45)/90,0,1)**1.25*46*(1+.45*np.sin(X*.032+1.2)+.12*np.sin(X*.11))
G=ground2(210,480,shore,[(6,7,5)],[((-30,-16),(24,2),1.5)],hill);water(-.42,220)
TXP='/home/claude/mh/tex';A_=lambda x,z,a,k=1.:trs((x,float(G((x,z)))+.01,z),a,k=k)
def inst(ms,Ms):
    for m in ms:
        if len(m.t):
            for o in place_real(m,TEX,'an'):
                o.hide_render=True
                for M in Ms:q=bpy.data.objects.new('q',o.data);q.matrix_world=C4@Matrix(M.tolist())@C4.inverted();bpy.context.scene.collection.objects.link(q)
inst(mammoth(0),[A_(-3.2,-3.2,.42),A_(-9.8,-9.5,.15,.90),A_(4.5,-15.5,2.7,.84)]);inst(mammoth(0,True),[A_(-6.1,-2.3,.30)])
inst(reindeer(0),[A_(14.2,-3.5,2.75),A_(19.5,-9.5,3.4),A_(25.,-17.,2.9)])
r2=np.random.default_rng(5);inst(reindeer(0,'f'),[A_(x,z,2.9+r2.normal(0,.45),r2.uniform(.9,1.05)) for x,z in((16.8,-6.),(18.3,-3.6),(21.8,-5.8),(22.6,-11.6),(17.,-12.6),(26.5,-9.),(28.,-14.),(21.,-16.5),(30.,-20.),(25.,-23.))])
inst(wolf(0),[A_(-13.2,8.4,.35)]);inst(wolf(0,'dark'),[A_(-15.4,6.6,.1)]);inst(wolf(0,'pale'),[A_(-14.8,10.2,.55)])
C=early.crew()
for k,x,z,a in(('throw',4.9,2.4,-2.02),('throw2',6.4,-.2,-1.85),('stalk',7.2,4.2,-2.2),('stalk2',8.6,1.6,-2.0),('guard',9.6,5.2,-1.9)):place_real(C[k],TXP,'p',trs((x,float(G((x,z)))+.015,z),a))
av=lambda x,z:z>-24 or abs(x-6)<3
trees((-120,120,-120,-24),330,av,(.7,1.3),.82)
OC=[(-3,-3,2.6),(-6,-2.3,1.6),(5,2,1.),(7,4,1.)]
for k in range(5):
    Ms=[]
    for _ in range(2700):
        x,z=r.uniform(-42,44),r.uniform(-46,12)
        if float(shore(np.float64(x),np.float64(z)))<1. or min(math.hypot(x-a,z-b)/c for a,b,c in OC)<r.uniform(.6,1.):continue
        Ms.append(trs((x,float(G((x,z)))-.02,z),ry=r.uniform(0,6),k=r.uniform(.6,1.45)))
    many([tuft(k+80,'#6b6338','#b39a5e',14,.36)],Ms)
many([tg(rock((0,.1,0),.6,r,STONE*.42,9,.7),'crag')],[trs((x,float(G((x,z)))-.06,z),ry=r.uniform(0,6),k=r.uniform(.3,1.5)) for x,z in zip(r.uniform(-44,44,60),r.uniform(10,17,60)) if not -17<x<12])
if which=='herd':shot(sys.argv[2],(8,9.2,28.5),(4.2,1.2,-3.5),(1500,900),33,44)
else:shot(sys.argv[2],(-20.2,2.5,15.6),(-7.0,1.0,1.0),(1500,900),40,44)
