"""Two rulers in state dress before their own cloth, for the relations screen. python3 rulers.py a|b out.png [w h samples]"""
import sys,os;sys.path.insert(0,'/home/claude/hwvis/tools/visual/people')
from garb import *
from early import grip,act,A
hwkit.TAGS+=['gold','gem'];hwkit.SCALE['cloth']=(.062,.062)
from PIL import Image,ImageDraw
GOLD=lin('#d9a441');W4=np.zeros
def dia(p,n,up,a,b,col=GOLD,d=.006):
    n=unit(np.array(n,float));up=unit(np.array(up)-n*(n@np.array(up)));r=np.cross(up,n);V=[p+up*b,p+r*a,p-up*b,p-r*a,p+n*d,p-n*.004];t=[(0,4,1),(1,4,2),(2,4,3),(3,4,0),(1,5,0),(2,5,1),(3,5,2),(0,5,3)];m=Mesh(np.array(V),t,col)
    if (m.n[4]@n)<0:m=Mesh(np.array(V),np.array(t)[:,::-1],col)
    return tg(m,'gold')
class Ruler(Garb):
    def build(s):
        super().build();o=s.o;s.face()
        for k in('collar','torc','crown','hemgold','brooch','gbelt'):
            if o.get(k):getattr(s,'r_'+k)(o[k])
    def posed(s,R=None):return Person.posed(s,R)
    def face(s):
        E=s.E;fh=s.fh;ex=abs(E[0]);dk=lin(s.o.get('brow','#1d130d'))
        for m,w in s.parts:
            hd=m.v[:,1]>E[1]-fh*1.2
            if hasattr(m,'src') and hd.any() and np.allclose(m.c.mean(0)/s.skin,1,atol=.45):
                x=np.abs(m.v[:,0]);yy=(m.v[:,1]-E[1])/fh;fr=m.v[:,2]-E[2];g=lambda a,b:np.exp(-(a/b)**2)
                br=g(yy-(.170-.06*np.clip((x-ex)/.02,-1,1)**2),.034)*(x>.010)*(x<ex+.024)*(fr>-.01);la=g(yy-(.045-.05*np.clip((x-ex)/.017,-1,1)**2),.018)*(x>ex-.018)*(x<ex+.020)*(fr>-.02);lo=g(yy+(.050-.03*np.clip((x-ex)/.017,-1,1)**2),.016)*(x>ex-.016)*(x<ex+.018)*(fr>-.02)
                m.c[:]=mix(m.c,dk,np.clip(br*.80+la*.85+lo*.35,0,.92));m.c[:]=m.c*(1+.10*noise(m.v*55,1.,9)+.07*noise(m.v*160,1.,10))[:,None];break
        for m,w in s.parts:
            if len(m.v)<200 and abs(m.v[:,1].mean()-E[1])<.01 and np.ptp(m.v[:,0])<.04:
                q=m.v-m.v.mean(0);rr=np.linalg.norm(q,axis=1).max();d=np.hypot(q[:,0],q[:,1])/rr;m.c[:]=np.where((d<.52)[:,None],lin(s.o.get('iris','#3a2110')),lin('#a89c90'));m.c[:]=np.where((d<.24)[:,None],lin('#020101'),m.c)
    def grid(s):
        for m,w in s.parts:
            if len(m.v)==26*96*2:return m.v[:26*96].reshape(26,96,3),m.n[:26*96].reshape(26,96,3),np.asarray(w)[:26*96].reshape(26,96,-1)
    def r_hemgold(s,k):
        M=[];Ws=[]
        g=s.grid()
        if g:
            V,N,Wt=g;cols=[(i,j) for j in(3,92) for i in range(3,26)]+[(24,j) for j in range(4,93,3)]
            for i,j in cols:
                n=unit(V[i,j]-[0,V[i,j][1],s.cz]);u=(0,1,0);d=dia(V[i,j]+n*.004,n,u,.013,.018,GOLD if (i+j)%2 else lin(k));M.append(d);Ws.append(np.repeat(Wt[i,j][None],len(d.v),0))
        for r,(a,b) in((18,(.014,.020)),(16,(.007,.009))):
            q=s.skirt[r]
            for j in range(0,72,3 if r==18 else 2):
                n=unit(q[j]-[0,q[j][1],s.cz]);d=dia(q[j]+n*.004,n,(0,1,0),a,b,GOLD);M.append(d);Ws.append(legw(d.v,np.full(len(d.v),r/19)))
        s.add(join_k(M),w=np.vstack(Ws))
    def r_collar(s,cols):
        P=np.vstack([m.v for m,w in s.parts if len(m.v)>200]);P=P[P[:,1]<s.J['neck'][1]+.06];c=s.J['neck']+[0,0,.004];n=96;th=np.linspace(0,2*math.pi,n);K=s.H/1.74;rad=np.linspace(.070,.182,8)*K;t2=cKDTree(P[:,[0,2]]);V=[]
        for r in rad:
            row=[]
            for a in th:
                x=c[0]+r*1.12*math.sin(a);z=c[2]+r*(.92 if math.cos(a)<0 else .80)*math.cos(a);ix=t2.query_ball_point([x,z],.022);y=max((P[i][1] for i in ix),default=np.nan);row.append([x,y,z])
            row=np.array(row);y=row[:,1];ok=~np.isnan(y);row[:,1]=np.interp(np.arange(n),np.arange(n)[ok],y[ok]);V.append(row)
        V=np.array(V);from scipy.ndimage import gaussian_filter
        V[:,:,1]=gaussian_filter(V[:,:,1],(1.1,3),mode=('nearest','wrap'));V[:,:,1]+=.010;V[0,:,1]=np.minimum(V[0,:,1],c[1]+.022)
        for i in range(1,8):V[i,:,1]=np.minimum(V[i,:,1],V[i-1,:,1]-(.004 if i<4 else .009))
        M=[]
        for i in range(8):
            cc=lin(cols[i%len(cols)]);q=V[i];l=np.r_[0,np.cumsum(np.linalg.norm(np.diff(q,axis=0),axis=1))];m_=int(l[-1]/.0125)
            for u in np.linspace(0,l[-1],m_,endpoint=False):
                p=np.array([np.interp(u,l,q[:,k]) for k in range(3)]);out=unit((p-c)*[1,0,1]);b=blob(p,(.0062,.0075,.0068),cc,7,5);tg(b,'gold' if i%3==0 or i==7 else 'gem');M.append(b)
        out=unit((V-c)*[1,0,1]);s.add(tg(sheet(V-[0,.004,0],lin('#5a3a20'),np.broadcast_to((0,1,.4),V.shape)),'cloth'),w=s.near(V.reshape(-1,3),('chest','neck')));x=join_k(M);s.add(x,w=s.near(x.v,('chest','neck')))
        for j in range(0,96,4):
            if math.cos(th[j])>-.2:
                p=V[-1,j];n=out[-1,j];d=join_k([blob(p+n*.006-[0,.016,0],(.006,.013,.005),GOLD,7,5)]);tg(d,'gold');s.add(d,w=s.near(d.v,('chest',)))
    def r_torc(s,k):
        c=s.J['neck']+[0,.004,.012];th=np.linspace(.35,2*math.pi-.35,60);P=np.stack([c[0]+.100*np.sin(th),c[1]-.030*np.cos(th)-.012,c[2]+.090*np.cos(th)],1);M=[]
        for h in(0,math.pi):a=np.linspace(0,60,60)+h;M.append(tube(P+np.stack([0*a,np.sin(a)*.005,np.cos(a)*.005],1),.0085,GOLD,8,True))
        for e in(P[0],P[-1]):M.append(blob(e,(.019,.019,.019),GOLD,14,10))
        s.add(tg(join(M),'gold'),'chest')
    def r_crown(s,k):
        y0=s.E[1]+s.fh*k.get('at',.50);h=k.get('h',.034);t,R,ce=s.headrings([y0,y0+.02,y0+h],.006,96);n=len(t);r=R.max(0);ring=lambda e,y:np.stack([ce[0]+(r+e)*np.sin(t),0*t+y+.010*np.cos(t),ce[1]+(r+e)*np.cos(t)],1);L=[ring(-.004,y0),ring(.004,y0+.001),ring(.005,y0+.006),ring(.001,y0+.009),ring(.001,y0+h-.009),ring(.005,y0+h-.006),ring(.004,y0+h),ring(-.004,y0+h)];V=np.array(L);V=np.concatenate([V,V[:,:1]],1);N=V-np.array([0,y0,ce[1]]);M=[tg(sheet(V,GOLD,N),'gold')]
        m=k.get('n',12)
        for i in range(m):
            a=2*math.pi*i/m;j=int(round(i*n/m))%n;b=ring(.001,y0+h-.004)[j];nr=np.array([math.sin(a),0,math.cos(a)]);sd=np.array([nr[2],0,-nr[0]]);H=k.get('p',.055)*(1.7 if i==0 else 1.25 if i in(1,m-1) else 1)
            if k.get('kind')=='ray':q=[b,b+[0,H*.5,0]+nr*.006,b+[0,H,0]+nr*.016];M.append(tg(tube(q,[.0085,.0055,.0012],GOLD,7,True,.6),'gold'));M.append(tg(blob(b+[0,H,0]+nr*.016,(.0052,)*3,GOLD,8,6),'gold'))
            else:
                M.append(tg(tube([b,b+[0,H*.55,0]+nr*.003,b+[0,H,0]],[.018,.013,.002],GOLD,4,True,.28),'gold'))
            M.append(tg(blob(ring(.005,y0+h*.5)[j],(.0068,.0082,.0068),lin(k['gem']),10,8),'gem'))
        M.append(tg(blob(ring(.007,y0+h*.5)[0],(.012,.015,.009),lin(k['gem']),14,10),'gem'));s.add(join_k(M),'head')
    def r_brooch(s,k):
        P=np.vstack([m.v for m,w in s.parts if len(m.v)>200])
        for x in k:
            y=s.J['neck'][1]-.115;q=P[(np.abs(P[:,0]-x)<.03)&(np.abs(P[:,1]-y)<.03)];z=q[:,2].max()+.006;a=np.linspace(0,2*math.pi,26);M=[tg(tube(np.stack([x+.030*np.sin(a),y+.030*np.cos(a),0*a+z],1),.0055,GOLD,8,False),'gold'),tg(blob((x,y,z),(.020,.020,.009),lin('#9c2f22'),16,8),'gem')]
            for i in range(8):b=i*math.pi/4;M.append(tg(blob((x+.030*math.sin(b),y+.030*math.cos(b),z+.004),(.0065,)*3,GOLD,8,6),'gold'))
            s.add(join_k(M),'chest')
    def r_gbelt(s,k):
        M=[]
        for j in range(0,72,4):
            th=2*math.pi*j/72;n=np.array([math.sin(th),0,math.cos(th)]);p=np.array([(s.rr[j]+k)*n[0],s.by,s.cz+(s.rr[j]+k)*n[2]]);M.append(dia(p,n,(0,1,0),.020,.026,GOLD,.010));M.append(tg(blob(p+n*.010,(.007,)*3,lin('#2f7f86'),8,6),'gem'))
        s.add(join_k(M),'hips')
