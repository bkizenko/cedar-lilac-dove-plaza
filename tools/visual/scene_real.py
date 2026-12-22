"""Play-camera still of the textured set. python3 scene_real.py <texdir> <out.png> [w h samples]"""
import sys
from stone import *
import bpy
from mathutils import Matrix
TEX=sys.argv[1];C4=Matrix(((1,0,0,0),(0,0,-1,0),(0,1,0,0),(0,0,0,1)))
def many(ms,Ms):
    for m in ms:
        if not len(m.t):continue
        for o in place_real(m,TEX,'i'):
            o.hide_render=True
            for M in Ms:q=bpy.data.objects.new('q',o.data);q.matrix_world=C4@Matrix(M.tolist())@C4.inverted();bpy.context.scene.collection.objects.link(q)
def put(k,*Ms):many(ALL[k](0),[trs((x,H(x,z),z),ry=r,k=s) for x,z,r,s in Ms])
def H(x,z):return 0.
@tagged('plain')
def needle(P,W,C):return ribbon(P,W,C)
def spruce(seed,h=8.):
    r=np.random.default_rng(seed);W=[log((0,-.2,0),(r.normal(0,.1),h,r.normal(0,.1)),.17,lin('#4a3b30'),r,8,6,.12)];F=[]
    for i in range(150):
        t=(i/150)**.85;y=.9+(h-1.1)*t;L=(1-t)**.8*2.0*r.uniform(.75,1.15)+.18;a=i*2.4+r.normal(0,.2);d=np.array([math.cos(a),0,math.sin(a)]);n=6
        ax=np.array([[0,y,0]+d*L*u+np.array([0,-.32*L*u+.20*L*u*u,0]) for u in np.linspace(.08,1,n)]);c=mix(lin('#2b3322'),lin('#4f5636'),r.uniform(.1,.9))
        for s in range(int(5+L*9)):
            u=r.uniform(.1,1);p=ax[0]+(ax[-1]-ax[0])*u;p[1]=np.interp(u,np.linspace(.08,1,n),ax[:,1]);sd=np.cross(d,[0,1,0])*r.choice([-1,1]);e=d*.55+sd*r.uniform(.3,.9)+np.array([0,-.35,0]);e=unit(e)*r.uniform(.22,.42)*(1.1-.5*u);F.append(facing(ribbon([p,p+e*.5+[0,.02,0],p+e],[.10,.12,.0],c*r.uniform(.7,1.35)),unit(d*.6+[0,.8,0]+sd*.2)))
    return join(W),join(F)
def broad(seed,h=6.,c0='#3a4529',c1='#747d4c'):
    r=np.random.default_rng(seed);W=[log((0,-.2,0),(.15,h*.45,.1),.20,lin('#5a4a3c'),r,8,5,.7)];F=[];cen=np.array([0,h*.68,0])
    for i in range(26):
        d=unit(r.normal(size=3)*[1,.62,1]);c=cen+d*np.array([h*.33,h*.24,h*.33])*r.uniform(.45,1);W.append(tube([(.15,h*.43,.1),(c+[.15,h*.43,.1])/2-[0,.1,0],c],[.09,.05,.015],lin('#5a4a3c'),5,False));leafcluster(F,r,c,h*.15,75,.20,lin(c0),lin(c1),cen-[0,1,0])
    return join(W),join(F)
def tuft(seed,col0='#4c5233',col1='#938b62',n=16,h=.34):
    r=np.random.default_rng(seed);B=[]
    for _ in range(n):
        a=r.uniform(0,TAU);d=np.array([math.cos(a),0,math.sin(a)]);p=d*r.uniform(0,.12);L=h*r.uniform(.5,1.2);B.append(facing(ribbon([p,p+d*L*.2+[0,L*.65,0],p+d*L*.55+[0,L,0]],[.016,.012,0],mix(lin(col0),lin(col1),r.random())),np.array([.2,.95,.2])))
    return join(B)
def ground(spots,paths,R=46,n=420):
    x=np.linspace(-R,R,n);X,Z=np.meshgrid(x,x*1.0-10,indexing='ij');A=np.stack([X,0*X,Z],-1);nz=noise(A,.55,3)*.5+noise(A,1.7,5)*.28+noise(A,4,9)*.12;w=np.zeros_like(X)
    for a,b,r in spots:w=np.maximum(w,np.clip((1.02-np.hypot(X-a,Z-b)/r+nz*.42)*2.4,0,1))
    for (a,b),(c,d),r in paths:
        t=np.clip(((X-a)*(c-a)+(Z-b)*(d-b))/((c-a)**2+(d-b)**2),0,1);w=np.maximum(w,np.clip((1-np.hypot(X-a-t*(c-a)+nz*.8,Z-b-t*(d-b)+nz*.8)/r+nz*.5)*1.7,0,1)*.9)
    A[...,1]=.05*noise(A,.35,2)+.02*noise(A,1.6,7)*1-.03*w
    g=mix(lin('#66664a'),lin('#7f7a58'),np.clip(.5+.8*noise(A,.16,8),0,1))*(1+.22*noise(A,.6,2))[...,None];e=lin('#73685a')*(1+.22*noise(A,.8,6))[...,None]
    for tg,al in(('grass',None),('earth',w)):
        m=mark(sheet(A,g if tg=='grass' else e,(0,1,0)),tg);m.uv=A[...,[0,2]].reshape(-1,2)
        if al is None:place_real(m,TEX,'g')
        else:
            m.v=m.v+[0,.004,0];o=place_real(m,TEX,'e')[0];mat=o.data.materials[0].copy();o.data.materials[0]=mat;at=o.data.color_attributes.new('A','FLOAT_COLOR','POINT');at.data.foreach_set('color',np.repeat(al.reshape(-1),4).astype('f4'));nt=mat.node_tree;b=nt.nodes['Principled BSDF'];k=nt.nodes.new('ShaderNodeVertexColor');k.layer_name='A';nt.links.new(k.outputs[0],b.inputs['Alpha'])
    return lambda x,z:0
