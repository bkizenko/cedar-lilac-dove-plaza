"""The table between two rulers with the goods really on it, and three hanging tokens. python3 dealtable.py table|tokens out.png w h n"""
from rulers import *
import bpy
from mathutils import Vector
G_=np.random.default_rng(4);W_=lin('#5b3a20');RO=lin('#a5834f')
def mk(m,t):return tg(m,t)
def runner(x0,x1,kind):
    im=cloth_img(kind);H,W=im.shape[:2];nx,nz=420,330;u=np.linspace(0,1,nx);v=np.linspace(0,1,nz);U,V=np.meshgrid(u,v);X=x0+(x1-x0)*U;Z=-.40+.92*V;over=np.clip((Z-.425)/.095,0,1);y=.012+.004*np.sin(X*19+Z*4)+.003*np.sin(Z*23+X*7);Y=np.where(Z>.425,.012-(Z-.425)*1.9,y);Zz=np.where(Z>.425,.425+.02*np.sin(over*1.57)+.012*np.sin(X*30)*over,Z)
    c=np.zeros(U.shape+(3,));A,B,C={'a':('#7a1f1b','#e2b45c','#f0dfb4'),'b':('#24405c','#c9d4d6','#d9a441')}[kind];c[:]=lin(A);E=np.minimum(np.minimum(U,1-U)*abs(x1-x0),np.minimum(V,1-V)*.92)
    al=np.where(np.minimum(U,1-U)*abs(x1-x0)<np.minimum(V,1-V)*.92,Z,X)/.05;tr=np.abs((al%1)-.5)*2;q=(E-.018)/.045;band=(q>0)&(q<1)
    if kind=='a':on=band&(q<1-tr*.95);c[on]=lin(B)
    else:on=band&(np.abs(q-(.2+.6*tr))<.17);c[on]=lin(C)
    for e in(.012,.068):c[np.abs(E-e)<.003]=lin(B)
    c*=(1+.10*noise(np.stack([X*30,0*X,Z*30],-1),1.,3))[...,None];return mk(sheet(np.stack([X,Y,Zz],-1),c,(0,1,.3)),'cloth')
def sack(p,r,h,open_=False,col='#b59a6a',seed=1):
    n=40;a=np.linspace(0,2*math.pi,n);ys=np.linspace(0,1,26);V=[];g=np.random.default_rng(seed);ph=g.uniform(0,6,3)
    for t in ys:
        w=(math.sin(math.pi*min(1,t*1.02+.10)**.72))**.45 if not open_ else (1-.10*(t-.4)**2)*(.90+.10*math.sin(t*3));w=max(w,.05)
        if not open_ and t>.80:w=max(.20,w*(1-(t-.80)*3.2)) if t<.92 else .20+ (t-.92)*3.2
        k=1+.05*np.sin(a*3+ph[0]+t*2)+.035*np.sin(a*7+ph[1]+t*5)+(.10*np.sin(a*11+ph[2])*max(0,t-.62));V.append(np.stack([p[0]+r*w*k*np.sin(a),0*a+p[1]+h*t,p[2]+r*w*k*np.cos(a)*.86],1))
    V=np.array(V);out=V-np.array([p[0],p[1]+h*.4,p[2]]);M=[mk(sheet(V,lin(col),out),'cloth')]
    if open_:
        q=V[-1];M.append(mk(tube(np.vstack([q,q[:1]]),r*.075,lin(col)*1.1,8,False),'cloth'));m=6500;R=r*.92*np.sqrt(g.random(m));A=g.uniform(0,2*math.pi,m);yy=p[1]+h-.012+.075*(1-(R/r)**2)*r/.12;P=np.stack([p[0]+R*np.sin(A),yy,p[2]+R*np.cos(A)*.86],1);T=[];Vv=[];Cc=[]
        gr=lin('#d8a445')
        for i in range(m):
            d=unit(g.normal(size=3)*[1,.35,1]);s=unit(np.cross(d,[0,1,.1]));u_=np.cross(s,d);b=len(Vv);l=.0072;w=.0030;Vv+=[P[i]+d*l,P[i]-d*l,P[i]+s*w,P[i]-s*w,P[i]+u_*w,P[i]-u_*w];T+=[(b,b+2,b+4),(b,b+4,b+3),(b,b+3,b+5),(b,b+5,b+2),(b+1,b+4,b+2),(b+1,b+3,b+4),(b+1,b+5,b+3),(b+1,b+2,b+5)];Cc+=[gr*g.uniform(.6,1.35)]*6
        M.append(mk(Mesh(np.array(Vv),np.array(T),np.array(Cc)),'plain'))
    else:
        yk=p[1]+h*.905;M.append(mk(tube([(p[0]+r*.215*math.sin(x),yk+.003*math.sin(3*x),p[2]+r*.19*math.cos(x)) for x in np.linspace(0,2*math.pi,24)],.0062,RO,7,False),'hide'));M.append(mk(tube([(p[0]+.03,yk,p[2]+r*.18),(p[0]+.05,yk-.05,p[2]+r*.5),(p[0]+.04,yk-.10,p[2]+r*.82)],.0045,RO,6),'hide'))
    return join_k(M)
