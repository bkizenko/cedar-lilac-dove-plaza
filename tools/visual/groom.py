"""Look-development stills with real hair strands (offline only, not a game asset)."""
from animals import *
import bpy
from mathutils import Matrix
DOF=[1.]
def shot(path,eye,look,res,lens,sam):
    import hwkit;s=bpy.context.scene;cam0=bpy.data.cameras.new;hwkit.shot.__globals__['_dof']=(DOF[0],7.0);hwkit.shot(path,eye,look,res,lens,sam)
def curves(name,P,rad,col,rough=.35,mel=None):
    """P (n,k,3) game space, rad (n,k), col (n,3)"""
    n,k,_=P.shape;c=bpy.data.hair_curves.new(name);c.add_curves([k]*n);B=np.stack([P[...,0],-P[...,2],P[...,1]],-1).reshape(-1).astype('f4');c.attributes['position'].data.foreach_set('vector',B)
    a=c.attributes.get('radius') or c.attributes.new('radius','FLOAT','POINT');a.data.foreach_set('value',rad.reshape(-1).astype('f4'));a=c.attributes.new('hc','FLOAT_COLOR','CURVE');a.data.foreach_set('color',np.concatenate([np.clip(col,0,1),np.ones((n,1))],1).astype('f4').reshape(-1))
    m=bpy.data.materials.new(name);m.use_nodes=True;nt=m.node_tree;nt.nodes.clear();o=nt.nodes.new('ShaderNodeOutputMaterial');h=nt.nodes.new('ShaderNodeBsdfHairPrincipled');h.parametrization='COLOR';h.inputs['Roughness'].default_value=rough;h.inputs['Radial Roughness'].default_value=.45;x=nt.nodes.new('ShaderNodeAttribute');x.attribute_name='hc';nt.links.new(x.outputs['Color'],h.inputs['Color']);nt.links.new(h.outputs[0],o.inputs['Surface'])
    c.materials.append(m);ob=bpy.data.objects.new(name,c);bpy.context.scene.collection.objects.link(ob);return ob
def scatter(v,t,n,rng,wt=None):
    a,b,c=(v[t[:,i]] for i in range(3));A=np.linalg.norm(np.cross(b-a,c-a),axis=1);A=A*(1 if wt is None else wt);f=rng.choice(len(t),n,p=A/A.sum());r=np.sqrt(rng.random(n))[:,None];q=rng.random(n)[:,None];return a[f]*(1-r)+b[f]*r*(1-q)+c[f]*r*q
