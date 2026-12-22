"""Whole places from the new sets. python3 scene_sets.py <texdir> <out.png> <harbour|town>"""
import sys,os
sys.path[:0]=['/home/claude/mh']
from ages4 import *
import ages2,ages
from scene_real import *
import folk
TEX=sys.argv[1];which=sys.argv[3];r=np.random.default_rng(8)
s=scene_reset(bg=('#b6c2ca',1.05),ground=None,sun=5.2);sun=bpy.data.objects['sun'];sun.data.color=(1,.88,.72);sun.data.angle=.012;s.view_settings.exposure=.18;s.view_settings.look='AgX - Medium High Contrast'
def ground2(R,n,shore=None,dirt=(),paths=(),hill=None,off=(0,0)):
    x=np.linspace(-1,1,n);x=R*(.30*x+.70*x**3);X,Z=np.meshgrid(x+off[0],x+off[1],indexing='ij');A=np.stack([X,0*X,Z],-1);nz=noise(A,.45,3)*.5+noise(A,1.5,5)*.3;w=np.zeros_like(X)
    for a,b,c in dirt:w=np.maximum(w,np.clip((1.05-np.hypot(X-a,Z-b)/c+nz*.45)*2.2,0,1))
    for (a,b),(c,d),q in paths:t=np.clip(((X-a)*(c-a)+(Z-b)*(d-b))/((c-a)**2+(d-b)**2),0,1);w=np.maximum(w,np.clip((1.15-np.hypot(X-a-t*(c-a)+nz,Z-b-t*(d-b)+nz)/q)*2.2,0,1))
    Y=.05*noise(A,.35,2)-.03*w
    if hill:Y=Y+hill(X,Z)
    if shore is not None:sh=shore(X,Z)+nz*1.4;Y=np.where(sh<0,Y*.4+np.maximum(-3,sh*.17),Y+0*sh);w=np.maximum(w,np.clip(1.6-np.abs(sh)/2.2,0,1))
    A[...,1]=Y;g=mix(lin('#686750'),lin('#807b5f'),np.clip(.5+.8*noise(A,.16,8),0,1))*(1+.18*noise(A,.6,2))[...,None];m=sheet(A,g,(0,1,0));m.uv=A[...,[0,2]].reshape(-1,2);place_real(mark(m,'grass'),TEX,'g')
    e=sheet(A+[0,.012,0],lin('#7d7263')*(1+.2*noise(A,.8,6))[...,None],(0,1,0));e.uv=m.uv;k=w.reshape(-1);o=place_real(mark(e,'earth'),TEX,'e')[0];mat=o.data.materials[0].copy();o.data.materials[0]=mat;at=o.data.color_attributes.new('A','FLOAT_COLOR','POINT');at.data.foreach_set('color',np.repeat(k,4).astype('f4'));nt=mat.node_tree;b=nt.nodes['Principled BSDF'];q=nt.nodes.new('ShaderNodeVertexColor');q.layer_name='A';nt.links.new(q.outputs[0],b.inputs['Alpha']);from scipy.interpolate import RegularGridInterpolator as RG;return RG((x+off[0],x+off[1]),Y,bounds_error=False,fill_value=0.)
def folks(L):
    P=[folk.man(mantle=0,seed=7),folk.woman(),folk.man(),folk.woman(cloth='suede',seed=9,tunic='#8f7a5c')];
    for i,(x,z,a,k) in enumerate(L):place_real(P[k%4].posed(folk.WALK((-1)**i) if i%3 else folk.STAND),'/home/claude/mh/tex','p',trs((x,G((x,z))+.02,z),a))
def trees(box,n,avoid,sc=(.8,1.4),con=.55):
    T=[[] for _ in range(5)];x0,x1,z0,z1=box
    for _ in range(n):
        x,z=r.uniform(x0,x1),r.uniform(z0,z1)
        if avoid(x,z):continue
        T[r.choice(5,p=[con/2,con/2,(1-con)*.42,(1-con)*.42,(1-con)*.16])].append(trs((x,float(G((x,z)))-.1,z),ry=r.uniform(0,6),k=r.uniform(*sc)))
    for i in(0,1):many(spruce(i+3,8.5-i*1.5),T[i]);many(broad(i+13,6.2-i),T[2+i])
    many(broad(19,5.2,'#6a5b34','#a08a52'),T[4])