def axe(p,ang,roll=0,seed=0):
    g=np.random.default_rng(seed);L=.46;m=[mk(tube([(-L/2,0,0),(-.05,.004,.012),(L/2,0,0)],[.011,.0125,.0145],lin('#7d5430')*g.uniform(.8,1.2),9),'wood')]
    pr=np.array([(-.030,-.018),(-.034,-.05),(-.060,-.115),(-.045,-.128),(0,-.134),(.045,-.128),(.060,-.115),(.034,-.05),(.030,-.018),(.026,.03),(-.026,.03)]);th=lambda z:.0135*np.clip((z+.137)/.09,.03,1)
    n=len(pr);x0=L/2-.055;top=np.stack([x0+pr[:,0],th(pr[:,1]),pr[:,1]],1);bot=top*[1,-1,1];c1=np.array([[x0,.0135,-.05]]);c2=c1*[1,-1,1];V=np.vstack([top,bot,c1,c2]);t=[]
    for i in range(n):j=(i+1)%n;t+=[(i,j,2*n),(j+n,i+n,2*n+1),(i,i+n,j),(j,i+n,j+n)]
    b=Mesh(V,np.array(t),lin('#c98b45'))
    if (b.n[2*n]@np.array([0,1,0]))<0:b=Mesh(V,np.array(t)[:,::-1],lin('#c98b45'))
    m.append(mk(b,'gold'))
    for k in range(5):m.append(mk(tube([(x0-.03+k*.014,.016*math.cos(a),.0165*math.sin(a)) for a in np.linspace(0,2*math.pi,14)],.0042,RO*.8,6,False),'hide'))
    return join_k(m).xf(trs(p,ang,roll))
def salt(p,s,seed):
    g=np.random.default_rng(seed);n=46;a=np.linspace(0,2*math.pi,n);V=[]
    for t in np.linspace(0,1,22):
        w=s*(1-t*.80)*(1 if t<.94 else .7);k=1+.05*np.sin(a*4+t*4+seed)+.03*np.sin(a*11+t*17)+g.normal(0,.013,n);k[-1]=k[0];V.append(np.stack([p[0]+w*k*np.sin(a),0*a+p[1]+s*2.0*t+.002*g.normal(size=n),p[2]+w*k*np.cos(a)],1))
    V.append(np.repeat([[p[0],p[1]+s*2.02,p[2]]],n,0));V=np.array(V);m=sheet(V,lin('#e9e4da'),V-np.array([p[0],p[1]+s*.5,p[2]]));m.c=m.c*(1+.10*noise(m.v*60,1.,seed))[:,None];return mk(m,'salt')
def lumps(p,R,n,seed):
    g=np.random.default_rng(seed);M=[]
    for i in range(n):
        a=g.uniform(0,6.28);r=R*math.sqrt(g.random());z=g.uniform(.010,.024);q=np.array([p[0]+r*math.sin(a),p[1]+.05*(1-(r/R)**2)+z*.3,p[2]+r*math.cos(a)]);b=box(-np.array([z,z*.8,z*.9]),np.array([z,z*.8,z*.9]),lin('#efeae0')*g.uniform(.85,1.05));M.append(mk(b.xf(trs(q,g.uniform(0,3),g.uniform(-.6,.6),g.uniform(-.6,.6))),'salt'))
    return join_k(M)
