"""Sahelan earth hall, Kaaltun stair pyramid, Steppan great tent, domed church, electric-age tower block."""
from ages3 import *
import ages3
def softwall(m,amp,s,seed):
    p=m.v.copy();m.v=p+amp*np.stack([noise(p,s,seed),.3*noise(p,s,seed+1),noise(p,s,seed+2)],-1);return m
def sahelan_hall(lod):
    """rammed-earth prayer hall: buttressed front, three towers, bristling palm beams, rounded pinnacles"""
    q=R_(5);M=[];c=lin('#96754f');w,d,h=11.5,7.5,6.2;st=(.55,.9,2.)[lod];M.append(block((-w-1.6,0,-d-1.6),(w+1.6,.75,d+2.6),c*.93,'marble',1.0,batter=.12))
    M+=[block((-1.8-.35*i,0,d+2.5+.0*i),(1.8+.35*i,.75-.19*i-.02,d+2.95+.36*i),c*.98,'marble',1.) for i in range(3)]
    B=[block((-w,.7,-d),(w,h,d),c,'marble',st,batter=.28,seed=3)]
    def pinnacle(x,z,y,r,hh):return tg(lathe([(r,0),(r*.98,hh*.22),(r*.80,hh*.50),(r*.50,hh*.80),(.02,hh)],(12,8,5)[lod],c*1.03,'marble',(x,y,z)),'marble')
    def butt(x,z,y1,sx,sz,r=.42):
        O=[bar((x+sx*.42,.7,z+sz*.42),(x+sx*.02,y1,z+sz*.02),r*2,r*1.7,c*1.03,'marble',(sx,0,sz),.32)];O.append(pinnacle(x+sx*.02,z+sz*.02,y1-.05,r*.80,.95));return O
    for s in(1,-1):
        for x in np.linspace(-w+.5,w-.5,(13,13,7)[lod]):
            if s>0 and abs(x)<1.2:continue
            B+=butt(x,s*(d-.25),h+.2,0,s)
        for z in np.linspace(-d+1.3,d-1.3,(7,7,4)[lod]):B+=butt(s*(w-.25),z,h+.2,s,0)
    def tower(x,z,r,H,main=False):
        O=[block((x-r,.7,z-r*.8),(x+r,H,z+r*.8),c*1.02,'marble',st,batter=r*.17,seed=int(x+20))]
        for sx in(-1,0,1):O.append(bar((x+sx*r*.72,.7,z+r*.80),(x+sx*r*.60,H+.1,z+r*.68),r*.42,r*.40,c*1.05,'marble',(0,0,1),.32));O.append(pinnacle(x+sx*r*.60,z+r*.60,H,r*.24,r*(.62 if sx else .95)))
        for sx in(-1,1):O.append(pinnacle(x+sx*r*.60,z-r*.5,H,r*.20,r*.6))
        for k,y in enumerate(np.arange(3.0,H-.6,(1.25,1.25,2.6)[lod])):
            sh=1-.17*(y-.7)/(H-.7)
            for sx in np.linspace(-.82,.82,(6,5,3)[lod]):O.append(log((x+sx*r*sh,y+q.normal(0,.03),z+r*.8*sh-.2),(x+sx*r*sh,y+q.normal(0,.05),z+r*.8*sh+.78+q.uniform(-.1,.12)),.065,OLDOAK*q.uniform(.85,1.25),q,(6,5,4)[lod],2,.95,CUT))
            for s in(1,-1):
                for zz in(-.4,.1,.5):O.append(log((x+s*(r*sh-.2),y,z+zz*r),(x+s*(r*sh+.72),y+q.normal(0,.05),z+zz*r),.065,OLDOAK*q.uniform(.85,1.25),q,(6,5,4)[lod],2,.95,CUT))
        for y in(H*.52,H*.70):
            if lod<2:O.append(block((x-.16,y,z+r*.70),(x+.16,y+.75,z+r*.83),(.02,.016,.012),'plain',3)) if 0 else 0
        return [o for o in O if o]
    B+=tower(0,d+.2,1.9,12.6)+tower(-7.0,d+.1,1.55,10.2)+tower(7.0,d+.1,1.55,10.2);m=J(B);M.append(softwall(m,.09,.9,5))
    M+=[oakdoor((0,.75,d+1.78),1.25,2.5,0,lin('#6d4d33'),lod,2),bar((-1.05,3.38,d+1.75),(1.05,3.38,d+1.75),.5,.28,OLDOAK)]
    for x in(-3.6,3.6):M+=[oakdoor((x,.75,d+.17),1.05,2.1,0,lin('#6d4d33'),lod,1)]
    if lod<2:
        M+=[jar((x,0,d+3.6),.9,TERRA,lod) for x in(-4.2,-3.4,4.6)];M+=[jar((x,h,z),.7,TERRA*1.05,lod) for x in(-4,0,4) for z in(-3,0)] if lod==0 else []
        for i in range(2):M.append(log((9.6+i*.35,0,d+2.6),(9.2+i*.1,6.0,d-.05),.055,OAK,q,6,2,1,CUT))
        for k in range(12):M.append(bar((9.45,.5+.45*k,d+2.45-.20*k),(9.95,.5+.45*k,d+2.45-.20*k),.05,.05,OAK))
    return grime(bake(J(M),2.4,(22,14,8)[lod]),1.2,.3),Mesh()
