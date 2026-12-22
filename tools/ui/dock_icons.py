"""Main-bar pictures: real artefacts, worn materials, one low side light. python3 tools/ui/dock_icons.py <outdir> [names]"""
import bpy,math,sys,os,random
H=os.path.dirname(os.path.abspath(__file__));sys.path.insert(0,H+'/../visual')
from hwkit import *
from mathutils import Vector
TX=os.path.join(H,'../../assets/visual/textures');OUT=sys.argv[1];only=sys.argv[2:]
def reset(scale=2.6,elev=.30):
    bpy.ops.wm.read_factory_settings(use_empty=True);bpy.ops.preferences.addon_enable(module='cycles');s=bpy.context.scene;s.render.engine='CYCLES';s.cycles.samples=160;s.cycles.use_denoising=True;s.render.film_transparent=True;s.render.resolution_x=s.render.resolution_y=512;s.view_settings.view_transform='AgX';s.view_settings.look='AgX - High Contrast';s.view_settings.exposure=.35
    w=bpy.data.worlds.new('w');s.world=w;w.use_nodes=True;w.node_tree.nodes['Background'].inputs[0].default_value=(.55,.60,.68,1);w.node_tree.nodes['Background'].inputs[1].default_value=.28
    for e,sz,loc,c in((620,1.4,(-4.2,-3.2,4.2),(1,.88,.70)),(330,1.6,(4,3.2,3.2),(.80,.88,1)),(45,4,(2,-5,.5),(1,.9,.8))):
        l=bpy.data.lights.new('l','AREA');l.energy=e;l.size=sz;l.color=c;o=bpy.data.objects.new('l',l);o.location=loc;o.rotation_euler=(-Vector(loc)).to_track_quat('-Z','Y').to_euler();s.collection.objects.link(o)
    c=bpy.data.cameras.new('c');c.type='ORTHO';c.ortho_scale=scale;o=bpy.data.objects.new('c',c);o.location=(0,-8*math.cos(elev),8*math.sin(elev));o.rotation_euler=(-o.location).to_track_quat('-Z','Y').to_euler();s.collection.objects.link(o);s.camera=o
def srgbl(h):h=h.lstrip('#');return [((int(h[i:i+2],16)/255+.055)/1.055)**2.4 for i in(0,2,4)]
def mat(lo,hi,rough=(.5,.9),metal=0,scale=5,bump=.5,dist=.03,edge=None,stretch=(1,1,1)):
    """two-tone worn surface; edges rubbed bright, hollows dark"""
    m=bpy.data.materials.new('m');m.use_nodes=True;n=m.node_tree;L=n.links.new;N=n.nodes.new;b=n.nodes['Principled BSDF'];b.inputs['Metallic'].default_value=metal
    t=N('ShaderNodeTexCoord');mp=N('ShaderNodeMapping');mp.inputs['Scale'].default_value=stretch;L(t.outputs['Object'],mp.inputs[0]);x=N('ShaderNodeTexNoise');x.inputs['Scale'].default_value=scale;x.inputs['Detail'].default_value=9;x.inputs['Roughness'].default_value=.68;L(mp.outputs[0],x.inputs['Vector']);r=N('ShaderNodeValToRGB');r.color_ramp.elements[0].position=.34;r.color_ramp.elements[1].position=.66;r.color_ramp.elements[0].color=(*srgbl(lo),1);r.color_ramp.elements[1].color=(*srgbl(hi),1);L(x.outputs[0],r.inputs[0])
    ao=N('ShaderNodeAmbientOcclusion');ao.inputs['Distance'].default_value=.22;mu=N('ShaderNodeMix');mu.data_type='RGBA';mu.blend_type='MULTIPLY';mu.inputs[0].default_value=.85;L(r.outputs[0],mu.inputs[6]);L(ao.outputs['Color'],mu.inputs[7]);out=mu.outputs[2]
    if edge:
        g=N('ShaderNodeNewGeometry');q=N('ShaderNodeValToRGB');q.color_ramp.elements[0].position=.51;q.color_ramp.elements[1].position=.58;L(g.outputs['Pointiness'],q.inputs[0]);e=N('ShaderNodeMix');e.data_type='RGBA';e.inputs[7].default_value=(*srgbl(edge),1);L(q.outputs[0],e.inputs[0]);L(out,e.inputs[6]);out=e.outputs[2]
    L(out,b.inputs['Base Color']);rr=N('ShaderNodeMapRange');rr.inputs[3].default_value=rough[1];rr.inputs[4].default_value=rough[0];L(x.outputs[0],rr.inputs[0]);L(rr.outputs[0],b.inputs['Roughness']);u=N('ShaderNodeBump');u.inputs['Strength'].default_value=bump;u.inputs['Distance'].default_value=dist;L(x.outputs[0],u.inputs['Height']);L(u.outputs[0],b.inputs['Normal']);return m