def groom(sp,ctx,v,t,n,M,seed=1):
    rng=np.random.default_rng(seed);k=ctx;U=k['U'];mid=v[t].mean(1);hc=k['H'](k['hl']*.45,0,0);wt=1+4.5*np.exp(-(np.linalg.norm(mid-hc,axis=1)/(k['hl']*.62))**4)+1.2*np.clip((-.2-mid[:,1]/U)*8,0,1);p=scatter(v,t,n,rng,wt);g=grad(k['body'],p,.0025*U);d,hx,on=flow(p,g,k);y=p[:,1]/U;leg=np.clip((-.16-y)*8,0,1);muz=on*np.clip((hx-(.84 if sp!='goat' else .90))*12,0,1);col=k['paint'](p,g)
    keep=rng.random(n)>muz*.97
    for s,E in k['eyes'].items():keep&=np.linalg.norm((p-E)*[1,1.35,1],axis=1)>.0150*U
    p,g,d,hx,on,y,leg,col,muz=(x[keep] for x in(p,g,d,hx,on,y,leg,col,muz));n=len(p);K=7 if sp=='sheep' else 5;u=np.linspace(0,1,K)[None,:,None]
    wool=np.zeros(n)
    if sp=='sheep':wool=np.clip((.004-(k['zone'](p)-.022))*90,0,1)*(1-np.clip((hx+.02)*8,0,1)*on)
    face=np.clip(on*1.2*(hx>.02),0,1);L=(.026 if sp=='cattle' else .034);ln=L*(1-.62*face)*(1-.55*leg);belly=np.clip(-g[:,1]-.2,0,1)*(1-leg)*(1-face);ln=ln*(1+(1.1 if sp=='goat' else .35)*belly)
    if sp=='goat':ln=ln*(1+.9*np.clip((-.02-y)*5,0,1)*(1-leg)*(1-face)+.8*np.clip(g[:,1]-.75,0,1)*3*(1-face)*(np.abs(p[:,2])<.03))
    ln=ln*rng.uniform(.6,1.15,n);lift=(.42 if sp!='cattle' else .24)*(1-.5*face);dr=unit(d+g*(lift+rng.normal(0,.08,n))[:,None]+rng.normal(0,.10,(n,3)));down=np.array([0,-1.,0])
    P=p[:,None]+dr[:,None]*(ln[:,None,None]*u)+down*((ln*.16)[:,None,None]*u**2)-g[:,None]*((ln*lift*.45)[:,None,None]*u**2)
    # clumping: strands lean toward a shared lock tip
    def clump(P,size,amt,mask):
        c=p[rng.choice(n,max(50,int(n*0+len(p)/1)) if False else max(200,int(2.2*A_/size**2)))];i=cKDTree(c).query(p)[1];ng=len(c);cnt=np.bincount(i,minlength=ng)[:,None,None]+1e-6;mean=np.stack([np.stack([np.bincount(i,P[:,q,a],ng) for a in range(3)],1) for q in range(P.shape[1])],1)/cnt;return P+(mean[i]-P)*(amt*mask)[:,None,None]*u**1.3
    a,b,c_=(v[t[:,i]] for i in range(3));A_=np.linalg.norm(np.cross(b-a,c_-a),axis=1).sum()/2
    P=clump(P,.009 if sp!='goat' else .012,.50,1-.85*face);P=clump(P,.03,.22,1-face);P=P+g[:,None]*((.0022*U*np.ones(n))[:,None,None]*u*(1-u)*2)
    if sp=='sheep':
        W=wool[:,None,None];lw=.036*rng.uniform(.75,1.1,n);dw=unit(g+.35*down+rng.normal(0,.12,(n,3)));Q=p[:,None]+dw[:,None]*(lw[:,None,None]*u);Q=clump(Q,.020,.86,np.ones(n));s1=unit(np.cross(dw,[.3,1,.2]));s2=np.cross(dw,s1);j=cKDTree(p[rng.choice(n,int(2.2*A_/.02**2))]).query(p)[1];ph=(j*2.4)[:,None,None]+rng.normal(0,.35,n)[:,None,None];w=u*2*math.pi*2.6+ph;Q=Q+(s1[:,None]*np.cos(w)+s2[:,None]*np.sin(w))*.0036*np.minimum(1,u*2.5);P=P*(1-W)+Q*W
        cw=lin('#d9cfb6')*rng.uniform(.80,1.12,n)[:,None]*(.86+.2*noise(p,9,4))[:,None];cw=mix(cw,lin('#a08a62'),np.clip(-g[:,1]*.5+.1,0,.6)*rng.uniform(.4,1,n));col=mix(col*1.25,cw,wool)
    col=col*rng.uniform(.72,1.35,n)[:,None]*(1.25 if sp=='cattle' else 1)*(1 if sp!='goat' else np.array([.80,.70,.56]));r0=(.00030 if sp=='cattle' else .00026)*U**.5*np.ones(n);r0=r0*(1-.25*face)*(1+.0*wool)
    rad=r0[:,None]*np.linspace(1,.18,K)[None,:]*np.where(wool[:,None]>.5,1.15,1.35);P=P+np.array([0,-k['feet'],0]);R=M[:3,:3];return curves('fur_'+sp,P@R.T+M[:3,3],rad,col,.32 if sp!='sheep' else .5),n
def extras(sp,m,M,rng):
    k=m.ctx;U=k['U'];hd,S,hs=k['head'];Rm=M[:3,:3];f0_=np.array([0,-k['feet'],0]);out=[]
    e=np.isin(m.j[:,0],k['ears'])&(m.w[:,0]>.99);tr=m.t[e[m.t].all(1)]
    for q in k['ears']:
        t_=tr[(m.j[tr[:,0],0]==q)];n=16000;a,b,c=(m.v[t_[:,i]] for i in range(3));A=np.linalg.norm(np.cross(b-a,c-a),axis=1);f=rng.choice(len(t_),n,p=A/A.sum());w1=np.sqrt(rng.random(n))[:,None];w2=rng.random(n)[:,None];W=np.stack([1-w1,w1*(1-w2),w1*w2],1);p=(m.v[t_[f]]*W).sum(1);g=unit((m.n[t_[f]]*W).sum(1));sg=np.sign(p[:,2].mean());dr=unit(np.array([-.25,-.15,sg*1.])-g*0+g*.35+rng.normal(0,.16,(n,3)));ln=rng.uniform(.006,.015,n)*U;u=np.linspace(0,1,4)[None,:,None];out.append((p[:,None]+dr[:,None]*(ln[:,None,None]*u)-g[:,None]*((ln*.2)[:,None,None]*u**2),lin('#a08a68')*rng.uniform(.6,1.25,n)[:,None],.00022))
    if 'beard' in k:
        b0,sx,L=k['beard'];n=5200;b0=b0+f0_;c=rng.integers(0,38,n);cx=rng.normal(0,1,(38,3))*[.026,.012,.016];p=b0+np.stack([rng.uniform(-1.2,1.1,n)*sx,rng.normal(.004,.003,n),rng.normal(0,.0095,n)],1);u=np.linspace(0,1,8)[None,:,None];ln=.115*L*rng.uniform(.45,1.05,n);P=p[:,None]+np.array([-.22,-1.,0])*(ln[:,None,None]*u)+cx[c][:,None]*(u**1.6)*(ln/.115)[:,None,None]+np.array([.018,0,0])*np.sin(u*3.4+c[:,None,None])*u
        axis=P.mean(0,keepdims=True);P=P+(axis-P)*(.55*u**1.8)*np.array([.7,0,1.]);out.append((P,lin('#8d7452')*rng.uniform(.45,1.35,n)[:,None],.00030))
        t0=k['tail']+f0_;n=4200;p=t0+np.stack([-rng.random(n)*.085,rng.random(n)*.062,rng.normal(0,.011,n)],1);dr=unit(np.array([-.85,.10,0])+rng.normal(0,.26,(n,3)));ln=rng.uniform(.03,.075,n);u=np.linspace(0,1,6)[None,:,None];out.append((p[:,None]+dr[:,None]*(ln[:,None,None]*u)+np.array([0,-1,0])*((ln*.5)[:,None,None]*u**2),lin('#6a5038')*rng.uniform(.5,1.4,n)[:,None],.00030))
    for i,(P,c,r0) in enumerate(out):curves(f'x{i}',P@Rm.T+M[:3,3],r0*np.linspace(1,.2,P.shape[1])[None]*np.ones((len(P),1)),c,.34)