def kaaltun_pyramid(lod):
    """steep nine-step limestone pyramid, one great stair, roofed shrine with a tall comb"""
    M=[];c=lin('#b9b19c');n=9;w0,w1=15.5,6.1;H=18.0;q=R_(4);hh=H/n
    for i in range(n):
        a=w0+(w1-w0)*i/(n-1);y=hh*i;M.append(block((-a,y,-a),(a,y+hh*.80,a),c*(.92+.02*i),'ashlar',1.5,batter=.42,seed=i));M.append(block((-a+.24,y+hh*.80,-a+.24),(a-.24,y+hh,a-.24),c*1.10,'marble',2.4,seed=i+3))
    ns=(54,27,9)[lod];z0,z1=w0+4.6,w1-.1;Q=[];U=[];W=3.5
    for i in range(ns):
        y0,y1=H*i/ns,H*(i+1)/ns;za,zb=z0+(z1-z0)*i/ns,z0+(z1-z0)*(i+1)/ns;Q+=[((-W,y0,za),(W,y0,za),(W,y1,za),(-W,y1,za)),((-W,y1,za),(W,y1,za),(W,y1,zb),(-W,y1,zb))];U+=[[(0,0),(2*W,0),(2*W,y1-y0),(0,y1-y0)],[(0,1),(2*W,1),(2*W,1.4),(0,1.4)]]
    M.append(flatq(Q,c*1.12,'marble',U))
    for s in(1,-1):
        k=10;x0,x1=s*W,s*(W+1.05);P=[(z0+.5+(z1-z0)*i/k,H*i/k+.62) for i in range(k+1)];Qs=[];Us=[]
        for x,sg in((x1,s),(x0,-s)):
            for (za,ya),(zb,yb_) in zip(P,P[1:]):
                f=((x,0,za),(x,0,zb),(x,yb_,zb),(x,ya,za));f=f if sg<0 else f[::-1];g_=flatq([f],c*1.0,'ashlar',[[(f_[2],f_[1]) for f_ in f]]);M.append(g_)
        for (za,ya),(zb,yb_) in zip(P,P[1:]):
            f=((min(x0,x1),ya,za),(max(x0,x1),ya,za),(max(x0,x1),yb_,zb),(min(x0,x1),yb_,zb));M.append(flatq([f],c*1.08,'marble',[[(0,za),(1.05,za),(1.05,zb),(0,zb)]]))
        M.append(flatq([((min(x0,x1),0,z0+.5),(max(x0,x1),0,z0+.5),(max(x0,x1),.62,z0+.5),(min(x0,x1),.62,z0+.5))],c,'ashlar'))
        if lod<2: # serpent heads at the foot
            x=s*(W+.52);hd=block((x-.62,.0,z0+.4),(x+.62,1.15,z0+2.1),c*1.0,'crag',.5,batter=.12);M+=[hd,block((x-.52,.45,z0+2.0),(x+.52,.62,z0+2.75),c*.95,'crag',1),block((x-.50,.05,z0+2.0),(x+.50,.25,z0+2.6),c*.9,'crag',1)]+[tg(blob((x+t*.48,.95,z0+1.7),(.16,.17,.17),c*1.15,8,6),'crag') for t in(-1,1)]+[tg(lathe([(.07,0),(.0,.16)],6,c*1.2,'crag',(x+t,.27,z0+2.5)),'crag') for t in(-.35,-.12,.12,.35)]
    y=H;a=4.6;M.append(block((-a,y,-a+.6),(a,y+.7,a-.6),c*1.03,'ashlar',1.5))
    y+=.7;tw,td,th=4.0,3.1,3.6
    for i,(p,r_) in enumerate(ring4(-tw,tw,-td,td)):M.append(wall(p,r_,y,y+th,c*1.06,'plaster',[(1.6,.55,y,y+2.3),(tw,.7,y,y+2.5),(2*tw-1.6,.55,y,y+2.3)] if i==0 else [],.6,seed=i+30))
    M+=[block((-tw-.35,y+th,-td-.35),(tw+.35,y+th+.32,td+.35),c*1.12,'marble',2),block((-tw-.1,y+th+.32,-td-.1),(tw+.1,y+th+2.2,td+.1),lin('#9d6d58'),'plaster',1.2,batter=.75),block((-tw+.5,y+th+2.2,-td+.5),(tw-.5,y+th+2.45,td-.5),c*1.1,'marble',2)]
    cy=y+th+2.45
    for r_ in range(4):
        for k in range(7-r_):
            x=(k-(6-r_)/2)*.98;M.append(block((x-.14,cy+r_*.95,-.45),(x+.14,cy+r_*.95+.80,.45),c*1.05,'plaster',2)) if lod<2 else 0
        l=(6-r_)/2*.98+.32;M.append(block((-l,cy+r_*.95+.78,-.5),(l,cy+r_*.95+.97,.5),c*1.1,'marble',2))
    if lod==2:M.append(block((-2.6,cy,-.4),(2.6,cy+3.6,.4),c*1.02,'plaster',2,batter=.35))
    M=[m for m in M if m];m=J(M);m=grime(bake(m,3.0,(18,12,8)[lod]),3.,.35);g=np.clip(noise(m.v,.5,9)*1.7-.35,0,1)*np.clip(1.1-m.v[:,1]/20,.2,1);m.c=mix(m.c,lin('#5d6340')*.9,g*.55);return m,Mesh()
