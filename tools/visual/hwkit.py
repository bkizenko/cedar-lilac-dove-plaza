"""Hearthwild asset kit: mesh building, Blender decimation, GLB writing and Cycles previews.
Game space everywhere: metres, +Y up, animals face +X, origin on the ground. Colour lives in COLOR_0 (linear), so every asset shares
two materials: HW_Palette (solid) and HW_Foliage (double sided). No textures."""
import json,struct,math,os,sys
import numpy as np
def lin(h,k=1.):
    c=np.array([int(h[i:i+2],16)/255 for i in(1,3,5)]);return np.where(c<=.04045,c/12.92,((c+.055)/1.055)**2.4)*k
def mix(a,b,t):t=np.clip(np.asarray(t,float),0,1);t=t[...,None] if t.ndim else t;return a*(1-t)+b*t
def unit(v):v=np.asarray(v,float);return v/(np.linalg.norm(v,axis=-1,keepdims=True)+1e-12)
def noise(p,s,seed=0):
    """smooth value noise -1..1"""
    q=np.asarray(p)*s+seed*17.31;i=np.floor(q).astype(np.int64);f=q-i;f=f*f*(3-2*f);o=0
    for dx in(0,1):
        for dy in(0,1):
            for dz in(0,1):
                h=(i[...,0]+dx)*374761393+(i[...,1]+dy)*668265263+(i[...,2]+dz)*2147483647+seed*974711;h=(h^(h>>13))*1274126177;h=((h^(h>>16))&0xffff)/32767.5-1
                o=o+h*np.where(dx,f[...,0],1-f[...,0])*np.where(dy,f[...,1],1-f[...,1])*np.where(dz,f[...,2],1-f[...,2])
    return o
TAGS=['plain','wood','thatch','hide','daub','rock','earth','grass','leaf'];TAG=[0]
def tagged(name):
    """decorator: everything a builder returns is made of this material"""
    def d(f):
        def g(*a,**k):
            m=f(*a,**k);[setattr(x,'k',np.full(len(x.v),TAGS.index(name))) for x in (m if isinstance(m,tuple) else (m,))];return m
        return g
    return d
class Mesh:
    """triangle soup with shared vertices: v,n,c (N,3) t (M,3); optional j,w skin"""
    def __init__(s,v=None,t=None,c=None,n=None,j=None,w=None,uv=None):
        s.uv=uv;s.k=np.zeros(len(v) if v is not None else 0,int)
        s.v=np.zeros((0,3)) if v is None else np.asarray(v,float).reshape(-1,3);s.t=np.zeros((0,3),int) if t is None else np.asarray(t,int).reshape(-1,3)
        s.c=np.ones_like(s.v) if c is None else np.broadcast_to(np.asarray(c,float),s.v.shape).copy();s.n=n if n is not None else (s.vnormals() if len(s.t) else np.zeros_like(s.v));s.j,s.w=j,w
    def vnormals(s):
        a,b,c=(s.v[s.t[:,i]] for i in range(3));f=np.cross(b-a,c-a);n=np.zeros_like(s.v)
        for i in range(3):np.add.at(n,s.t[:,i],f)
        return unit(n)
    def flat(s):
        """hard edges: split every face"""
        i=s.t.reshape(-1);o=Mesh(s.v[i],np.arange(len(i)).reshape(-1,3),s.c[i],uv=None if s.uv is None else s.uv[i]);o.k=s.k[i] if len(s.k)==len(s.v) else np.zeros(len(i),int);return o
    def crease(s,deg=38):
        """split normals where faces meet more sharply than deg"""
        f=s.v[s.t];fn=np.cross(f[:,1]-f[:,0],f[:,2]-f[:,0]);fu=unit(fn);key={};V=[];N=[];C=[];T=np.zeros_like(s.t);by=[[] for _ in s.v]
        for fi,tr in enumerate(s.t):
            for k in tr:by[k].append(fi)
        cs=math.cos(math.radians(deg))
        for fi,tr in enumerate(s.t):
            for q,k in enumerate(tr):
                n=sum(fn[g] for g in by[k] if fu[g]@fu[fi]>cs);n=unit(n);kk=(k,)+tuple(np.round(n,2))
                if kk not in key:key[kk]=len(V);V.append(s.v[k]);N.append(n);C.append(s.c[k])
                T[fi,q]=key[kk]
        return Mesh(np.array(V),T,np.array(C),np.array(N))
    def xf(s,M):
        M=np.asarray(M,float);R=M[:3,:3];o=Mesh(s.v@R.T+M[:3,3],s.t.copy(),s.c.copy(),unit(s.n@np.linalg.inv(R)),s.j,s.w,s.uv)
        o.k=s.k
        if np.linalg.det(R)<0:o.t=o.t[:,::-1]
        return o
    def at(s,x=0,y=0,z=0,ry=0,rx=0,rz=0,k=1):return s.xf(trs((x,y,z),ry,rx,rz,k))
    @property
    def tris(s):return len(s.t)