def eyes(sp,m,M):
    """wet eyeball with a painted iris (slot pupil for goat and sheep), dark rims, upper lashes"""
    k=m.ctx;U=k['U'];hd,S,hs=k['head'];fx,fy=hd[:3,0],hd[:3,1];rng=np.random.default_rng(8);off=np.array([0,-k['feet'],0])
    for s,E in k['eyes'].items():
        R=.0150*U;sn=unit(np.mean([grad(k['body'],(E+q_*.02*U)[None],.012*U)[0] for q_ in(fx,-fx,fy,-fy)],0));ax=unit(sn+fx*.10);c=E+off-ax*R*.70;b=blob(c,(R,R,R),(1,1,1),64,48);d=unit(b.v-c);side=unit(fx-ax*(fx@ax));upv=np.cross(ax,side);upv*=np.sign(upv@fy);z=d@ax;h=d@side;v=d@upv;ang=np.hypot(h,v);iris=mix(lin('#3a2410'),lin('#94692a') if sp=='goat' else lin('#4a2c17'),np.clip((ang-.16)*3.2,0,1));iris=iris*(.82+.3*fast(np.stack([np.arctan2(v,h)*9,ang*3,0*v],1),1.,3))[:,None]
        col=mix(iris,lin('#120b07'),np.clip((ang-.62)*14,0,1));pup=(np.abs(h)/.40)**4+(np.abs(v)/.135)**4 if sp!='cattle' else (np.abs(h)/.42)**2+(np.abs(v)/.27)**2;col=mix(lin('#050403'),col,np.clip((pup-.85)*4,0,1));col[z<0]=lin('#120b07');b.c=col;b.n=d;skin_mat(place(b,'eyeball',M),.02,1.)
        q=np.linalg.norm((m.v-(E+off))*[1,1.2,1],axis=1);w=np.clip(1.9-q/(.0135*U),0,1);m.c=mix(m.c,lin('#1d130e'),w*.92)
        n=46;a=np.linspace(-.95,.75,n)+rng.normal(0,.03,n);p=c+(side[None]*np.sin(a)[:,None]*.95+upv[None]*np.cos(a)[:,None]*.62)*R+ax*R*.80;dr=unit(ax*.8+upv*.42+side*np.sin(a)[:,None]*.5+rng.normal(0,.08,(n,3)));u=np.linspace(0,1,6)[None,:,None];ln=(.013*U*rng.uniform(.7,1.1,n))[:,None,None];curves('lash',(p[:,None]+dr[:,None]*ln*u+upv*ln*.35*u**2-fy*0)@M[:3,:3].T+M[:3,3],np.linspace(.00028,.00005,6)[None]*np.ones((n,1)),np.tile(lin('#1a120d'),(n,1)),.3)