def put(m,material,M=None):
    if M is not None:m=m.xf(M)
    me=bpy.data.meshes.new('x');me.from_pydata([(a,-c,b) for a,b,c in m.v.tolist()],[],m.t.tolist());me.shade_smooth();me.materials.append(material);o=bpy.data.objects.new('x',me);bpy.context.scene.collection.objects.link(o);return o
def solid(f,lo,hi,res=90):v,t=isosurface(lambda G:f(G.reshape(-1,3)).reshape(G.shape[:-1]),lo,hi,max(np.array(hi)-np.array(lo))/res)[:2];return Mesh(v,t)
WOOD=lambda:mat('#3c2414','#8a5c34',(.45,.8),0,7,.7,.03,'#a87a4a',(1,1,.12));SINEW=lambda:mat('#5a4128','#b59566',(.6,.9),0,22,.5,.01)
STONE=lambda:mat('#4a4842','#a39b88',(.75,.98),0,4.5,1.,.07,'#c4bba6')
def box_sdf(p,c,h,r):q=np.abs(p-np.array(c))-np.array(h)+r;return np.linalg.norm(np.maximum(q,0),axis=-1)+np.minimum(q.max(-1),0)-r
def slab(c,h,seed,rough=.05,r=.07,res=80):
    f=lambda p:box_sdf(p,c,np.array(h)*np.stack([1-.12*(p[:,1]-c[1])/h[1]*(h[1]>h[0])]*3,1) if 0 else h,r)+rough*fast(p*2.2,1.,seed)+rough*.45*fast(p*6,1.,seed+1)
    h=np.array(h);return solid(f,np.array(c)-h-.12,np.array(c)+h+.12,res)
def build():
    # hafted ground-stone axe
    R=trs((0,0,0),0,0,math.radians(-38));y=np.linspace(-1.12,.86,22);p=np.stack([.05*np.sin(y*1.5),y,0*y],1);r=.088+.016*np.sin(y*2)+.045*np.exp(-((y-.58)/.17)**2)+.02*np.exp(-((y+1.1)/.10)**2);w=tube(p,r,(1,1,1),18);w.v+=w.n*(.012*noise(w.v*[5,2,5],1.,2))[:,None];put(w,WOOD(),R)
    def head(q):
        x=(q[:,0]+.10)/.80;e=np.clip((x+1)/2,0,1);hy=.17+.19*np.clip(-x*.5+.5,0,1)**1.3;hz=.155*np.clip((x+1.03)*1.1,0,1)**.62;d=(np.sqrt((q[:,1]-.58)**2/hy**2+q[:,2]**2/np.maximum(hz,.012)**2)-1)*np.minimum(hy,np.maximum(hz,.012));return np.maximum(d,np.abs(q[:,0]+.10)-.80+.12*(q[:,1]-.58)**2*3)+.012*fast(q*5,1.,3)
    put(solid(head,(-1,.1,-.3),(.8,1.05,.3),120),mat('#2f3b3c','#7d8a86',(.28,.55),0,6,.35,.03,'#b9c2ba'),R)
    s=SINEW()
    for k,(cx,sg) in enumerate(((-.0,1),(0,-1),(0,1))):
        for j in range(4):
            a=np.linspace(0,2*math.pi,40);o=-.055+.036*j;rr=.205+.006*k;P=np.stack([rr*.92*np.cos(a),.58+sg*.24*np.cos(a)+o*1.2,(rr+.01)*np.sin(a)],1);put(tube(P,.019,(1,1,1),7,False),s,R)
    for j in range(5):a=np.linspace(0,2*math.pi,30);put(tube(np.stack([.115*np.cos(a),.24+.04*j+0*a,.115*np.sin(a)],1),.02,(1,1,1),7,False),s,R)