def join_k(M):
    m=join(M);m.k=np.concatenate([x.k if len(x.k)==len(x.v) else np.zeros(len(x.v),int) for x in M]);return m
def cloth_img(kind):
    W,H=520,840;c={'a':('#7a1f1b','#e2b45c','#f0dfb4'),'b':('#24405c','#c9d4d6','#d9a441')}[kind];im=Image.new('RGB',(W,H),c[0]);d=ImageDraw.Draw(im);cx,cy=W/2,H*.40
    def bands(y,s):
        d.rectangle((0,y,W,y+6),fill=c[1]);d.rectangle((0,y+58,W,y+64),fill=c[1])
        for i in range(-1,14):
            x=i*40+s
            if kind=='a':d.polygon([(x,y+54),(x+20,y+12),(x+40,y+54)],outline=c[1],fill=c[1] if i%2 else c[2]);
            else:d.line([(x,y+14),(x+20,y+50),(x+40,y+14)],fill=c[2],width=8);d.ellipse((x+14,y+16,x+26,y+28),fill=c[1])
    for y in(26,H*.70,H*.90):bands(int(y),0)
    if kind=='a': # hearth and rays
        for i in range(16):
            a=2*math.pi*i/16;b=.11;r0,r1=112,(196 if i%2 else 170);d.polygon([(cx+r0*math.cos(a-b),cy+r0*math.sin(a-b)),(cx+r1*math.cos(a),cy+r1*math.sin(a)),(cx+r0*math.cos(a+b),cy+r0*math.sin(a+b))],fill=c[1])
        d.ellipse((cx-98,cy-98,cx+98,cy+98),fill=c[1]);d.ellipse((cx-82,cy-82,cx+82,cy+82),fill=c[0])
        fl=[(0,-70),(16,-38),(12,-18),(30,-34),(44,4),(34,40),(0,58),(-34,40),(-44,4),(-24,-22),(-14,-10),(-14,-40)];d.polygon([(cx+x,cy+y) for x,y in fl],fill=c[2]);d.polygon([(cx+x*.42,cy+18+y*.42) for x,y in fl],fill=c[0])
    else: # two crossed squares, ring and tower
        for q in(0,math.pi/4):
            p=[(cx+170*math.cos(q+i*math.pi/2+math.pi/4),cy+170*math.sin(q+i*math.pi/2+math.pi/4)) for i in range(4)];d.line(p+p[:2],fill=c[1],width=16,joint='curve')
        d.ellipse((cx-78,cy-78,cx+78,cy+78),fill=c[2]);d.polygon([(cx-40,cy+52),(cx-28,cy-14),(cx-44,cy-14),(cx,cy-60),(cx+44,cy-14),(cx+28,cy-14),(cx+40,cy+52)],fill=c[0]);d.rectangle((cx-10,cy+18,cx+10,cy+52),fill=c[2])
    return np.asarray(im)[:,:,:3]/255.