def trs(p=(0,0,0),ry=0,rx=0,rz=0,k=1):
    c,S=math.cos,math.sin;Y=np.array([[c(ry),0,S(ry)],[0,1,0],[-S(ry),0,c(ry)]]);X=np.array([[1,0,0],[0,c(rx),-S(rx)],[0,S(rx),c(rx)]]);Z=np.array([[c(rz),-S(rz),0],[S(rz),c(rz),0],[0,0,1]])
    M=np.eye(4);M[:3,:3]=(Y@X@Z)*np.asarray(k);M[:3,3]=p;return M
def join(ms):
    ms=[m for m in ms if m is not None and len(m.t)];
    if not ms:return Mesh()
    o=np.cumsum([0]+[len(m.v) for m in ms[:-1]]);sk=any(m.j is not None for m in ms)
    O=Mesh(np.vstack([m.v for m in ms]),np.vstack([m.t+k for m,k in zip(ms,o)]),np.vstack([m.c for m in ms]),np.vstack([m.n for m in ms]),
      np.vstack([m.j for m in ms]) if sk else None,np.vstack([m.w for m in ms]) if sk else None,np.vstack([m.uv if m.uv is not None else np.full((len(m.v),2),.002) for m in ms]) if any(m.uv is not None for m in ms) else None);O.k=np.concatenate([m.k if len(m.k)==len(m.v) else np.zeros(len(m.v),int) for m in ms]);return O
def tube(path,rad,col,sides=6,cap=True,squash=1.,twist=0,ridge=None,smooth=True):
    """sweep; rad scalar/array, col (3,) or (n,3)"""
    p=np.asarray(path,float);n=len(p);rad=np.broadcast_to(rad,n);col=np.broadcast_to(col,(n,3));T=unit(np.gradient(p,axis=0));u=np.array([0,0,1.]) if abs(T[0]@[0,0,1.])<.9 else np.array([1.,0,0]);V=[];C=[];U=[];q=sides+1;ln=np.concatenate([[0],np.cumsum(np.linalg.norm(np.diff(p,axis=0),axis=1))]);g=2*math.pi*max(float(np.max(rad)),.02);off=float(abs(p[0]).sum()*7.3)%1
    for i in range(n):
        u=unit(u-T[i]*(u@T[i]));w=np.cross(T[i],u)
        for k in range(q):
            a=2*math.pi*(k%sides)/sides+twist*i;r=rad[i]*(1+(ridge[i] if ridge is not None else 0));V.append(p[i]+r*(math.cos(a)*u+math.sin(a)*w*squash));C.append(col[i]);U.append((k/sides*g+off,ln[i]+off))
    t=[]
    for i in range(n-1):
        for k in range(sides):a=i*q+k;b=a+1;t+=[(a,b,a+q),(b,b+q,a+q)]
    m=Mesh(V,t,C);A=m.n.reshape(n,q,3);A[:,0]=A[:,-1]=unit(A[:,0]+A[:,-1]);m.n=A.reshape(-1,3);m.uv=np.array(U)
    if cap:
        cs=[m]
        for e,i in((0,0),(1,n-1)):
            ring=m.v[i*q:i*q+sides];VV=np.vstack([p[i][None],ring]);tt=[(0,1+k,1+(k+1)%sides) if e else (0,1+(k+1)%sides,1+k) for k in range(sides)];x=Mesh(VV,tt,col[i]);cs.append(x)
        m=join(cs)
    return m
def ribbon(p,w,c,side=None):
    """flat leaf: path (n,3), widths, colours; last width 0 makes a tip"""
    p=np.asarray(p,float);n=len(p);w=np.broadcast_to(w,n);c=np.broadcast_to(c,(n,3));T=unit(np.gradient(p,axis=0));s=unit(np.cross(T,[0,1,0]) if side is None else np.broadcast_to(side,p.shape));V=[];C=[];t=[];row=[]
    for i in range(n):
        if w[i]<=1e-6:row.append((len(V),));V.append(p[i]);C.append(c[i])
        else:row.append((len(V),len(V)+1));V+=[p[i]-s[i]*w[i]/2,p[i]+s[i]*w[i]/2];C+=[c[i]]*2
    for a,b in zip(row,row[1:]):
        if len(a)==2 and len(b)==2:t+=[(a[0],a[1],b[0]),(a[1],b[1],b[0])]
        elif len(a)==2:t.append((a[0],a[1],b[0]))
        elif len(b)==2:t.append((a[0],b[1],b[0]))
    m=Mesh(V,t,C);m.n=unit(m.n*np.sign(m.n[:,1:2]+1e-9)*.5+np.array([0,.8,0]));return m
def blob(c,r,col,seg=6,rings=4,top=None):
    V=[];t=[];C=[]
    for i in range(rings+1):
        a=math.pi*i/rings
        for k in range(seg):b=2*math.pi*k/seg;V.append((math.sin(a)*math.cos(b),math.cos(a),math.sin(a)*math.sin(b)))
    V=np.array(V);n=V.copy()
    for i in range(rings):
        for k in range(seg):
            a=i*seg+k;b=i*seg+(k+1)%seg
            if i>0:t.append((a,b,a+seg))
            if i<rings-1:t.append((b,b+seg,a+seg))
    C=np.broadcast_to(col,V.shape) if top is None else mix(np.asarray(col),np.asarray(top),(V[:,1]+1)/2);r=np.broadcast_to(r,3);return Mesh(V*r+c,t,C,unit(n/r))