def village():
    import stone
    m=stone.round_hut(0)
    m=m[0] if isinstance(m,(tuple,list)) else m;m=m if isinstance(m,Mesh) else join([x for x in m if isinstance(x,Mesh)]);c=(m.v.min(0)+m.v.max(0))/2;k=2.35/np.ptp(m.v[:,0]);place_real(Mesh(m.v-c,m.t,m.c,m.n,uv=m.uv) if 0 else m.xf(trs(tuple(-c))),TX,'h',trs((0,-.02,0),math.radians(24),k=k))
def ages():
    # clay tablet, broken corner, rows of pressed wedges
    rg=np.random.default_rng(3);W=[]
    for i in range(7):
        x=-.62
        while x<.60:
            a=rg.choice([0,0,.5*math.pi,.8]);W.append((x+.05,.74-i*.245,a,rg.uniform(.10,.15)));x+=rg.uniform(.12,.19)
    def f(q):
        d=box_sdf(q,(0,0,0),(.80,1.05,.20-.0),.15)+.05*(q[:,0]**2+q[:,1]**2*.6)*.6;d=d+.014*fast(q*3,1.,5);n=np.array([.72,.62,0])/.95;d=np.maximum(d,q@n-1.02+.05*fast(q*6,1.,7)+.02*fast(q*15,1.,8));front=q[:,2]>0
        for x,y,a,l in W:
            dx,dy=q[:,0]-x,q[:,1]-y;u=dx*math.cos(a)-dy*math.sin(a);v=dx*math.sin(a)+dy*math.cos(a);wd=.050*np.clip(1-(u/l),0,1);dep=.060*np.clip(1-u/l,0,1)*np.clip(1-np.abs(v)/np.maximum(wd,1e-3),0,1)*(u>-.02)*(np.abs(v)<wd);d=d+dep*front
        for i in range(6):d=d+.013*np.clip(1-np.abs(q[:,1]-(.615-i*.245))/.012,0,1)*front
        return d
    put(solid(f,(-1,-1.25,-.35),(1,1.25,.35),200),mat('#5c3a22','#b98556',(.7,.95),0,5,.35,.03,'#d9ab78'),trs((0,0,0),math.radians(22),math.radians(-14),math.radians(9),.98))
def council():
    # hammered gold circlet with plain tall points
    n=220;m_=16;V=[];t=[];ht=lambda a:.40+.50*(np.abs(((a*7/(2*math.pi))%1)-.5)*2)**1.55
    for s_,rr in((0,.92),(1,.875)):
        for j in range(m_):
            u=j/(m_-1);a=np.linspace(0,2*math.pi,n,endpoint=False);h=ht(a)*u;R=rr+.10*h+.012*noise(np.stack([np.cos(a)*3,h*4,np.sin(a)*3],1),1.,4);V.append(np.stack([R*np.sin(a),h,R*np.cos(a)],1))
    V=np.vstack(V);idx=lambda s_,j,i:(s_*m_+j)*n+i%n
    for i in range(n):
        for j in range(m_-1):a,b,c,d=idx(0,j,i),idx(0,j,i+1),idx(0,j+1,i),idx(0,j+1,i+1);t+=[(a,b,c),(b,d,c)];a,b,c,d=idx(1,j,i),idx(1,j,i+1),idx(1,j+1,i),idx(1,j+1,i+1);t+=[(a,c,b),(b,c,d)]
        for j,fl in((0,0),(m_-1,1)):a,b,c,d=idx(0,j,i),idx(0,j,i+1),idx(1,j,i),idx(1,j,i+1);t+=[(a,b,c),(b,d,c)] if fl else [(a,c,b),(b,c,d)]
    g=mat('#8a5414','#e0a33a',(.22,.46),1,5,.28,.03,'#ffd98a');T=trs((0,-.40,0),math.radians(12),math.radians(3));put(Mesh(V,t),g,T);a=np.linspace(0,2*math.pi,160)
    for h,r in((.03,.034),(.30,.022)):put(tube(np.stack([(.935+.10*h)*np.sin(a),h+0*a,(.935+.10*h)*np.cos(a)],1),r,(1,1,1),10,False),g,T)
    st=mat('#2a0c0c','#6e1f1c',(.10,.22),0,3,.05,.01)
    for i in range(7):b=2*math.pi*(i+.5)/7+math.pi/7;q=.955;put(blob((q*math.sin(b),.165,q*math.cos(b)),(.062,.075,.062),(1,1,1),18,12),st,T)