def curtain(kind,z=-.62,w=1.75,h=2.75):
    im=cloth_img(kind);H,W=im.shape[:2];ny,nx=560,420;u=np.linspace(0,1,nx);v=np.linspace(0,1,ny);U,V=np.meshgrid(u,v);c=im[(V*(H-1)).astype(int),(U*(W-1)).astype(int)];c=np.where(c<=.04045,c/12.92,((c+.055)/1.055)**2.4);f=.030*np.sin(U*31+.5*np.sin(V*4))+.018*np.sin(U*57+1.3+V*1.5)+.010*noise(np.stack([U*9,V*3,0*U],-1),1.,5);P=np.stack([(U-.5)*w,h-V*h,z+f*(.45+.7*V)],-1);c=c*.62*(1+.10*noise(np.stack([U*16,V*24,0*U],-1),1.,7))[...,None];return tg(sheet(P,c*.95,(0,0,1)),'cloth')
def staff(L,Q,p):
    Q=Q+grip(p,KING,'R')[1]@np.array([.030,.01,.012])
    a=np.array([Q[0],0,Q[2]]);b=np.array([Q[0],2.02,Q[2]-.02]);m=[tg(tube([a,(a+b)/2,b],[.014,.015,.013],lin('#4a2f1c'),12),'wood')]
    for y in(1.60,1.66,1.98):m.append(tg(tube([(a[0],y-.012,b[2]),(a[0],y+.012,b[2])],.020,GOLD,14),'gold'))
    t=np.linspace(0,2*math.pi,40);m.append(tg(tube(np.stack([b[0]+.062*np.sin(t),b[1]+.075+.062*np.cos(t),0*t+b[2]],1),.0095,GOLD,10,False),'gold'))
    for i in range(4):q=i*math.pi/2+math.pi/4;m.append(tg(tube([b+[0,.075,0],b+[.060*math.sin(q),.075+.060*math.cos(q),0]],.005,GOLD,7),'gold'))
    m.append(tg(blob(b+[0,.075,0],(.022,.022,.016),lin('#2b6f8f'),16,10),'gem'));return join_k(m)