def grass(box,n,avoid):
    x0,x1,z0,z1=box
    for k in range(4):
        Ms=[]
        for _ in range(n):
            x,z=r.uniform(x0,x1),r.uniform(z0,z1)
            if not avoid(x,z):Ms.append(trs((x,float(G((x,z)))-.02,z),ry=r.uniform(0,6),k=r.uniform(.55,1.25)))
        many([tuft(k+40)],Ms)
def water(y,R=160):
    m=Mesh([(-R,y,-R),(-R,y,R),(R,y,R),(R,y,-R)],[(0,1,2),(0,2,3)],lin('#2f4447'));o=place(m,'w');a=bpy.data.materials.new('w');a.use_nodes=True;nt=a.node_tree;b=nt.nodes['Principled BSDF'];b.inputs['Base Color'].default_value=(*lin('#2d4243'),1);b.inputs['Roughness'].default_value=.10;n=nt.nodes.new('ShaderNodeTexNoise');n.inputs['Scale'].default_value=1.6;n.inputs['Detail'].default_value=6;t=nt.nodes.new('ShaderNodeTexCoord');mp=nt.nodes.new('ShaderNodeMapping');mp.inputs['Scale'].default_value=(.55,1.5,1);u=nt.nodes.new('ShaderNodeBump');u.inputs['Strength'].default_value=.25;u.inputs['Distance'].default_value=.12;nt.links.new(t.outputs['Object'],mp.inputs[0]);nt.links.new(mp.outputs[0],n.inputs['Vector']);nt.links.new(n.outputs[0],u.inputs['Height']);nt.links.new(u.outputs[0],b.inputs['Normal']);o.data.materials[0]=a
def putb(ms,x,z,ry=0,k=1,y=None):
    for m in ms:
        if len(m.t):place_real(m,TEX,'b',trs((x,float(G((x,z))) if y is None else y,z),ry,k=k))
if which=='harbour':
    sun.rotation_euler=(math.radians(58),0,math.radians(-58));shore=lambda X,Z:-(Z-9-2.2*np.sin(X*.12)-1.2*np.sin(X*.31+1));hill=lambda X,Z:np.clip((-Z-16)/60,0,1)**1.4*26*(1+.35*np.sin(X*.05+1))
    G=ground2(150,420,shore,[(0,-1,11),(-13,1,6),(14,0,7),(3,7,8)],[((0,0),(2,12),2.2),((0,0),(-26,-2),1.6),((0,0),(30,-4),1.6)],hill);water(-.42)
    putb(skoldar_hall(0),-1,-5.5,.10);m,f=longship(0);putb((m,f),6.0,22.0,-.42,1,.05);m,f=longship(1);putb((m,f),-24,27,-.25,.9,.05)
    J_=[bar((-6.5+dx,.55,8.0),(-6.5+dx,.55,21),.34,.09,OAK*.9,'wood',(0,1,0)) for dx in np.linspace(-.9,.9,6)]+[log((-6.5+s*1.0,-2.5,z),(-6.5+s*1.0,1.15,z),.13,OLDOAK,r,8,2,.95,CUT) for s in(-1,1) for z in np.arange(8.6,21.5,2.4)];place_real(quiet_mesh(J(J_)) if 0 else J(J_),TEX,'j')
    putb(ALL['round_hut'](0),-17.5,-4.5,.5,1.05);putb(ALL['raised_store'](0),15.5,-4.5,-.5,1.1);putb(ALL['fish_rack'](0),11.2,4.3,.3,1.1);putb(ALL['fish_rack'](0),14.6,4.9,.1,1.0);putb(ALL['meat_rack'](0),-13,4.2,.5,1.);putb([barrel((-5,.0,8.2)),barrel((-4.2,0,7.7))],0,0);putb([J([barrel((-7.0,.6,13.5)),barrel((-6.2,.6,14.1),.28,.72)])],0,0,0,1,0)
    folks([(-1.5,2.6,.3,0),(2.4,3.8,-1.9,1),(5.6,8.2,.4,2),(-6.3,11.3,.1,3),(-10.5,4.6,1.2,1),(9.4,5.6,2.6,0),(-14.,-.5,.8,3)]);av=lambda x,z:(z>5.5) or (abs(x)<22 and z>-13.5) or(abs(x)<12 and z>-15)
    trees((-75,75,-75,6),900,av);grass((-30,30,-20,8),1700,lambda x,z:shore(x,z)<1.5 or math.hypot(x,z+1)<12*r.uniform(.8,1.1) or math.hypot(x-14,z)<7);many([tg(rock((0,.1,0),.6,r,STONE*.42,9,.7),'crag')],[trs((x,float(G((x,z))),z),ry=r.uniform(0,6),k=r.uniform(.4,1.7)) for x,z in zip(r.uniform(-34,34,40),r.uniform(7.5,11.5,40))])
    shot(sys.argv[2],(-13,15,52),(0,3.2,2),(1500,900),36,44)