def steppan_tent(lod):
    """chief's felt tent on a low deck: lattice wall, layered felt, woven bands, painted door, horse-tail standards"""
    q=R_(2);M=[];r,hw,hr=5.0,2.15,4.35;fe=lin('#c4bba6');n=(56,28,14)[lod];A=np.linspace(0,TAU,n+1);prof=[(r,.45),(r*1.01,1.2),(r,hw),(r*.965,hw+.20)]+[(r*(1-t)**.92*.965+.62*t,hw+.20+(hr-hw-.20)*math.sin(t*math.pi/2)**.92) for t in np.linspace(.1,1,(9,6,3)[lod])];Vv=np.array([[(R*(1+.010*math.sin(a*14+y))*math.sin(a),y+.03*math.sin(a*9)*(y>hw),R*(1+.010*math.sin(a*14+y))*math.cos(a)) for R,y in prof] for a in A]);m=sheet(Vv,fe,Vv*[1,.4,1]);L=np.r_[0,np.cumsum(np.hypot(*np.diff(np.array(prof),axis=0).T))];m.uv=np.stack([np.repeat(A*r,len(prof)),np.tile(L,n+1)],-1)+3;m.c*=(1+.10*noise(m.v,.8,3)+.06*noise(m.v,3.,4))[:,None];M.append(tg(m,'cloth'))
    M.append(lathe([(r+1.3,0),(r+1.3,.38),(r+1.2,.45),(0.01,.45)],(36,20,10)[lod],lin('#7d7263'),'earth',cap=False))
    def band(y,R,h,col):return tg(sheet(np.array([[(R*math.sin(a),y+e,R*math.cos(a)) for e in(0,h)] for a in A]),col,np.array([[(math.sin(a),0,math.cos(a))]*2 for a in A])),'cloth')
    M+=[band(hw-.34,r*1.022,.30,lin('#7d4438')),band(hw-.26,r*1.028,.13,lin('#c3a768')),band(.95,r*1.022,.11,lin('#6d5a42')),band(.52,r*1.02,.16,lin('#54483a'))]
    if lod<2:
        for k in range((20,12)[lod]):
            a=TAU*(k+.5)/(20,12)[lod]
            if abs(math.remainder(a,TAU))<.25:continue
            P=[(R*1.018*math.sin(a),y+.02,R*1.018*math.cos(a)) for R,y in prof[1:]];M.append(tg(tube(np.array(P),.022,lin('#8d7a5c'),4,False),'plain'))
        for k in range((26,14)[lod]):a=TAU*k/(26,14)[lod];M.append(tg(tube([(r*1.02*math.sin(a),hw-.5,r*1.02*math.cos(a)),((r+1.05)*math.sin(a),.46,(r+1.05)*math.cos(a))],.016,lin('#9a8562'),4,False),'plain')) if k%2 else 0
    M+=[lathe([(.72,hr-.05),(.78,hr+.10),(.70,hr+.22),(.50,hr+.24)],(20,12,8)[lod],lin('#8a4f3c'),'wood',cap=False),lathe([(.60,hr+.02),(.02,hr+.05)],(16,10,6)[lod],(.02,.017,.014),'plain',cap=False)]
    if lod<2:M+=[bar((-.7*math.cos(a),hr+.2+.0,-.7*math.sin(a)),(.7*math.cos(a),hr+.2,.7*math.sin(a)),.06,.10,lin('#8a4f3c'),bend=.22) for a in(0,math.pi/3,2*math.pi/3)];f=sheet(np.array([[(x,hr+.36-.10*abs(z)-.02*abs(x)*5*abs(x),z-.35) for z in np.linspace(-1.15,.15,4)] for x in np.linspace(-.8,.8,5)]),fe*.92,(0,1,0));M+=[tg(f,'cloth'),tg(Mesh(f.v,f.t[:,::-1],f.c*.6,-f.n),'cloth')]
    # door porch
    z=r+.02;M+=[bar((s*.85,.45,z+.12),(s*.85,2.55,z+.12),.20,.26,lin('#7d4438'),'wood',(0,0,1)) for s in(-1,1)]+[bar((-1.1,2.55,z+.14),(1.1,2.55,z+.14),.34,.28,lin('#7d4438')),bar((-1.0,2.74,z+.18),(1.0,2.74,z+.18),.30,.08,lin('#b89a5c'),'plank')];M.append(oakdoor((0,.45,z+.05),1.5,1.98,0,lin('#a4624a'),lod,2))
    if lod<2:
        for s in(-1,1):
            for y in(.95,1.65):M.append(tg(lathe([(.24,0),(.17,.03),(.10,.045)],14,lin('#c0a05c'),'plain').xf(trs((0,0,0),0,math.pi/2)).at(s*.40,y+.0,z+.11),'plain'))
        M+=[block((-1.4,0,z+1.3),(1.4,.24,z+2.0),OAK*.95,'plank',1)]
        for s in(-1,1):
            x=s*2.6;zz=z+2.2;M.append(tg(tube([(x,0,zz),(x,5.2,zz)],[.06,.045],OAK,7),'wood'));M.append(tg(lathe([(.30,0),(.33,.10),(.05,.16)],14,lin('#a8864a'),'plain',(x,5.0,zz)),'plain'));M.append(tg(tube([(x,5.2,zz),(x,5.75,zz)],[.07,.01],lin('#b99650'),6),'plain'))
            for k in range(46):a=q.uniform(0,TAU);p=V(x+.27*math.cos(a),5.02,zz+.27*math.sin(a));M.append(facing(ribbon([p,p+V(.06*math.cos(a),-.5,.06*math.sin(a)),p+V(.02*math.cos(a)+.05,-1.15-q.uniform(0,.25),.02*math.sin(a))],[.035,.04,.012],lin('#2c241d')*q.uniform(.7,1.5)),np.array([math.cos(a),.2,math.sin(a)])))
        for i,(x,zz) in enumerate(((-4.4,4.6),(-5.1,3.8))):M.append(block((x-.5,.0,zz-.3),(x+.5,.6,zz+.3),lin(('#7d4438','#5f6a56')[i]),'plank',.6))
    m=J(M);return bake(m,1.8,(22,14,8)[lod]),Mesh()