def box(lo,hi,col,jit=0,rng=None,bevel=0):
    lo,hi=np.array(lo,float),np.array(hi,float);V=np.array([[x,y,z] for x in(0,1) for y in(0,1) for z in(0,1)],float)
    v=lo+V*(hi-lo)
    if jit:v=v+rng.normal(0,jit,v.shape)
    q=[(0,1,3,2),(4,6,7,5),(0,4,5,1),(2,3,7,6),(0,2,6,4),(1,5,7,3)];t=[x for a,b,c,d in q for x in((a,b,c),(a,c,d))];return Mesh(v,t,col).flat()
@tagged('wood')
def log(a,b,r,col,rng,sides=7,n=4,taper=.88,end=None,bend=.012):
    """round timber with slight bend, bark streaks and pale cut ends"""
    a,b=np.array(a,float),np.array(b,float);L=np.linalg.norm(b-a);t=np.linspace(0,1,n)[:,None];p=a+(b-a)*t+rng.normal(0,bend*L/2,(n,3))*np.sin(np.pi*t);rr=r*(1+(taper-1)*t[:,0])*(1+rng.normal(0,.05,n))
    m=tube(p,rr,col,sides,False);s=np.repeat(np.pad(rng.uniform(.78,1.18,sides),(0,1),mode='wrap')[None],n,0).reshape(-1)[:,None];m.c=m.c*s*(1+.18*noise(m.v,9,3))[:,None];caps=[]
    for i,sg in((0,-1),(n-1,1)):
        ring=m.v[i*(sides+1):i*(sides+1)+sides];V=np.vstack([p[i][None]+0,ring]);tt=[(0,1+k,1+(k+1)%sides)[::1 if sg>0 else -1] for k in range(sides)];caps.append(Mesh(V,tt,end if end is not None else np.asarray(col)*1.7).flat())
    return join([m]+caps)
# ---------- signed distance bodies
class Sdf:
    def __init__(s):s.p=[]
    def cone(s,a,b,ra,rb,k=.02,sz=1.):s.p.append(('c',np.array(a,float),np.array(b,float),ra,rb,k,sz));return s
    def ell(s,c,r,k=.02,rz=0):s.p.append(('e',np.array(c,float),np.array(r,float),rz,0,k,1));return s
    def cut(s,c,r,k=.01,rz=0):s.p.append(('x',np.array(c,float),np.array(r,float),rz,0,k,1));return s
    def __call__(s,q):
        d=None
        for kind,a,b,x,y,k,sz in s.p:
            if kind=='c':
                Z=np.array([1,1,1/sz]);P=(q-a)*Z;B=(b-a)*Z;h=np.clip((P@B)/(B@B+1e-12),0,1);e=np.linalg.norm(P-h[...,None]*B,axis=-1)-(x+(y-x)*h)
            else:
                P=q-a;c,S=math.cos(x),math.sin(x);P=np.stack([c*P[...,0]+S*P[...,1],-S*P[...,0]+c*P[...,1],P[...,2]],-1);k0=np.linalg.norm(P/b,axis=-1);k1=np.linalg.norm(P/(b*b),axis=-1);e=k0*(k0-1)/(k1+1e-9)
            if d is None:d=e
            elif kind=='x':e=-e;h=np.clip(.5-.5*(d-e)/k,0,1);d=d*(1-h)+e*h+k*h*(1-h)
            else:h=np.clip(.5+.5*(d-e)/k,0,1);d=d*(1-h)+e*h-k*h*(1-h)
        return d
    def bounds(s):
        P=[]
        for kind,a,b,x,y,k,sz in s.p:
            if kind=='c':P+=[a-max(x,y),a+max(x,y),b-max(x,y),b+max(x,y)]
            elif kind=='e':P+=[a-b.max(),a+b.max()]
        P=np.array(P);return P.min(0)-.05,P.max(0)+.05
_K=np.array([[1,-1,-1],[-1,-1,1],[-1,1,-1],[1,1,1.]])
def grad(f,p,e=2e-3):return unit(sum(k*f(p+k*e)[...,None] for k in _K))
_R=np.random.default_rng(1).random((96,96,96)).astype('f4')*2-1
def fast(p,s,seed=0):
    """quick trilinear noise from a wrapped random block"""
    from scipy.ndimage import map_coordinates
    return map_coordinates(_R,(p*s+seed*13.7).T,order=1,mode='grid-wrap')
def isosurface(f,lo,hi,res):
    from skimage.measure import marching_cubes
    ax=[np.arange(l,h,res) for l,h in zip(lo,hi)];G=np.stack(np.meshgrid(*ax,indexing='ij'),-1);D=np.stack([f(g) for g in G])
    v,t,_,_=marching_cubes(D,0,spacing=(res,)*3);v=v+np.array(lo);a,b,c=(v[t[:,i]] for i in range(3))
    return v,(t if ((a*np.cross(b,c)).sum()>0) else t[:,::-1])