if __name__=='__main__':
    a=sys.argv[3:]+['1440','900','40'][len(sys.argv)-3:];W_,H_,S=map(int,a[:3])
    s=scene_reset(bg=('#b9c3c8',1.25),ground=None,sun=5.6);sun=bpy.data.objects['sun'];sun.rotation_euler=(math.radians(54),0,math.radians(-52));sun.data.color=(1,.88,.72);sun.data.angle=.012;s.view_settings.exposure=.22;s.view_settings.look='AgX - Base Contrast'
    spots=[(-9,-7,4.6),(-1,-11,4.4),(8.5,-8.5,4.6),(-10,2.5,4.0),(0,-2.2,5.6),(9.5,1.6,4.2),(15.5,-3,4),(-16.5,-3,3.6),(2.5,5.5,3.6)]
    ground(spots,[((-9,-6),(0,-2),1.2),((-1,-10),(0,-2),1.2),((8.5,-8),(0,-2),1.2),((-10,2),(0,-2),1.2),((9.5,1),(0,-2),1.2),((0,-2),(6,16),1.4),((15,-3),(9,0),1.),((-16,-3),(-9,-2),1.)])
    put('round_hut',(-9,-7.3,.55,1.),(8.6,-8.8,-.5,1.02),(-.8,-11.6,.05,.96),(16.2,-3.4,-1.0,.95));put('raised_store',(-10.6,2.3,.95,1.));put('hide_tent',(-17,-3.4,.9,1.1));put('campfire',(.1,-2.3,.4,1.25));put('meat_rack',(-4.6,-3.6,.7,1.05));put('hide_rack',(4.4,-4.4,-.5,1.05));put('tanning_yard',(9.8,1.8,-.35,1.05));put('toolmaking_spot',(2.6,5.8,-.2,1.05));put('skull_pole',(-3.4,-8.2,.3,1.15));put('fish_rack',(12.6,-9.5,.3,1.))
    fl=[];rr=np.random.default_rng(2)
    for _ in range(46):
        a=rr.uniform(0,TAU);p=np.array([.1+.24*rr.uniform(0,1)*math.cos(a),.12,-2.3+.24*rr.uniform(0,1)*math.sin(a)]);h=rr.uniform(.25,.85);fl.append(ribbon([p,p+[rr.normal(0,.05),h*.5,rr.normal(0,.05)],p+[rr.normal(0,.08),h,rr.normal(0,.08)]],[.12,.09,0],lin('#ff9a3a')))
    o=place(join(fl),'fire',foliage=True);m=bpy.data.materials.new('fire');m.use_nodes=True;b=m.node_tree.nodes['Principled BSDF'];b.inputs['Emission Color'].default_value=(1,.30,.05,1);b.inputs['Emission Strength'].default_value=16;o.data.materials[0]=m
    r=np.random.default_rng(8);T=[[] for _ in range(5)]
    for i in range(240):
        x,z=r.uniform(-40,40),r.uniform(-52,12);d=min(math.hypot(x-a,z-b)-c for a,b,c in spots)
        if d<3.0 or (abs(x)<22 and z>-1.0) or (abs(x)<15 and z>-15):continue
        T[r.choice(5,p=[.27,.23,.2,.2,.1])].append(trs((x,0,z),ry=r.uniform(0,6),k=r.uniform(.8,1.35)))
    for i in(0,1):many(spruce(i+3,8.5-i*1.5),T[i])
    for i in(0,1):many(broad(i+13,6.2-i),T[2+i])
    many(broad(19,5.2,'#6a5420','#b08a3a'),T[4])
    for k in range(4):
        Ms=[]
        for _ in range(2600):
            x,z=r.uniform(-30,30),r.uniform(-34,15)
            if min(math.hypot(x-a,z-b)/c for a,b,c in spots)<r.uniform(.82,1.02):continue
            Ms.append(trs((x,-.02,z),ry=r.uniform(0,6),k=r.uniform(.55,1.25)))
        many([tuft(k+40)],Ms)
    rk=[rock((0,.1,0),.6,r,STONE*.8,9,.7) for _ in range(3)]
    for m in rk:many([m],[trs((x,0,z),ry=r.uniform(0,6),k=r.uniform(.4,1.9)) for x,z in zip(r.uniform(-30,30,16),r.uniform(-34,-15,16))])
    if os.environ.get('TOP'):
        c=bpy.data.cameras.new('t');c.type='ORTHO';c.ortho_scale=52;o=bpy.data.objects.new('t',c);bpy.context.scene.collection.objects.link(o);o.location=(0,7,60);s.camera=o;s.render.resolution_x=s.render.resolution_y=W_;s.cycles.samples=S;s.render.filepath=sys.argv[2];bpy.ops.render.render(write_still=True);sys.exit()
    shot(sys.argv[2],(-1.5,17.5,23),(0,.2,-4.6),(W_,H_),38,S)
