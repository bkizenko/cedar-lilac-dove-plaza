"""One generated people as a small settlement. python3 scene_kit.py <texdir> <out.png> <land> <seed> [trade,trade]"""
import sys,os,time
sys.path[:0]=['/home/claude/mh','.']
import bpy
from kit import *
import kit
from scene_real import *
import folk
TEX,out,land,seed=sys.argv[1:5];g=genome(land,int(seed),sys.argv[5].split(',') if len(sys.argv)>5 else None);L=LANDS[land];r=np.random.default_rng(int(seed)+5);print(land,seed,{k:v for k,v in g.items() if k in('wall','home','roof','great','trade','motif','opening','tiers')},flush=True)
s=scene_reset(bg=('#b6c2ca',1.05),ground=None,sun=5.0);sun=bpy.data.objects['sun'];sun.data.color=(1,.89,.74);sun.data.angle=.012;sun.rotation_euler=(math.radians(50),0,math.radians(38));s.view_settings.exposure=.12;s.view_settings.look='AgX - Medium High Contrast'
W_=L.get('water');cl=g['great']=='cliff'
def G(X,Z):return -np.clip((Z-(21 if land!='delta' else 17)-1.6*np.sin(X*.13+1))*.16,0,2.5)*(1 if W_ else 0)
if land=='delta':
    def G(X,Z):return -np.clip((np.hypot(X/25,(Z-1)/17.5)-1+.10*np.sin(np.arctan2(Z,X)*5+1)+.06*np.sin(np.arctan2(Z,X)*11))*5.5,0,2.5)
n=300;x=np.linspace(-1,1,n);x=130*(.32*x+.68*x**3);X,Z=np.meshgrid(x,x,indexing='ij');A=np.stack([X,0*X,Z],-1);nz=noise(A,.35,3)*.5+noise(A,1.3,5)*.3;A[...,1]=G(X,Z)+.04*nz+(0 if land=='delta' else 1)*np.clip((-Z-45)/60,0,1)**1.4*9*(1+.4*np.sin(X*.05)+.5*noise(A,.045,7))
gd,dt=lin(L['ground']),lin(L['dirt']);m=sheet(A,gd*(1+.16*noise(A,.6,2)+.24*noise(A,.10,8)+.20*noise(A,.03,9))[...,None]*mix(np.ones(3),dt/gd,.45*np.clip(noise(A,.07,11)*1.6,0,1)),(0,1,0));m.uv=A[...,[0,2]].reshape(-1,2);place_real(mark(m,'earth' if L['rain']<.1 else 'grass'),TEX,'g')
sp=[(0,8,12),(-11,8,7),(11,8,7),(0,17,8)];w=np.zeros_like(X)
for a,b,c in sp:w=np.maximum(w,np.clip((1.1-np.hypot(X-a,Z-b)/c+nz*.5)*2.2,0,1))
if W_ and land!='delta':w=np.maximum(w,np.clip(1.4-np.abs(Z-20-1.6*np.sin(X*.13+1))/2.,0,1))
e=sheet(A+[0,.012,0],dt*(1+.2*noise(A,.8,6))[...,None],(0,1,0));e.uv=m.uv;o=place_real(mark(e,'earth'),TEX,'e')[0];mat=o.data.materials[0].copy();o.data.materials[0]=mat;at=o.data.color_attributes.new('A','FLOAT_COLOR','POINT');at.data.foreach_set('color',np.repeat(w.reshape(-1),4).astype('f4'));nt=mat.node_tree;b=nt.nodes['Principled BSDF'];q=nt.nodes.new('ShaderNodeVertexColor');q.layer_name='A';nt.links.new(q.outputs['Color'],b.inputs['Alpha'])
if W_:
    wm=Mesh([(-160,-.55,-160),(-160,-.55,160),(160,-.55,160),(160,-.55,-160)],[(0,1,2),(0,2,3)],lin('#2f4447'));ob=place(wm,'w');ob=ob[0] if isinstance(ob,(list,tuple)) else ob;a=bpy.data.materials.new('w');a.use_nodes=True;b=a.node_tree.nodes['Principled BSDF'];b.inputs['Base Color'].default_value=(*lin('#33494a'),1);b.inputs['Roughness'].default_value=.10;nn=a.node_tree.nodes.new('ShaderNodeTexNoise');nn.inputs['Scale'].default_value=1.4;bp=a.node_tree.nodes.new('ShaderNodeBump');bp.inputs['Strength'].default_value=.12;a.node_tree.links.new(nn.outputs['Fac'],bp.inputs['Height']);a.node_tree.links.new(bp.outputs['Normal'],b.inputs['Normal']);ob.data.materials.clear();ob.data.materials.append(a)