def ao(f,p,n,scale):
    o=0
    for h,w in((.03,.5),(.08,.3),(.18,.2)):h=h*scale;o=o+w*np.clip((h-f(p+n*h))/h,0,1)
    return 1-.72*o
def decimate(v,t,target):
    import bpy
    if len(t)<=target:return v,t
    me=bpy.data.meshes.new('d');me.from_pydata([tuple(x) for x in v],[],[tuple(int(i) for i in x) for x in t]);ob=bpy.data.objects.new('d',me);bpy.context.scene.collection.objects.link(ob);m=ob.modifiers.new('d','DECIMATE');m.ratio=target/len(t);m.use_collapse_triangulate=True
    e=ob.evaluated_get(bpy.context.evaluated_depsgraph_get());q=e.to_mesh();V=np.array([x.co[:] for x in q.vertices]);T=np.array([p.vertices[:] for p in q.polygons]);e.to_mesh_clear();bpy.data.objects.remove(ob);bpy.data.meshes.remove(me);return V,T
# ---------- GLB
MATS=[{'name':'HW_Palette','pbrMetallicRoughness':{'metallicFactor':0,'roughnessFactor':.92}},{'name':'HW_Foliage','doubleSided':True,'pbrMetallicRoughness':{'metallicFactor':0,'roughnessFactor':.88}},{'name':'HW_Gloss','pbrMetallicRoughness':{'metallicFactor':0,'roughnessFactor':.12}}]
def write_glb(path,name,lods,extras=None,skeleton=None,lift=0,sockets=None,textures=None):
    """lods: list of [Mesh, material index] lists. Nodes: <name>_LOD0.. under root <name>; skeleton uses the game's bone ids and rest frames."""
    buf=bytearray();views=[];acc=[];meshes=[];nodes=[{'name':name,'children':[],'extras':extras or {}}]
    def add(a,ct,ty,target=None,norm=False,mm=False):
        while len(buf)%4:buf.append(0)
        views.append({'buffer':0,'byteOffset':len(buf),'byteLength':a.nbytes,**({'target':target} if target else {})});buf.extend(a.tobytes())
        acc.append({'bufferView':len(views)-1,'componentType':ct,'count':len(a) if ty!='SCALAR' else a.size,'type':ty,**({'normalized':True} if norm else {}),**({'min':a.min(0).tolist(),'max':a.max(0).tolist()} if mm else {})});return len(acc)-1
    mats=[dict(m) for m in MATS];imgs=[];texs=[]
    if textures: # material 3: this asset's own hide, base colour x COLOR_0 plus tangent normal map
        for k in('base','normal'):
            while len(buf)%4:buf.append(0)
            d=open(textures[k],'rb').read();views.append({'buffer':0,'byteOffset':len(buf),'byteLength':len(d)});buf.extend(d);imgs.append({'bufferView':len(views)-1,'mimeType':'image/jpeg','name':f'{name}_{k}'});texs.append({'source':len(imgs)-1,'sampler':0})
        mats.append({'name':'HW_Hide_'+name,'pbrMetallicRoughness':{'metallicFactor':0,'roughnessFactor':.74,'baseColorTexture':{'index':0}},'normalTexture':{'index':1},'doubleSided':True})
    skins=[]
    if skeleton:
        ids=[b['id'] for b in skeleton];base=len(nodes);G=[]
        for b in skeleton:
            m=np.array(b['m'],float).reshape(4,4).T.copy();m[1,3]+=lift;G.append(m)
        for i,b in enumerate(skeleton):
            loc=G[i] if b['parent'] is None else np.linalg.inv(G[ids.index(b['parent'])])@G[i];nodes.append({'name':b['id'],'matrix':np.round(loc,7).T.reshape(-1).tolist()})
        for i,b in enumerate(skeleton):
            if b['parent'] is None:nodes[0]['children'].append(base+i)
            else:nodes[base+ids.index(b['parent'])].setdefault('children',[]).append(base+i)
        ib=np.stack([np.linalg.inv(g).T for g in G]).astype('<f4');ib[...,3]=[0,0,0,1]
        skins=[{'joints':[base+i for i in range(len(ids))],'inverseBindMatrices':add(ib.reshape(-1,16),5126,'MAT4'),'skeleton':base}]
    for i,parts in enumerate(lods):
        pr=[]
        for m,mat in parts:
            if not len(m.t):continue
            at={'POSITION':add(m.v.astype('<f4'),5126,'VEC3',34962,mm=True),'NORMAL':add(unit(m.n).astype('<f4'),5126,'VEC3',34962)}
            c=np.concatenate([np.clip(m.c,0,1),np.ones((len(m.c),1))],1);at['COLOR_0']=add((c*65535+.5).astype('<u2'),5123,'VEC4',34962,True)
            if mat==3:at['TEXCOORD_0']=add((m.uv*[1,-1]+[0,1]).astype('<f4'),5126,'VEC2',34962)
            if skeleton:at['JOINTS_0']=add(m.j.astype('u1'),5121,'VEC4',34962);at['WEIGHTS_0']=add(m.w.astype('<f4'),5126,'VEC4',34962)
            pr.append({'attributes':at,'indices':add(m.t.astype('<u2' if len(m.v)<65536 else '<u4').reshape(-1),5123 if len(m.v)<65536 else 5125,'SCALAR',34963),'material':mat})
        meshes.append({'name':f'{name}_LOD{i}','primitives':pr});nodes[0]['children'].append(len(nodes));nodes.append({'name':f'{name}_LOD{i}','mesh':len(meshes)-1,**({'skin':0} if skeleton else {})})
    for k,p in (sockets or {}).items():nodes[0]['children'].append(len(nodes));nodes.append({'name':'socket_'+k,'translation':[float(x) for x in p]})
    while len(buf)%4:buf.append(0)
    g={'asset':{'version':'2.0','generator':'hearthwild tools/visual','copyright':'Original work for this game'},'scene':0,'scenes':[{'nodes':[0]}],'nodes':nodes,'meshes':meshes,'materials':mats,'accessors':acc,'bufferViews':views,'buffers':[{'byteLength':len(buf)}],**({'skins':skins} if skins else {}),**({'images':imgs,'textures':texs,'samplers':[{'magFilter':9729,'minFilter':9987,'wrapS':33071,'wrapT':33071}]} if imgs else {})}
    j=json.dumps(g,separators=(',',':')).encode();j+=b' '*(-len(j)%4);os.makedirs(os.path.dirname(path),exist_ok=True)
    open(path,'wb').write(struct.pack('<III',0x46546C67,2,28+len(j)+len(buf))+struct.pack('<II',len(j),0x4E4F534A)+j+struct.pack('<II',len(buf),0x004E4942)+bytes(buf));return [sum(m.tris for m,_ in p) for p in lods]