def dome(r,h,n,rings,col,tag,ribs=0,c=(0,0,0)):
    P=[(r*math.cos(t)**.86 if t<math.pi/2 else .02,h*math.sin(t)) for t in np.linspace(0,math.pi/2*.985,rings)];return lathe(P,n,col,tag,c,cap=False)
def domed_church(lod):
    """cross-plan church: drum and ribbed tile dome, lantern, pedimented front, side chapels, bell tower"""
    M=[];c=lin('#c0b49b');tr=STN*1.12;rf=lin('#98705a');hN=11.0;w=5.2;zf=17.5;zb=-9.5
    def arm(x0,x1,z0,z1,H,holes=None,seed=1):
        O=[]
        for i,(a,b) in enumerate(ring4(x0,x1,z0,z1)):
            L=math.dist(a,b);k=max(1,int(L//4.2));ho=(holes or {}).get(i,[(L*(j+.5)/k,.62,H*.42,H*.74) for j in range(k)]);O.append(wall(a,b,0,H,c,'plaster',ho,.45,seed=seed+i,step=1.2));A=V(a[0],0,a[1]);D_=unit(V(b[0],0,b[1])-A);N_=np.cross(D_,V(0,1,0))
            for j in range(k+1):s=min(max(L*j/k,.4),L-.4);O.append(bar(A+D_*s+N_*.10,A+D_*s+N_*.10+V(0,H,0),.78,.22,tr*1.0,'marble',N_,.03))
            if lod<2:
                for cc,ww,lo,hi in ho:
                    if lo>1:O+=[bar(A+D_*(cc-ww-.25)+V(0,hi+.18,0)+N_*.1,A+D_*(cc+ww+.25)+V(0,hi+.18,0)+N_*.1,.30,.20,tr,'marble'),bar(A+D_*(cc-ww-.18)+V(0,lo-.1,0)+N_*.1,A+D_*(cc+ww+.18)+V(0,lo-.1,0)+N_*.1,.26,.16,tr,'marble')]+[bar(A+D_*(cc+s*(ww+.12))+V(0,lo,0)+N_*.05,A+D_*(cc+s*(ww+.12))+V(0,hi+.1,0)+N_*.05,.20,.12,tr,'marble',N_) for s in(-1,1)]
        O+=[block((x0-.12,0,z0-.12),(x1+.12,.9,z1+.12),tr*.95,'ashlar',2,top=False),block((x0-.45,H,z0-.45),(x1+.45,H+.42,z1+.45),tr,'marble',3),block((x0-.18,H-.9,z0-.18),(x1+.18,H-.72,z1+.18),tr,'marble',4,top=False)];return O
    def groof(x0,x1,z0,z1,H,rise,along):
        O=[]
        for s in(1,-1):
            if along=='z':a,b=((s*(x1-x0)/2+(x0+x1)/2)+s*.5,H,z1+.4),((s*(x1-x0)/2+(x0+x1)/2)+s*.5,H,z0-.4);R0,R1=((x0+x1)/2,H+rise,z1+.4),((x0+x1)/2,H+rise,z0-.4)
            else:a,b=(x0-.4,H,(z0+z1)/2+s*((z1-z0)/2+.5)),(x1+.4,H,(z0+z1)/2+s*((z1-z0)/2+.5));R0,R1=(x0-.4,H+rise,(z0+z1)/2),(x1+.4,H+rise,(z0+z1)/2)
            if along=='z' and s<0 or along!='z' and s<0:a,b,R0,R1=b,a,R1,R0
            m,_=slope(a,b,R1,R0,.16,rf,'tile',nu=(10,5,2)[lod],nv=(4,2,1)[lod],edge=rf*.7);O.append(m)
        O.append(ridgecap(R0 if along=='z' else R0,R1,.17,rf,lod));return O
    M+=arm(-w,w,zb,zf,hN,{0:[(w,1.25,0,4.6),(w,1.35,6.4,9.1)]})+groof(-w,w,zb,zf,hN+.4,2.6,'z')+arm(-11.5,11.5,-5.0,5.0,hN*.98,seed=9)+groof(-11.5,11.5,-5.0,5.0,hN*.98+.4,2.4,'x')
    for s in(1,-1):M+=arm(min(s*w,s*8.6),max(s*w,s*8.6),5.4,16.6,6.0,seed=14+s);m,_=slope((s*9.0,6.4,17.0 if s>0 else 5.0),(s*9.0,6.4,5.0 if s>0 else 17.0),(s*5.2,8.2,5.0 if s>0 else 17.0),(s*5.2,8.2,17.0 if s>0 else 5.0),.15,rf,'tile',nu=(8,4,2)[lod],nv=2,edge=rf*.7);M.append(m)
    for s in(1,-1):
        X=s*11.55;hh=hN*.98+.42;P=[(X,hh,s*5.0),(X,hh,-s*5.0),(X,hh+2.15,0)];T_=Mesh(P,[(0,1,2)],c);T_.uv=np.array([(0,0),(10,0),(5,2.2)])+.01;M.append(tg(T_,'plaster'))
        for t in(1,-1):M.append(bar((X+s*.1,hh+.02,t*5.6),(X+s*.1,hh+2.42,0),.5,.34,tr,'marble',(0,1,0)))
        X=s*8.6;P=[(X,6.4,17.05),(s*5.2,6.4,17.05),(s*5.2,8.1,17.05)];P=P if s<0 else [P[1],P[0],P[2]];T_=Mesh(P,[(0,1,2)],c);T_.uv=np.array([(0,0),(3.4,0),(0,1.7)])+.01;M.append(tg(T_,'plaster'))
    # front
    for z in(zf,):
        T_=Mesh([(-w-.4,hN+.42,z+.05),(w+.4,hN+.42,z+.05),(0,hN+3.0,z+.05)],[(0,1,2)],c);T_.uv=np.array([(0,0),(11,0),(5.5,2.6)])+.01;M.append(tg(T_,'plaster'));M+=[bar((t*(w+.75),hN+.45,z+.15),(0,hN+3.25,z+.15),.75,.40,tr,'marble',(0,1,0)) for t in(1,-1)]
        if lod<2:
            col=J([lathe([(.52,0),(.52,.25),(.40,.35),(.38,2.2),(.33,5.0),(.46,5.25),(.50,5.45)],(20,12)[lod],tr*1.04,'marble')]);M+=[col.at(x,.75,z+1.55) for x in(-3.6,-1.9,1.9,3.6)]+[block((-4.5,6.2,z+.1),(4.5,6.9,z+2.1),tr,'marble',2),bar((-4.9,6.95,z+1.15),(0,8.3,z+1.15),2.1,.22,tr,'marble'),bar((4.9,6.95,z+1.15),(0,8.3,z+1.15),2.1,.22,tr,'marble')];T_=Mesh([(-4.4,6.9,z+2.0),(4.4,6.9,z+2.0),(0,8.15,z+2.0)],[(0,1,2)],c);T_.uv=np.array([(0,0),(9,0),(4.5,1.3)]);M.append(tg(T_,'plaster'))
        M+=[block((-5.4-.35*i,0,z-.1),(5.4+.35*i,.75-.25*i,z+2.7+.42*i),tr*(1-.03*i),'marble',2) for i in range(3)];M.append(oakdoor((0,.6,z-.3),2.4,4.0,0,lin('#5d4a38'),lod,2))
        M.append(tg(tube(np.stack([1.45*np.cos(np.linspace(0,TAU,29)),7.9+1.45*np.sin(np.linspace(0,TAU,29))+ (1.6 if 0 else 0),z+.15+0*np.linspace(0,1,29)],1),.16,tr,6,False),'marble')) if 0 else 0
    # drum, dome, lantern
    y=hN+2.4;nd=(40,24,12)[lod];r=5.3;M+=[block((-5.6,hN,-5.6),(5.6,y+.6,5.6),c,'plaster',2,batter=.1),roundwall(r,r,y+.6,y+5.2,c*1.02,'plaster',[(TAU*(k+.5)/8,.55,y+1.6,y+4.2) for k in range(8)],nd,.5,seed=30),lathe([(r+.05,0),(r+.5,.12),(r+.5,.45),(r+.1,.55)],nd,tr,'marble',(0,y+5.2,0)),dome(r+.12,6.4,nd,(16,10,6)[lod],rf,'tile',c=(0,y+5.7,0))]
    for k in range(8):
        a=TAU*k/8;M.append(bar(((r+.12)*math.sin(a),y+.6,(r+.12)*math.cos(a)),((r+.12)*math.sin(a),y+5.2,(r+.12)*math.cos(a)),.62,.26,tr,'marble',(math.sin(a),0,math.cos(a))))
        P=[((r+.16)*math.cos(t)**.86*math.sin(a),y+5.7+6.45*math.sin(t),(r+.16)*math.cos(t)**.86*math.cos(a)) for t in np.linspace(0,1.44,(12,8,4)[lod])];M.append(tg(tube(np.array(P),.17,tr*1.05,(6,5,4)[lod]),'marble'))
    ly=y+11.85;M+=[lathe([(1.35,0),(1.35,.35),(.95,.40),(.95,2.3),(1.25,2.4),(1.25,2.65)],(16,10,6)[lod],tr*1.04,'marble',(0,ly,0)),dome(1.15,1.5,(16,10,6)[lod],(7,5,3)[lod],rf*.95,'tile',c=(0,ly+2.65,0)),tg(blob((0,ly+4.35,0),.26,lin('#b8954a'),10,7),'plain'),bar((0,ly+4.5,0),(0,ly+5.9,0),.09,.09,IRON*2,'plain',(0,0,1)),bar((-.42,ly+5.35,0),(.42,ly+5.35,0),.09,.09,IRON*2,'plain')]
    if lod<2:
        for k in range(8):a=TAU*k/8;M.append(block((.96*math.sin(a)-.14,ly+.7,.96*math.cos(a)-.14),(.96*math.sin(a)+.14,ly+2.0,.96*math.cos(a)+.14),(.02,.017,.014),'plain',3))
    # apse and bell tower
    M+=[roundwall(3.6,3.6,0,8.2,c,'plaster',[(math.pi+t,.45,3.6,6.2) for t in(-.7,0,.7)],(28,18,10)[lod],.4,seed=40).at(0,0,zb),dome(3.8,2.6,(28,18,10)[lod],(8,5,3)[lod],rf,'tile',c=(0,8.2,zb))]
    bx,bz=10.8,-9.0;b=2.05;M+=arm(bx-b,bx+b,bz-b,bz+b,18.0,{i:[(b,.35,5,6.6),(b,.35,10,11.6)] for i in range(4)},50)
    for i,(p,q_) in enumerate(ring4(bx-b+.1,bx+b-.1,bz-b+.1,bz+b-.1)):M.append(wall(p,q_,18.4,22.4,c,'plaster',[(b-.1-.62,.42,19.0,21.4),(b-.1+.62,.42,19.0,21.4)],.4,seed=60+i))
    M.append(block((bx-b-.35,22.4,bz-b-.35),(bx+b+.35,22.8,bz+b+.35),tr,'marble',3));ap=V(bx,27.3,bz);k=b+.2;C=[V(bx+sx*k,22.8,bz+sz*k) for sx,sz in((-1,1),(1,1),(1,-1),(-1,-1))]
    for i in range(4):T_=Mesh([C[i],C[(i+1)%4],ap],[(0,1,2)],rf);T_.uv=np.array([(0,0),(2*k,0),(k,5)])+.01;M.append(tg(T_,'tile'))
    M=[m for m in M if m];return grime(bake(J(M),3.0,(16,10,7)[lod]),1.4,.25),Mesh()
def electric_block(lod):
    """1930s corner tower: stepped setbacks, shopfronts, steel windows, vertical piers, mast"""
    M=[];br=lin('#a8a093');tr=STN*1.15;fh=3.4;G=5.0;tiers=[(9.0,7.6,8),(7.2,5.9,4),(5.0,4.0,3)];y=G;gl=lin('#56646a')
    M.append(block((-9.3,0,-7.9),(9.3,.5,7.9),STN*.7,'ashlar',2,top=False))
    for i,(a,b) in enumerate(ring4(-9.0,9.0,-7.6,7.6)):
        L=math.dist(a,b);k=int(round(L/3.0));p=L/k;ho=[(p*(j+.5),p*.40,.5,3.6) for j in range(k)];M.append(wall(a,b,0,G,tr*.95,'marble',ho,.35,seed=i,step=2));A=V(a[0],0,a[1]);D_=unit(V(b[0],0,b[1])-A);N_=np.cross(D_,V(0,1,0));P=lambda s,yy,o=0:A+D_*s+V(0,yy,0)+N_*o
        for j,(cc,ww,lo,hi) in enumerate(ho):
            M.append(pane(P(cc-ww,lo,-.25),P(cc+ww,lo,-.25),P(cc+ww,hi,-.25),P(cc-ww,hi,-.25),lin('#8c8468')*(.55+.5*((j*3)%4)/4),'plain',3))
            if lod<2:M+=[bar(P(cc-ww,2.75,-.2),P(cc+ww,2.75,-.2),.10,.10,IRON*3,'plain'),bar(P(cc,lo,-.2),P(cc,2.75,-.2),.07,.08,IRON*3,'plain',N_)]
            if lod<2 and j%2==0:
                m,_=slope(tuple(P(cc-ww-.1,2.95,1.45)),tuple(P(cc+ww+.1,2.95,1.45)),tuple(P(cc+ww+.1,3.85,.05)),tuple(P(cc-ww-.1,3.85,.05)),.03,lin(('#6d4a40','#5c6a5a','#8a7a5a')[(i+j)%3]),'cloth',nu=3,nv=2,utag='cloth');M.append(m)
    M.append(block((-9.35,G,-7.95),(9.35,G+.45,7.95),tr,'marble',4))
    y=G+.45
    for t,(w,d,n) in enumerate(tiers):
        H=n*fh
        for i,(a,b) in enumerate(ring4(-w,w,-d,d)):
            L=math.dist(a,b);k=int(round(L/2.45));p=L/k;ho=[(p*(j+.5),p*.33,y+.95+fh*f,y+.95+fh*f+1.75) for j in range(k) for f in range(n)] if lod<2 else [(p*(j+.5),p*.33,y+.9,y+H-.8) for j in range(k)];M.append(wall(a,b,y,y+H,br,'brick',ho,.22,seed=i+t*5,step=2.2));A=V(a[0],0,a[1]);D_=unit(V(b[0],0,b[1])-A);N_=np.cross(D_,V(0,1,0));P=lambda s,yy,o=0:A+D_*s+V(0,yy,0)+N_*o
            for cc,ww,lo,hi in ho:
                lit=((int(cc*13)+int(lo*7))%9)==0;M.append(pane(P(cc-ww,lo,-.14),P(cc+ww,lo,-.14),P(cc+ww,hi,-.14),P(cc-ww,hi,-.14),lin('#a8925c') if lit else gl*(.7+.5*((int(cc*5)+int(lo*3))%4)/4),'plain',3))
                if lod==0:M+=[bar(P(cc,lo,-.10),P(cc,hi,-.10),.05,.05,tr*.8,'plain',N_),bar(P(cc-ww,(lo+hi)/2,-.10),P(cc+ww,(lo+hi)/2,-.10),.05,.06,tr*.8,'plain'),bar(P(cc-ww-.05,lo-.06,.04),P(cc+ww+.05,lo-.06,.04),.16,.12,tr,'marble')]
            for j in range(k+1):s=min(max(p*j,.3),L-.3);M.append(bar(P(s,y,.10),P(s,y+H+(1.1 if j%2==0 else .5),.10),.42,.26,br*1.10 if j%2 else tr*.98,'brick' if j%2 else 'marble',N_,.03))
        y+=H;M+=[block((-w-.12,y,-d-.12),(w+.12,y+.55,d+.12),tr,'marble',4)];y+=.35
        if lod<2 and t<2:
            for s in(1,-1):M+=[barrel((s*(w-.9),y+.2,d-.8),.0001,.0001)] if 0 else []
    # crown and mast
    M+=[block((-3.4,y,-2.7),(3.4,y+2.6,2.7),br*1.05,'brick',2,batter=.1),block((-2.3,y+2.6,-1.9),(2.3,y+4.6,1.9),tr,'marble',2,batter=.15)];y+=4.6
    for i in range(4):M.append(lathe([(1.5-.3*i,0),(1.42-.3*i,.75)],(16,10,6)[lod],tr*1.03,'marble',(0,y+.75*i,0)))
    y+=3;M.append(tg(tube([(0,y,0),(0,y+7.5,0)],[.16,.03],IRON*3,(8,6,4)[lod]),'plain'));M.append(tg(blob((0,y+7.5,0),.14,lin('#9c4a3c'),8,6),'plain'))
    if lod<2: # water tank on the first setback, vertical sign
        ty=G+.45+tiers[0][2]*fh+.9;x,z=7.9,-6.4;M+=[bar((x+a,ty-.4,z+b),(x+a*.8,ty+1.6,z+b*.8),.12,.12,IRON*2.4,'plain') for a in(-.7,.7) for b in(-.7,.7)]+[lathe([(1.0,1.6),(1.0,3.6),(1.08,3.62),(.05,4.4)],16,OAK*.95,'plank',(x,ty,z),cap=False)]
        M+=[bar((9.2,8.2,7.9),(9.2,15.6,7.9),1.05,.25,lin('#6a3d34'),'plank',(1,0,1),.05)]+[bar((9.05,8.5+1.25*k,8.05),(9.55,8.5+1.25*k+.0,7.55),.10,.60,lin('#cdb88a'),'plain') for k in range(6)]
    return grime(bake(J(M),2.6,(14,9,6)[lod]),2.,.25),Mesh()
ages3.ages2.ALLB.update(sahelan_hall=sahelan_hall,kaaltun_pyramid=kaaltun_pyramid,steppan_tent=steppan_tent,domed_church=domed_church,electric_block=electric_block)
ALLB=ages3.ages2.ALLB
