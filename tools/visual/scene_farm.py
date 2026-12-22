from farm import *
import bpy
def inst(m,Ms,fol=False):
    o=place(m,'a',foliage=fol);o.hide_render=True;from mathutils import Matrix;C=Matrix(((1,0,0,0),(0,0,-1,0),(0,1,0,0),(0,0,0,1)))
    for M in Ms:
        q=bpy.data.objects.new('i',o.data);q.matrix_world=C@Matrix(M.tolist())@C.inverted();bpy.context.scene.collection.objects.link(q)
def field(fn,x0,z0,w,d,sk):
    r=np.random.default_rng(int(x0*7+z0*3)+99);inst(soil(sk,0),[trs((x0+1+2*i,0,z0+1+2*k)) for i in range(w//2) for k in range(d//2)])
    if fn:inst(fn,[trs((x0+.5+i,.09,z0+.4*k+0.0),ry=math.pi*r.integers(0,2),k=(1,r.uniform(.9,1.1),1)) for i in range(w) for k in range(1,int(d/.4))],True)
def both(pr,Ms):
    inst(pr[0],Ms);
    if len(pr[1].t):inst(pr[1],Ms,True)
if __name__=='__main__':
    scene_reset(bg=('#c3cfd2',.85),ground='#56652f',sun=4.6);m=sys.argv[1]
    if m=='crops':
        for i,k in enumerate(('wheat','barley','legume','flax')):
            for j,st in enumerate(STAGES):field(legume(st,0) if k=='legume' else flax(st,0) if k=='flax' else cereal(k,st,0),i*4,j*4 if 0 else (3-j)*-2-0,4,2,'stubble' if st=='stubble' else 'tilled')
        shot('/tmp/f_crops.png',(3.2,3.6,9.2),(8.0,.2,-2.6),(1700,800),30,40)
    else:
        post_=post(0);rl=rails('rail',0);w=5
        for side,(ox,oz,ry) in enumerate(((-5,-4,0),(5,-4,-math.pi/2),(5,4,math.pi),(-5,4,math.pi/2))):
            n=5 if side%2==0 else 4
            for i in range(n):
                M=trs((ox,0,oz),ry=ry)@trs((2*i,0,0));inst(post_,[M])
                if side==2 and i==2:inst(gate(0),[M]);continue
                inst(rl,[M])
        both(byre(0),[trs((-2.4,0,-2.3))]);both(hayrack(0),[trs((1.6,0,-1.6),ry=.3)]);inst(trough(0),[trs((2.6,0,1.4),ry=.5)]);both(bedding(0),[trs((-3.2,0,-2.4)),trs((-1.5,0,-2.2))])
        both(orchard('apple','fruit',0),[trs((8,0,-3.5))]);both(orchard('apple','blossom',0),[trs((8.6,0,.8))]);both(orchard('olive','fruit',0),[trs((-8.2,0,-3))]);both(vine('fruit',0),[trs((-8+2*i,0,2.5)) for i in range(1)]+[trs((-8,0,4))])
        shot('/tmp/f_pen.png',(2.5,6.0,15.5),(0,.8,-.6),(1700,850),34,40)