# ---------- preview
def scene_reset(bg=('#b9c9cf',.9),ground='#5d6a35',sun=3.6,size=400):
    import bpy
    bpy.ops.wm.read_factory_settings(use_empty=True);bpy.ops.preferences.addon_enable(module='cycles');s=bpy.context.scene;s.render.engine='CYCLES';s.cycles.use_denoising=True;s.view_settings.view_transform='AgX';s.view_settings.look='AgX - Medium High Contrast'
    w=bpy.data.worlds.new('w');s.world=w;w.use_nodes=True;w.node_tree.nodes['Background'].inputs[0].default_value=(*lin(bg[0]),1);w.node_tree.nodes['Background'].inputs[1].default_value=bg[1]
    l=bpy.data.lights.new('sun','SUN');l.energy=sun;l.angle=.02;l.color=(1,.9,.74);o=bpy.data.objects.new('sun',l);o.rotation_euler=(math.radians(52),0,math.radians(38));s.collection.objects.link(o)
    if ground:
        g=Mesh([(-size,0,-size),(-size,0,size),(size,0,size),(size,0,-size)],[(0,1,2),(0,2,3)],lin(ground));place(g,'ground')
    return s
_m={}
def place(m,name='m',M=None,foliage=False):
    import bpy
    if M is not None:m=m.xf(M)
    me=bpy.data.meshes.new(name);v=np.stack([m.v[:,0],-m.v[:,2],m.v[:,1]],1);me.from_pydata(v.tolist(),[],m.t.tolist());me.shade_smooth()
    a=me.color_attributes.new('Col','FLOAT_COLOR','POINT');a.data.foreach_set('color',np.concatenate([np.clip(m.c,0,1),np.ones((len(m.c),1))],1).astype('f4').reshape(-1))
    n=np.stack([m.n[:,0],-m.n[:,2],m.n[:,1]],1);me.normals_split_custom_set_from_vertices(n.tolist())
    k='fol' if foliage else 'pal';mat=bpy.data.materials.get(k)
    if not mat:
        mat=bpy.data.materials.new(k);mat.use_nodes=True;nt=mat.node_tree;b=nt.nodes['Principled BSDF'];b.inputs['Roughness'].default_value=.9;x=nt.nodes.new('ShaderNodeVertexColor');x.layer_name='Col';nt.links.new(x.outputs[0],b.inputs['Base Color'])
        if foliage:b.inputs['Transmission Weight'].default_value=0
    me.materials.append(mat);o=bpy.data.objects.new(name,me);bpy.context.scene.collection.objects.link(o);return o
def shot(path,eye,look,res=(1500,900),lens=50,samples=48):
    import bpy
    from mathutils import Vector
    s=bpy.context.scene;c=bpy.data.cameras.new('c');c.lens=lens;c.clip_end=2000;_d=globals().get('_dof')
    if _d:c.dof.use_dof=True;c.dof.focus_distance=_d[0]*.93;c.dof.aperture_fstop=_d[1]
    o=bpy.data.objects.new('c',c);s.collection.objects.link(o);e=Vector((eye[0],-eye[2],eye[1]));t=Vector((look[0],-look[2],look[1]));o.location=e;o.rotation_euler=(t-e).to_track_quat('-Z','Y').to_euler();s.camera=o
    s.render.resolution_x,s.render.resolution_y=res;s.cycles.samples=samples;s.render.filepath=path;bpy.ops.render.render(write_still=True)