def basket(p,r,h):
    M=[];n=44
    for i in range(13):
        t=i/12;R=r*(.72+.28*t**.7);a=np.linspace(0,2*math.pi,n*3);M.append(tube(np.stack([p[0]+(R+.0045*np.sin(a*n/2+math.pi*(i%2)))*np.sin(a),0*a+p[1]+.008+h*t,p[2]+(R+.0045*np.sin(a*n/2+math.pi*(i%2)))*np.cos(a)],1),.0088,lin('#a87d45')*(.85+.3*(i%3==0)),6,False))
    for i in range(n):a=2*math.pi*i/n;M.append(tube([(p[0]+r*(.72+.28*t**.7)*math.sin(a),p[1]+h*t,p[2]+r*(.72+.28*t**.7)*math.cos(a)) for t in np.linspace(0,1,7)],.0045,lin('#7c5a30'),5))
    a=np.linspace(0,2*math.pi,80);M.append(tube(np.stack([p[0]+r*np.sin(a),0*a+p[1]+h+.012,p[2]+r*np.cos(a)],1),.0125,lin('#8a6334'),8,False));return mk(join(M),'hide')
def table():
    M=[]
    for i in range(6):z=-.40+i*.165;c=W_*G_.uniform(.75,1.15);b=box((-1.08,-.055,z),(1.08,0,z+.158),c);M.append(mk(b,'wood'))
    M.append(mk(box((-1.09,-.15,.545),(1.09,-.012,.585),W_*1.05),'wood'))
    for i in range(28):x=-1.0+i*.074;M.append(dia(np.array([x,-.082,.586]),(0,0,1),(0,1,0),.022,.034,GOLD,.008))
    return join_k(M)
def area(s,p,to,e,size,col):
    l=bpy.data.lights.new('a','AREA');l.energy=e;l.size=size;l.color=col;o=bpy.data.objects.new('a',l);P=Vector((p[0],-p[2],p[1]));o.location=P;o.rotation_euler=(Vector((to[0],-to[2],to[1]))-P).to_track_quat('-Z','Y').to_euler();s.collection.objects.link(o)
def token(cx,kind):
    M=[];a=np.linspace(0,2*math.pi,96);R=.40
    pr=[(0,.030),(.80,.030),(.84,.075),(.92,.085),(.98,.060),(1.0,0)];V=np.array([np.stack([cx+R*r*np.sin(a),R*r*np.cos(a),0*a+z],1) for r,z in pr]);M.append(mk(sheet(V,GOLD*.8,(0,0,1)),'gold'))
    en=lin({'want':'#1f4a35','fear':'#5e1713','memory':'#173a55'}[kind]);E=np.array([np.stack([cx+R*r*np.sin(a),R*r*np.cos(a),0*a+.0365],1) for r in(0,.3,.6,.79)]);e=sheet(E,en,(0,0,1));e.n[:]=[0,0,1];M.append(mk(e,'gem'))
    for i in range(40):q=2*math.pi*i/40;M.append(mk(blob((cx+R*.88*math.sin(q),R*.88*math.cos(q),.088),(.012,)*3,GOLD,8,6),'gold'))
    if kind=='want': # ear of grain
        M.append(mk(tube([(cx-.05,-.27,.045),(cx-.01,-.05,.055),(cx+.02,.10,.055)],.012,GOLD*1.1,8),'gold'))
        for i in range(6):
            for s in(-1,1):y=-.02+i*.046;x=cx+.004*i;d=np.array([s*.55,1,.3]);d=unit(d);c=np.array([x+s*.036,y+.02,.062]);M.append(mk(tube([c-d*.038,c,c+d*.045],[.006,.024,.003],lin('#e9b64c'),9),'gold'))
        M.append(mk(tube([(cx+.024,.25,.06),(cx+.026,.29,.065),(cx+.028,.34,.06)],[.008,.024,.003],lin('#e9b64c'),9),'gold'))
    if kind=='fear': # two spears crossed
        for s in(-1,1):
            p=np.array([cx-s*.19,-.24,.052]);q=np.array([cx+s*.17,.16,.052+.012*(s>0)]);d=unit(q-p);M.append(mk(tube([p,q],.013,lin('#7a4a26'),9),'wood'));M.append(mk(tube([q-d*.01,q+d*.05,q+d*.135],[.012,.034,.002],lin('#dcdcd6'),4,True,.4),'gold'))
        M.append(mk(tube([(cx+.034*math.sin(t),-.028+.034*math.cos(t),.068) for t in np.linspace(0,6.3,20)],.010,lin('#a8321f'),7,False),'cloth'))
    if kind=='memory': # a ring that was broken
        for lo,hi,dx in((.35,2.75,.035),(3.45,5.95,-.035)):t=np.linspace(lo,hi,40);M.append(mk(tube(np.stack([cx+dx+.165*np.sin(t),.165*np.cos(t),0*t+.062],1),.026,lin('#d9d6cc'),12),'gold'))
    M.append(mk(tube([(cx,R*.97,.02),(cx,R*1.08,.04),(cx,R*1.16,.02)],.022,GOLD,10),'gold'));
    for s in(-1,1):M.append(mk(tube([(cx,R*1.08,.03),(cx+s*.05,R*1.5,.02),(cx+s*.10,R*2.0,0)],.012,lin('#8c2a1f'),8),'cloth'))
    return join_k(M)