def reedboat(g):
    q=rnd(g,7);rc=lin('#a08c5a');wd=lin('#6d5641');reed=g['wall'] in('reed','grass');L_=4.2;U=np.linspace(-1,1,25);hb=lambda u:.85*(1-abs(u)**2.4)**.8+.03;ke=lambda u:-.12+1.25*abs(u)**3.6;gu=lambda u:.42+1.35*abs(u)**3.2
    M=[]
    for s in(1,-1):
        G_=np.array([[(u*L_,ke(u)+(gu(u)-ke(u))*v**1.5,s*hb(u)*math.sin(v*math.pi/2)**.7) for v in np.linspace(0,1,7)] for u in U]);m=sheet(G_,rc if reed else wd,(0,-.2,s));m.uv=G_[...,[0,1]].reshape(-1,2)[:,::-1]+4;M.append(tg(m,'thatch' if reed else 'wood'));m2=sheet(G_*[.985,1,.93]+V(0,.04,0),(rc if reed else wd)*.6,(0,.4,-s));m2.uv=m.uv.copy();M.append(tg(m2,'thatch' if reed else 'wood'));M.append(tg(tube(G_[:,-1],.10 if reed else .06,(rc if reed else wd)*1.1,7),'thatch' if reed else 'wood'))
    M+=[bar((x,.36,-.72),(x,.36,.72),.22,.06,wd,'plank') for x in(-1.6,0,1.6)]+[tg(tube([(-1.2,.45,.2),(2.6,1.0,.55)],.035,wd,6),'wood'),basket((.8,.05,0),.32,.40,q,0),basket((-.7,.05,.1),.28,.35,q,0)]
    return M
def pb(m,x,z,ry=0):place_real(m,TEX,'b',trs((x,float(G(x,z)),z),ry))
gz={'cliff':-9,'court':-9,'platform':-10}.get(g['great'],-8.5);pb(great(g),-1.5,gz,.0 if cl else .16)
sp={'cliff':(15,8.5),'court':(17.5,8.),'platform':(17,8)}.get(g['great'],(12.5,3.))
P=[(-sp[0],sp[1]-3,.5),(sp[0],sp[1]-3.5,-.5),(-10.5,sp[1]+5.8,.95),(11.2,sp[1]+5.2,-.8)]
if not cl:P.append((-sp[0]-4,sp[1]-13,.3))
for k,(x_,z_,a) in enumerate(P):pb(home(g,k),x_+r.normal(0,.3),z_,a+r.normal(0,.08))
pb(store(g),sp[0]+6.5,sp[1]+1.5,-.5)
FK=[folk.man(mantle=0,seed=7),folk.woman(),folk.man(),folk.woman(cloth='suede',seed=9,tunic='#8f7a5c')]
for i,(x_,z_,a) in enumerate(((-2.5,9.5,.4),(2.6,11.5,-1.6),(-5.2,13.2,1.2),(5.6,8.4,2.6),(.6,15.4,3.0))):place_real(FK[i%4].posed(folk.WALK((-1)**i) if i%3 else folk.STAND),'/home/claude/mh/tex','p',trs((x_,float(G(x_,z_))+.02,z_),a))
if L['tree']:
    T=[[],[]]
    for _ in range((0,46,150,420)[L['tree']]):
        x_,z_=r.uniform(-80,80),r.uniform(-85,-20)
        if abs(x_)<20 and z_>-26:continue
        y=float(np.clip((-z_-45)/60,0,1)**1.4*9*(1+.4*np.sin(x_*.05)+.5*float(noise(np.array([[x_,0.,z_]]),.045,7)[0])));T[int(r.random()<(.75 if L['cold']>.35 else .0))].append(trs((x_,y-.1,z_),ry=r.uniform(0,6),k=r.uniform(.8,1.5)*(1.5 if land=='rainforest' else 1)))
    if T[0]:many(broad(14,5.6),T[0])
    if T[1]:many(spruce(3,9.),T[1])
Ms=[trs((x_,float(G(x_,z_))-.02,z_),ry=r.uniform(0,6),k=r.uniform(.5,1.2)) for x_,z_ in zip(r.uniform(-32,32,1400),r.uniform(-22,20,1400)) if math.hypot(x_,z_-8)>12*r.uniform(.85,1.1) and not(cl and z_<-6) and r.random()<.25+L['rain']];many([tuft(41)],Ms)
many([tg(rock((0,.1,0),.6,r,g['stone']*.62,9,.7),'crag')],[trs((x_,float(G(x_,z_))-.1,z_),ry=r.uniform(0,6),k=r.uniform(.3,1.5)) for x_,z_ in zip(r.uniform(-45,45,70),r.uniform(-40,22 if W_ else 26,70)) if math.hypot(x_,z_-6)>(17 if z_<16 else 9) and land!='delta' and (W_ or z_<14 or abs(x_)>9) and not(abs(x_)<24 and z_<4)])
if W_:
    bh=J([m for m in reedboat(g)]);place_real(bh,TEX,'bo',trs((-6.5,-.52,26.),.45));place_real(bh,TEX,'bo2',trs((5.5,-.52,23.2),-.5,k=.85))
if land=='delta':
    for k in range(3):
        a=r.uniform(0,TAU,420);u=r.normal(1.05,.05,420);X_,Z_=25*u*np.cos(a),1+17.5*u*np.sin(a);many([tuft(60+k,'#5c6138','#a3925c',26,1.0)],[trs((x_,-.45,z_),ry=r.uniform(0,6),k=r.uniform(1.0,2.1)) for x_,z_ in zip(X_,Z_) if not(-9<x_<9 and z_>8) and not (z_>12 and r.random()<.55)])
        X_,Z_=r.uniform(-90,90,500),r.uniform(-110,-34,500);kk=np.sin(X_*.11+k)+np.sin(Z_*.17+2*k+X_*.05)>.5;many([tuft(70+k,'#5c6138','#a3925c',26,1.0)],[trs((x_,-.45,z_),ry=r.uniform(0,6),k=r.uniform(1.2,2.4)) for x_,z_ in zip(X_[kk],Z_[kk])])
shot(out,(-13,12,53) if W_ else (10,11.5,42),(0,4.4 if not cl else 6.6,-1),(1000,640),34,40)