def unwrap(v,t,margin=.004):
    """Blender smart projection; returns split vertices, triangles, uv and source vertex index"""
    import bpy
    me=bpy.data.meshes.new('u');me.from_pydata(v.tolist(),[],[tuple(int(i) for i in x) for x in t]);o=bpy.data.objects.new('u',me);bpy.context.scene.collection.objects.link(o);bpy.context.view_layer.objects.active=o;o.select_set(True)
    bpy.ops.object.mode_set(mode='EDIT');bpy.ops.mesh.select_all(action='SELECT');bpy.ops.uv.smart_project(angle_limit=math.radians(62),island_margin=margin,area_weight=.3);bpy.ops.object.mode_set(mode='OBJECT')
    uv=np.empty(len(me.loops)*2);me.uv_layers.active.data.foreach_get('uv',uv);uv=uv.reshape(-1,2)*.985+.012;vi=np.empty(len(me.loops),int);me.loops.foreach_get('vertex_index',vi);bpy.data.objects.remove(o);bpy.data.meshes.remove(me)
    key=np.concatenate([vi[:,None],np.round(uv*65536).astype(int)],1);_,first,inv=np.unique(key,axis=0,return_index=True,return_inverse=True);return v[vi[first]],inv.reshape(-1,3),uv[first],vi[first]
def texels(v,t,uv,n,size):
    """rasterise UV space: per covered texel the 3D point, smooth normal, tangent frame"""
    idx=np.full((size,size),-1,int);bar=np.zeros((size,size,3));P=uv[t]*size-.5
    for i,(a,b,c) in enumerate(P):
        lo=np.maximum(np.floor(np.minimum(np.minimum(a,b),c)).astype(int)-1,0);hi=np.minimum(np.ceil(np.maximum(np.maximum(a,b),c)).astype(int)+2,size);X,Y=np.meshgrid(np.arange(lo[0],hi[0]),np.arange(lo[1],hi[1]))
        d=(b[1]-c[1])*(a[0]-c[0])+(c[0]-b[0])*(a[1]-c[1])
        if abs(d)<1e-9:continue
        w0=((b[1]-c[1])*(X-c[0])+(c[0]-b[0])*(Y-c[1]))/d;w1=((c[1]-a[1])*(X-c[0])+(a[0]-c[0])*(Y-c[1]))/d;w2=1-w0-w1;e=1.2/max(1,math.sqrt(abs(d)));m=(w0>=-e)&(w1>=-e)&(w2>=-e);inside=(w0>=0)&(w1>=0)&(w2>=0);cur=idx[lo[1]:hi[1],lo[0]:hi[0]];m&=(cur<0)|inside
        cur[m]=i;bar[lo[1]:hi[1],lo[0]:hi[0]][m]=np.stack([w0,w1,w2],-1)[m]
    y,x=np.nonzero(idx>=0);f=idx[y,x];w=bar[y,x][...,None];tr=t[f];p=(v[tr]*w).sum(1);nn=unit((n[tr]*w).sum(1));e1=v[t[:,1]]-v[t[:,0]];e2=v[t[:,2]]-v[t[:,0]];d1=uv[t[:,1]]-uv[t[:,0]];d2=uv[t[:,2]]-uv[t[:,0]];r=d1[:,0]*d2[:,1]-d2[:,0]*d1[:,1];r=np.where(abs(r)<1e-12,1e-12,r)[:,None]
    T=((e1*d2[:,1:]-e2*d1[:,1:])/r)[f];B=((e2*d1[:,:1]-e1*d2[:,:1])/r)[f];T=unit(T-nn*(T*nn).sum(1,keepdims=True));Bs=np.sign((np.cross(nn,T)*B).sum(1,keepdims=True));return y,x,p,nn,T,np.cross(nn,T)*Bs
def dilate(img,mask,it=10):
    from scipy.ndimage import distance_transform_edt
    d,ij=distance_transform_edt(~mask,return_indices=True);return img[ij[0],ij[1]]
def srgb(c):c=np.clip(c,0,1);return np.where(c<=.0031308,c*12.92,1.055*c**(1/2.4)-.055)
def place_tex(m,base,normal,name='hd',M=None,rough=.72,strength=1.):
    """preview of a textured asset (base colour x COLOR_0, tangent normal map)"""
    import bpy
    o=place(m,name,M);me=o.data;uvl=me.uv_layers.new(name='UV');li=np.empty(len(me.loops),int);me.loops.foreach_get('vertex_index',li);uvl.data.foreach_set('uv',m.uv[li].reshape(-1));mat=bpy.data.materials.get(name)
    if not mat:
        mat=bpy.data.materials.new(name);mat.use_nodes=True;nt=mat.node_tree;b=nt.nodes['Principled BSDF'];b.inputs['Roughness'].default_value=rough;I=nt.nodes.new('ShaderNodeTexImage');I.image=bpy.data.images.load(base);X=nt.nodes.new('ShaderNodeVertexColor');X.layer_name='Col';mx=nt.nodes.new('ShaderNodeMix');mx.data_type='RGBA';mx.blend_type='MULTIPLY';mx.inputs[0].default_value=1
        nt.links.new(I.outputs[0],mx.inputs[6]);nt.links.new(X.outputs[0],mx.inputs[7]);nt.links.new(mx.outputs[2],b.inputs['Base Color']);J=nt.nodes.new('ShaderNodeTexImage');J.image=bpy.data.images.load(normal);J.image.colorspace_settings.name='Non-Color';nm=nt.nodes.new('ShaderNodeNormalMap');nm.uv_map='UV';nm.inputs['Strength'].default_value=strength;nt.links.new(J.outputs[0],nm.inputs['Color']);nt.links.new(nm.outputs[0],b.inputs['Normal'])
    me.materials.clear();me.materials.append(mat);return o