def meadow(n,rx,rz,cz,rng,h=.10):
    p=np.stack([rng.uniform(-rx,rx,n),np.zeros(n),cz+rng.uniform(-rz,rz,n)],1);q=noise(p*[1,0,1],1.6,3)*.5+.5;H=h*rng.uniform(.45,1.2,n)*(.55+.8*q);a=rng.uniform(0,6.283,n);u=np.linspace(0,1,4)[None,:,None];d=np.stack([np.cos(a),0*a,np.sin(a)],1);P=p[:,None]+np.array([0,1.,0])*(H[:,None,None]*(u-.25*u**2))+d[:,None]*(H[:,None,None]*rng.uniform(.2,.9,n)[:,None,None]*u**2)
    c=mix(lin('#3f5a1c'),lin('#7f9138'),rng.random(n)*.7+.3*q);dry=rng.random(n)<.12;c[dry]=lin('#b59f62');curves('grass',P,np.linspace(.0017,.0003,4)[None]*np.ones((n,1)),c*.9,.75)
def studio():
    s=scene_reset(ground='#5b6a2c',sun=0);bpy.data.lights['sun'].energy=5.2;bpy.data.lights['sun'].angle=.02;bpy.data.lights['sun'].color=(1,.86,.68);o=bpy.data.objects['sun'];o.rotation_euler=(math.radians(58),0,math.radians(24));w=s.world.node_tree
    sk=w.nodes.new('ShaderNodeTexSky');mp=w.nodes.new('ShaderNodeMix');w.nodes['Background'].inputs[1].default_value=.9
    g=w.nodes.new('ShaderNodeValToRGB');tc=w.nodes.new('ShaderNodeTexCoord');sx=w.nodes.new('ShaderNodeSeparateXYZ');w.links.new(tc.outputs['Generated'],sx.inputs[0]);w.links.new(sx.outputs[2],g.inputs[0]);e=g.color_ramp.elements;e[0].position=.0;e[0].color=(*lin('#d9d3bd'),1);e[1].position=.55;e[1].color=(*lin('#6f9cc4'),1);w.links.new(g.outputs[0],w.nodes['Background'].inputs[0]);w.nodes.remove(sk);w.nodes.remove(mp);s.cycles.max_bounces=8;s.cycles.transmission_bounces=6;s.cycles.use_adaptive_sampling=True;s.cycles.adaptive_threshold=.03;return s
def skin_mat(o,rough,spec=.5,sss=0):
    m=bpy.data.materials['pal'].copy();b=m.node_tree.nodes['Principled BSDF'];b.inputs['Roughness'].default_value=rough;b.inputs['Specular IOR Level'].default_value=spec;b.inputs['Subsurface Weight'].default_value=sss;b.inputs['Subsurface Scale'].default_value=.01;o.data.materials.clear();o.data.materials.append(m)
if __name__=='__main__':
    sp,sex,coat,n,res,sam=sys.argv[1],sys.argv[2],sys.argv[3],int(sys.argv[4]),float(sys.argv[5]),int(sys.argv[6]);studio();rng=np.random.default_rng(2)
    l,b,lift=build(sp,sex,False,coat,hires=90000,fleece=.55 if sp=='sheep' else 1);m=l[0];x=m.ctx;M=trs(ry=-.62)
    m.c=m.c*.75;eyes(sp,m,M);o=place(m,'skin',M);skin_mat(o,.55,.4,.04)
    v,t=isosurface(x['body'],*x_b,.0075*x['U']) if (x_b:=(m.v.min(0)+[0,x['feet'],0]-.03,m.v.max(0)+[0,x['feet'],0]+.03)) else None;ob,cnt=groom(sp,x,v,t,n,M);print('strands',cnt,flush=True);extras(sp,m,M,rng)
    W=np.ptp(m.v[:,0]);h=m.v[:,1].max();(meadow(int(170000*max(1,W)),4.5*W+2,5*W+2,-2.8*W,rng,.085) if sys.argv[-1]!='eye' else 0);ep=(M@np.append(x['eyes'][1]-[0,x['feet'],0],1))[:3]
    hj=np.array(next(q for q in b if q['id']=='head')['m']).reshape(4,4).T[:3,3]+[0,lift,0];hp=(M@np.append(hj,1))[:3];sc=bpy.context.scene
    for tag,eye,look,lens,r in(('wide',(.12*W,h*1.25,2.35*W),(.02*W,h*.50,0),62,(1500,1050)),('eye',ep+np.array([.25,.06,.62])*.9,ep+np.array([.0,-.01,0]),105,(1000,800)),('face',hp+np.array([.42,.10,1.02])*W*.80,hp+np.array([.085,.0,.05])*W,78,(1200,1050))):
        if (tag!=sys.argv[7] if len(sys.argv)>7 else tag=='eye'):continue
        DOF[0]=float(np.linalg.norm(np.array(look)-np.array(eye)))*(1.06 if tag!='wide' else 1);shot(f'/tmp/g_{sp}_{tag}.png',eye,look,(int(r[0]*res),int(r[1]*res)),lens,sam);print(tag,flush=True)