def A_():return Ruler(sex='f',seed=61,mantle=0,round=1,cloth='cloth',eth={'caucasian':.35,'asian':.35,'african':.3},skin='#a87450',hair='#1c120d',tunic='#d8c79c',legs='#6b5a45',hem=.045,sleeve=.93,flare=2.0,clavi=None,cuff='#8f2a20',yoke=None,stripes=[('#8f2a20',.72,.80),('#1f5f66',.86,.90)],sandals='#6a4a2e',beads=0,pleats=1,sash=dict(c='#8f2a20',edge='#d9a441',h=.10),cloak=dict(c='#8f2a20',edge='#d9a441'),cloak_hem=.10,collar=['#d9a441','#1f7a80','#1f7a80','#d9a441','#a8321f','#a8321f'],crown=dict(kind='ray',gem='#1f7a80',n=14,p=.060,at=.47),hemgold='#1f7a80',bangles='#d9a441',gbelt=.040,locks=230,style='long')
def B_():return Ruler(sex='m',muscle='max',weight='average',seed=62,round=1,cloth='cloth',eth={'caucasian':1.},age='old' if 0 else 'young',skin='#a87250',iris='#31424e',brow='#2a1c13',hair='#4a2f1e',grey=.25,tunic='#2f4f6f',legs='#4a4236',shoe='#4a3020',hem=.24,sleeve=.93,flare=1.2,mantle=1,fur='#5a4232',beads=0,cuff='#d9a441',stripes=[('#d9a441',.80,.83),('#c9d4d6',.86,.92)],sash=dict(c='#7a2f22',edge='#d9a441',h=.095),gbelt=.036,beard=1.25,crown=dict(gem='#9c2f22',n=8,p=.045,h=.040,at=.50),torc=1,hemgold='#c9d4d6',locks=220,style='long')
HIP={**STAND,'thighL':A(-9,0,3),'shinL':A(9),'upperarmL':A(16,0,33),'forearmL':rot(Z,-88)@rot(X,-22),'upperarmR':A(-18,0,-10),'forearmR':A(-74,0,0)@rot(Z,18),'head':rot(Y,-4)@rot(X,-3),'chest':rot(Y,-6)@rot(X,-3),'hips':rot(Z,1.5)}
KING={**STAND,'upperarmR':A(-20,0,-20),'forearmR':A(-88),'upperarmL':A(12,0,30),'forearmL':rot(Z,-86)@rot(X,-26),'chest':rot(X,-4)@rot(Y,5),'head':rot(X,-2)@rot(Y,4)}
if __name__=="__main__":
    which,out=sys.argv[1:3];w,h,n=[int(x) for x in(sys.argv[3:6] or(465,810,24))];import bpy;s=scene_reset(bg=('#8fa0b4',.16),ground=None,sun=0)
    def area(p,to,e,size,col):
        from mathutils import Vector
        l=bpy.data.lights.new('a','AREA');l.energy=e;l.size=size;l.color=col;o=bpy.data.objects.new('a',l);P=Vector((p[0],-p[2],p[1]));o.location=P;o.rotation_euler=(Vector((to[0],-to[2],to[1]))-P).to_track_quat('-Z','Y').to_euler();s.collection.objects.link(o)
    sg=1 if which=='a' else -1
    area((sg*1.9,2.7,2.4),(0,1.25,0),150,.8,(1,.88,.72));area((-sg*1.8,1.6,2.2),(0,1.1,0),26,1.6,(.66,.80,1));area((-sg*1.2,2.6,-.35),(0,1.45,0),70,.35,(1,.93,.82))
    
    if which=='b':
        for i in range(1,6):
            for j in range(1,4):REST[f'finger{i}-{j}.R']=rot((0,0,1),(52 if i>1 else 16))
    p=A_() if which=='a' else B_();m=act(p,HIP) if which=='a' else act(p,KING,staff)
    place_real(m,TX,'p',trs((0,0,0),sg*.62),.55);place_real(curtain(which),TX,'c');g=box((-3,-.02,-1),(3,0,3),lin('#2a2420'));place_real(tg(g,'wood'),TX,'g')
    for k,(met,ro) in dict(gold=(1,.28),gem=(0,.12),plain=(0,.52)).items():
        q=bpy.data.materials.get('R_'+k)
        if q:
            b=q.node_tree.nodes['Principled BSDF'];b.inputs['Metallic'].default_value=met;b.inputs['Roughness'].default_value=ro;b.inputs['Specular IOR Level'].default_value=.5
            if k=='plain':b.inputs['Subsurface Weight'].default_value=.06;b.inputs['Subsurface Radius'].default_value=(.02,.008,.004);b.inputs['Subsurface Scale'].default_value=.6
    s.cycles.max_bounces=5;s.view_settings.exposure=.35
    if os.environ.get('FACE'):shot(out,(sg*.75,1.62,1.5),(sg*.04,1.55,0),(w,h),85,n)
    else:shot(out,(0,1.30,4.6),(0,1.08,0),(w,h),74,n)