# ---------- textured preview: the same seven tiling maps the game would load
SCALE={'wood':(.55,1.3),'thatch':(1.5,1.5),'hide':(1.7,1.7),'daub':(2.2,2.2),'rock':(1.1,1.1),'earth':(3.2,3.2),'grass':(2.6,2.6)}
def boxuv(m):
    """planar mapping by dominant face direction, for anything without its own coordinates"""
    f=m.flat();n=np.abs(np.cross(f.v[1::3]-f.v[0::3],f.v[2::3]-f.v[0::3])).argmax(1).repeat(3);p=f.v;return np.where((n==0)[:,None],p[:,[2,1]],np.where((n==1)[:,None],p[:,[0,2]],p[:,[0,1]]))
def place_real(m,texdir,name='m',M=None,bump=1.):
    """one Blender object per material tag, base x vertex colour + normal map"""
    import bpy
    if M is not None:m=m.xf(M)
    C=m.t.reshape(-1);tagv=m.k[m.t[:,0]] if len(m.k)==len(m.v) else np.zeros(len(m.t),int);bu=boxuv(m);own=np.zeros(len(C),bool)
    if m.uv is not None:own=(np.abs(m.uv[C]-.002).max(1)>1e-9).reshape(-1,3).any(1).repeat(3)
    UV=np.where(own[:,None],m.uv[C] if m.uv is not None else 0,bu);obs=[]
    for tg in np.unique(tagv):
        nm=TAGS[tg];ix=np.where(tagv==tg)[0];lo=(ix[:,None]*3+np.arange(3)).reshape(-1);vi=C[lo];us,inv=np.unique(vi,return_inverse=True);me=bpy.data.meshes.new(name);v=m.v[us];me.from_pydata(np.stack([v[:,0],-v[:,2],v[:,1]],1).tolist(),[],inv.reshape(-1,3).tolist());me.shade_smooth()
        a=me.color_attributes.new('Col','FLOAT_COLOR','POINT');a.data.foreach_set('color',np.concatenate([np.clip(m.c[us],0,4),np.ones((len(us),1))],1).astype('f4').reshape(-1));sc=SCALE.get(nm,(1,1));l=me.uv_layers.new(name='UV');l.data.foreach_set('uv',(UV[lo]/np.array(sc)).astype('f4').reshape(-1));n=m.n[us];me.normals_split_custom_set_from_vertices(np.stack([n[:,0],-n[:,2],n[:,1]],1).tolist())
        mat=bpy.data.materials.get('R_'+nm)
        if not mat:
            mat=bpy.data.materials.new('R_'+nm);mat.use_nodes=True;nt=mat.node_tree;b=nt.nodes['Principled BSDF'];b.inputs['Roughness'].default_value=.95;b.inputs['Specular IOR Level'].default_value=.18;x=nt.nodes.new('ShaderNodeVertexColor');x.layer_name='Col'
            if nm in SCALE:
                i=nt.nodes.new('ShaderNodeTexImage');i.image=bpy.data.images.load(f'{texdir}/{nm}_base.jpg');mx=nt.nodes.new('ShaderNodeMix');mx.data_type='RGBA';mx.blend_type='MULTIPLY';mx.inputs[0].default_value=1;mx.clamp_result=False;g=nt.nodes.new('ShaderNodeVectorMath');g.operation='SCALE';g.inputs[3].default_value=3.6
                nt.links.new(i.outputs[0],mx.inputs[6]);nt.links.new(x.outputs[0],mx.inputs[7]);nt.links.new(mx.outputs[2],g.inputs[0]);nt.links.new(g.outputs[0],b.inputs['Base Color']);j=nt.nodes.new('ShaderNodeTexImage');j.image=bpy.data.images.load(f'{texdir}/{nm}_normal.jpg');j.image.colorspace_settings.name='Non-Color';nn=nt.nodes.new('ShaderNodeNormalMap');nn.uv_map='UV';nn.inputs[0].default_value=bump;nt.links.new(j.outputs[0],nn.inputs[1]);nt.links.new(nn.outputs[0],b.inputs['Normal'])
            else:nt.links.new(x.outputs[0],b.inputs['Base Color'])
        me.materials.append(mat);o=bpy.data.objects.new(name,me);bpy.context.scene.collection.objects.link(o);obs.append(o)
    return obs