if which=='town':
    sun.rotation_euler=(math.radians(52),0,math.radians(-40));hill=lambda X,Z:11.0*np.clip(1.35-np.hypot((X+8)/34,(Z+62)/26),0,1)**1.1+np.clip((-Z-95)/90,0,1)*30
    G=ground2(190,420,None,[(0,4,11)],[((0,20),(0,-26),4.0),((0,2),(34,0),3.2),((0,2),(-34,4),3.2),((0,-26),(-8,-46),2.6),((30,0),(46,-22),2.)],hill)
    H=[town_house(0,sd,w,d) for sd,w,d in((3,5.4,7.2),(4,6.0,7.6),(5,5.0,6.6),(8,5.6,8.0))]
    for i,(x,z,a) in enumerate(((-7.2,10.5,1.57),(-7.4,3.6-8.2,1.57),(-7.2,-11.0,1.57),(-7.6,-17.4,1.57),(7.4,11.2,-1.57),(7.2,-7.0,-1.57),(7.6,-13.2,-1.57),(7.2,-19.4,-1.57),(15.,-4.6,0),(21.4,-4.8,0),(27.6,-4.4,0),(-15.2,-2.4,0),(-21.6,-2.,0),(14.2,8.8,3.14),(20.8,9.2,3.14),(-14.4,12.6,3.14))):putb(H[(i*3+i//4)%4],x,z,a+r.normal(0,.03),r.uniform(.96,1.04))
    putb(castle_keep(0),-8,-60,.35,1.15);putb(tower_mill(0),46,-24,-.45,1.05)
    w_=J([lathe([(1.25,0),(1.25,.85),(1.35,.9),(1.35,1.0),(1.0,1.0),(1.0,.1)],22,STN,'ashlar',cap=False)]+[bar((s*1.2,.9,0),(s*1.2,2.9,0),.18,.18,OLDOAK) for s in(-1,1)]+[tg(tube([(-1.3,2.35,0),(1.3,2.35,0)],.12,OAK,9),'wood')]+[slope((-1.6*t,2.8,t*1.2),(1.6*t,2.8,t*1.2),(1.6*t,3.7,0),(-1.6*t,3.7,0),.1,lin('#98705a'),'tile',nu=4,nv=2)[0] for t in(1,-1)]);putb([quiet_(w_) if 0 else w_],.4,3.4)
    folks([(1.8,9.5,2.9,1),(-1.6,6.4,.3,0),(2.4,2.6,-1.2,3),(-2.2,-3.5,.2,2),(1.2,-8,3.0,1),(.2,14.5,3.1,0),(9.,1.8,1.4,3),(-10.5,3.4,-1.5,1),(3.0,12.2,-2.5,2)]);av=lambda x,z:(abs(x)<36 and -27<z<24) or math.hypot(x+8,z+60)<16 or math.hypot(x-46,z+24)<13 or (abs(x+4)<7 and z>-62) or z>18
    trees((-110,110,-120,20),900,av,con=.25);grass((-40,40,-30,22),1400,lambda x,z:abs(x)<11 or -9<z<14);shot(sys.argv[2],(12,20,56),(-1,8.5,-14),(1500,900),36,44)