if __name__=='__main__':
    what,out,w,h,n=sys.argv[1],sys.argv[2],*[int(x) for x in sys.argv[3:6]];hwkit.TAGS.append('salt');s=scene_reset(bg=('#b9b0a4',.32),ground=None,sun=0);s.render.film_transparent=True;hwkit.SCALE['cloth']=(.05,.05)
    if what=='table':
        area(s,(-1.6,2.2,1.6),(0,0,0),75,.7,(1,.87,.70));area(s,(2.0,1.3,1.4),(0,0,.1),20,1.6,(.7,.82,1));area(s,(.5,1.2,-1.6),(0,.1,0),42,.5,(1,.92,.8))
        O=[table(),runner(-1.04,-.035,'a'),runner(.035,1.04,'b'),sack((-.80,.015,-.12),.135,.30,seed=3),sack((-.56,.015,-.17),.125,.28,seed=5,col='#a98c5c'),sack((-.655,.015,.125),.135,.17,True,seed=7)]
        O+=[axe((-.36+.105*i,.034+.004*i,-.06+.03*(i%2)),-1.18+.05*(i%3),0,i) for i in range(4)]
        O+=[salt((.30,.014,-.13),.085,1),salt((.50,.014,-.20),.095,2),salt((.43,.014,.06),.080,3),basket((.77,.014,.02),.155,.16),lumps((.77,.165,.02),.125,150,4),lumps((.50,.018,.24),.05,9,6)]
        for i,m in enumerate(O):place_real(m,TX,'o%d'%i,None,.6)
    else:
        area(s,(-1.4,1.8,2.6),(0,0,0),110,.6,(1,.90,.76));area(s,(2.4,.3,2.0),(0,0,0),28,1.4,(.75,.85,1))
        for i,k in enumerate(('want','fear','memory')):place_real(token((i-1)*1.05,k),TX,'t%d'%i,None,.5)
    for k,(met,ro) in dict(gold=(1,.30),gem=(0,.12),plain=(0,.6),salt=(0,.35)).items():
        q=bpy.data.materials.get('R_'+k)
        if q:
            b=q.node_tree.nodes['Principled BSDF'];b.inputs['Metallic'].default_value=met;b.inputs['Roughness'].default_value=ro;b.inputs['Specular IOR Level'].default_value=.5
            if k=='gem' and what!='table':b.inputs['Roughness'].default_value=.38
            if k=='salt':b.inputs['Subsurface Weight'].default_value=.25;b.inputs['Subsurface Radius'].default_value=(.02,.02,.02);b.inputs['Subsurface Scale'].default_value=.5
    s.cycles.max_bounces=5;s.view_settings.exposure=.3
    shot(out,*(((0,1.55,2.35),(0,.02,.05)) if what=='table' else ((0,.12,5.),(0,.12,0))),(w,h),38 if what=='table' else 50,n)