# ---------- textured export: shared tiling maps by relative address, colour in COLOR_0
TEXTAGS=['wood','thatch','hide','daub','rock','earth','grass'];GAIN=3.6
def split_tags(m,foliage):
    """one mesh per surface: (mesh with uv, material name)"""
    if not len(m.t):return []
    C=m.t.reshape(-1);tg=m.k[m.t[:,0]] if len(m.k)==len(m.v) else np.zeros(len(m.t),int);bu=boxuv(m);own=np.zeros(len(C),bool)
    if m.uv is not None:own=(np.abs(m.uv[C]-.002).max(1)>1e-9).reshape(-1,3).any(1).repeat(3)
    UV=np.where(own[:,None],m.uv[C] if m.uv is not None else 0,bu);out=[]
    for g in np.unique(tg):
        nm=TAGS[g];lo=(np.where(tg==g)[0][:,None]*3+np.arange(3)).reshape(-1);tx=nm in TEXTAGS;uv=UV[lo]/np.array(SCALE.get(nm,(1,1)));key=np.concatenate([C[lo][:,None],np.round(uv*4096)],1) if tx else C[lo][:,None];_,fi,inv=np.unique(key,axis=0,return_index=True,return_inverse=True);src=C[lo][fi]
        o=Mesh(m.v[src],inv.reshape(-1,3),np.clip(m.c[src]*(GAIN if tx else 1),0,1),m.n[src],uv=uv[fi]);out.append((o,nm if tx else ('leaf' if foliage else 'plain')))
    return out
def write_glb_tex(path,name,lods,texrel,extras=None):
    """lods: [(solid, foliage), ...]. Materials HW_<surface>; images are shared files, never embedded"""
    parts=[[p for m,f in((a,False),(b,True)) for p in split_tags(m,f)] for a,b in lods];names=sorted({n for L in parts for _,n in L});buf=bytearray();views=[];acc=[];imgs=[];texs=[];mats=[]
    def add(a,ct,ty,target,norm=False,mm=False):
        while len(buf)%4:buf.append(0)
        views.append({'buffer':0,'byteOffset':len(buf),'byteLength':a.nbytes,'target':target});buf.extend(a.tobytes());acc.append({'bufferView':len(views)-1,'componentType':ct,'count':len(a) if ty!='SCALAR' else a.size,'type':ty,**({'normalized':True} if norm else {}),**({'min':a.min(0).tolist(),'max':a.max(0).tolist()} if mm else {})});return len(acc)-1
    for n in names:
        mt={'name':'HW_'+n,'doubleSided':n in('leaf','hide','thatch'),'pbrMetallicRoughness':{'metallicFactor':0,'roughnessFactor':.95}}
        if n in TEXTAGS:
            for k in('base','normal'):imgs.append({'uri':f'{texrel}/{n}_{k}.jpg'});texs.append({'source':len(imgs)-1,'sampler':0})
            mt['pbrMetallicRoughness']['baseColorTexture']={'index':len(texs)-2};mt['normalTexture']={'index':len(texs)-1}
        mats.append(mt)
    nodes=[{'name':name,'children':[],'extras':extras or {}}];meshes=[]
    for i,L in enumerate(parts):
        pr=[]
        for m,n in L:
            at={'POSITION':add(m.v.astype('<f4'),5126,'VEC3',34962,mm=True),'NORMAL':add(unit(m.n).astype('<f4'),5126,'VEC3',34962),'COLOR_0':add((np.concatenate([m.c,np.ones((len(m.c),1))],1)*65535+.5).astype('<u2'),5123,'VEC4',34962,True)}
            if n in TEXTAGS:at['TEXCOORD_0']=add((m.uv*[1,-1]).astype('<f4'),5126,'VEC2',34962)
            pr.append({'attributes':at,'indices':add(m.t.astype('<u2' if len(m.v)<65536 else '<u4').reshape(-1),5123 if len(m.v)<65536 else 5125,'SCALAR',34963),'material':names.index(n)})
        meshes.append({'name':f'{name}_LOD{i}','primitives':pr});nodes[0]['children'].append(len(nodes));nodes.append({'name':f'{name}_LOD{i}','mesh':i})
    while len(buf)%4:buf.append(0)
    g={'asset':{'version':'2.0','generator':'hearthwild tools/visual','copyright':'Original work for this game'},'scene':0,'scenes':[{'nodes':[0]}],'nodes':nodes,'meshes':meshes,'materials':mats,'accessors':acc,'bufferViews':views,'buffers':[{'byteLength':len(buf)}],**({'images':imgs,'textures':texs,'samplers':[{'magFilter':9729,'minFilter':9987,'wrapS':10497,'wrapT':10497}]} if imgs else {})}
    j=json.dumps(g,separators=(',',':')).encode();j+=b' '*(-len(j)%4);os.makedirs(os.path.dirname(path),exist_ok=True);open(path,'wb').write(struct.pack('<III',0x46546C67,2,28+len(j)+len(buf))+struct.pack('<II',len(j),0x4E4F534A)+j+struct.pack('<II',len(buf),0x004E4942)+bytes(buf));return [sum(m.tris for m,_ in L) for L in parts],[len(L) for L in parts]