def wonders():
    s=STONE()
    for c,h,sd in(((-.60,-.18,0),(.25,.86,.24),1),((.60,-.18,.0),(.27,.86,.25),5),((0,.84,0),(.98,.20,.29),9)):put(slab(c,h,sd,.075,.07,120),s,trs((0,0,0),math.radians(-20)))
def realm():
    # war standard: faded cloth hung from a crossbar, frayed foot, bronze spear point
    w=WOOD();put(tube([(0,-1.25,-.05),(0,1.0,-.05)],.045,(1,1,1),14),w);put(tube([(-.70,.80,0),(.70,.82,0)],.036,(1,1,1),12),w);br=mat('#4a3216','#b07c36',(.28,.5),1,7,.3,.02,'#e2b566')
    y=np.linspace(0,1,16);put(tube(np.stack([0*y,.96+.36*y,-.05+0*y],1),.012+.085*np.sin(np.clip(y*1.15+.10,0,1)*math.pi)**.8,(1,1,1),16,squash=.38),br)
    for x in(-.70,.70):put(blob((x,.81,0),.06,(1,1,1),16,10),br)
    nx,ny=90,110;V=[];C=[];rg=np.random.default_rng(2);fr=rg.uniform(-.05,.05,nx)
    for j in range(ny):
        for i in range(nx):
            u=i/(nx-1)*2-1;v=j/(ny-1);L=1.55+fr[i]*1.3-.36*(1-abs(abs(u)-.5)*2)*0+.26*(1-abs(u))*1.0;z=.10+.055*math.sin(u*7+.8)*v**.7+.03*math.sin(u*13+2*v)*v+.05*v;V.append((u*(.60-.015*v),.77-L*v,z));e=(u/.42)**2+((v-.40)/.21)**2;ring=.62<e<1.;bar=(abs(u)<.055 and .16<v<.64) or(e<.13);C.append(1 if ring or bar else(2 if abs(u)>.88 else 0))
    f=[[],[],[]]
    for j in range(ny-1):
        for i in range(nx-1):a=j*nx+i;f[C[a]]+=[(a,a+nx,a+1),(a+1,a+nx,a+nx+1)]
    al=Mesh(V,sum(f,[]));ms=[mat('#3f0f0d','#8a2a20',(.85,1),0,9,.5,.012),mat('#6b5230','#c2a163',(.7,.95),0,12,.4,.01),mat('#1d1712','#4a3a28',(.85,1),0,9,.4,.01)]
    o=put(al,ms[0]);[o.data.materials.append(x) for x in ms[1:]];k=0
    for g in range(3):
        for _ in f[g]:o.data.polygons[k].material_index=g;k+=1
    m=o.modifiers.new('s','SOLIDIFY');m.thickness=.018
CFG=dict(build=(2.55,.10),village=(2.62,.34),ages=(2.55,.12),council=(2.35,.36),wonders=(2.55,.16),realm=(2.75,.08))
if __name__=='__main__':
    for k,(sc,el) in CFG.items():
        if only and k not in only:continue
        reset(sc,el);globals()[k]();bpy.context.scene.render.filepath=f'{OUT}/{k}.png';bpy.ops.render.render(write_still=True)
