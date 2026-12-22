"""More landmarks: Hanrei hall, Tigrane stepped temple, Brythen gate and stone circle, castle tower, windmill, longship."""
from ages import *
LAC=lin('#7a3b30');GTILE=lin('#6f7572');CREAM=lin('#cdbf9f')
def hipgable(lod,W,D,y,oh,rise,lift,col,tag,hipk=.45,seed=3,trim=None):
    """hip-and-gable roof with swept-up corners. W,D half sizes of the wall; oh overhang; returns parts and ridge height"""
    M=[];ew,ed=W+oh,D+oh;rw=W*(1-hipk*.55);trim=OLDOAK if trim is None else trim;nu=(22,12,4)[lod];nv=(8,4,2)[lod];gy=rise*.52;gx=ew-(ed)*.52
    curve=lambda v:v**1.32
    def face(e0,e1,t0,t1,y0,y1,sgn,vmax=1.):
        e0,e1,t0,t1=(np.array(p,float) for p in(e0,e1,t0,t1));u=np.linspace(0,1,nu+1)[:,None,None];v=np.linspace(0,1,nv+1)[None,:,None];A=(e0*(1-u)+e1*u)*(1-v)+(t0*(1-u)+t1*u)*v;h=y0+(y1-y0)*curve(v)+lift*np.abs(2*u-1)**3.4*(1-v)**1.6;A=A+h*V(0,1,0);m=sheet(A,col,sgn);S_=np.linalg.norm(A[nu//2,-1]-A[nu//2,0]);ax=np.argmax(np.abs(e1-e0));m.uv=np.stack([A[...,ax]*(1 if (e1-e0)[ax]>0 else -1),np.repeat((v[0,:,0]*S_)[None],nu+1,0)],-1).reshape(-1,2)+20.013;m.c*=(1+.12*noise(m.v,.6,seed)+.09*noise(m.v,2.1,seed+1))[:,None];mo=np.clip(noise(m.v,.6,seed+4)*1.7-.65,0,1);m.c=mix(m.c,SOD*1.1,mo*.45);out=[tg(m,tag)];un=sheet(A-[0,.20,0],trim*.75,-np.array(sgn)*[1,0,1]+V(0,-1,0));un.uv=m.uv.copy();out.append(tg(un,'plank'))
        for a,b in zip(A[:-1,0],A[1:,0]):out.append(bar(a-[0,.12,0],b-[0,.12,0],.10,.22,trim*1.05,'wood'))
        return out,A
    f,A=face((-ew,0,ed),(ew,0,ed),(-gx,0,ed*.48),(gx,0,ed*.48),y,y+gy,(0,1,1));M+=f;f,_=face((ew,0,-ed),(-ew,0,-ed),(gx,0,-ed*.48),(-gx,0,-ed*.48),y,y+gy,(0,1,-1));M+=f
    f,B=face((ew,0,ed),(ew,0,-ed),(gx,0,ed*.48),(gx,0,-ed*.48),y,y+gy,(1,1,0));M+=f;f,_=face((-ew,0,-ed),(-ew,0,ed),(-gx,0,-ed*.48),(-gx,0,ed*.48),y,y+gy,(-1,1,0));M+=f
    g2=gx+.45;top=y+rise
    for s in(1,-1):
        a,b=(-g2*s,y+gy-.02,s*ed*.50),(g2*s,y+gy-.02,s*ed*.50);m,_=slope(a,b,(g2*s,top,0),(-g2*s,top,0),.16,col,tag,sag=.16,nu=(12,6,2)[lod],nv=(4,2,1)[lod],edge=trim,seed=seed+9);M.append(m)
        T_=Mesh([(s*(gx-.05),y+gy-.1,s*ed*.47),(s*(gx-.05),y+gy-.1,-s*ed*.47),(s*(gx-.05),top-.12,0)],[(0,1,2)],CREAM*.9);T_.uv=np.array([(0,0),(ed,0),(ed/2,rise/2)])+.01;M.append(tg(T_,'plaster'))
        for t in(1,-1):M.append(bar((s*g2,y+gy-.10,t*ed*.51),(s*g2,top-.02,0),.09,.30,trim*1.1,'wood',(0,1,0)))
        # corner ribs with a small upturned end
        for t in(1,-1):
            q=np.array([(s*(ew+.02),0,t*(ed+.02)),(s*gx,0,t*ed*.48)]);P=[q[0]*(1-v)+q[1]*v+V(0,y+gy*curve(v)+lift*(1-v)**1.6+.10,0) for v in np.linspace(0,1,(8,5,2)[lod])];P=[P[0]+V(s*.25,.24,t*.25)]+P;M.append(tg(tube(np.array(P),[.06]+[.13]*(len(P)-1),col*.92,(7,5,3)[lod]),tag))
    M.append(tg(tube([(-g2-.05,top+.16,0),(0,top+.12,0),(g2+.05,top+.16,0)],.17,col*.92,(8,6,4)[lod]),tag))
    for s in(1,-1):
        p=V(s*(g2-.05),top+.14,0);M.append(tg(tube([p,p+V(s*.10,.40,0),p+V(-s*.12,.72,0),p+V(-s*.42,.80,0)],[.17,.17,.12,.03],col*.85,(8,6,4)[lod],True,.55),'plaster'))
    return M,top
def hanrei_hall(lod):
    """raised stone terrace, timber frame with bracket sets, lattice doors, two sweeping tiled roofs"""
    M=[];q=R_(4);bx=[-6.6,-4.2,-1.6,1.6,4.2,6.6];bz=[-3.9,-1.4,1.4,3.9];H0=1.15;h=3.7;W,D=bx[-1],bz[-1]
    M+=[block((-W-1.9,0,-D-1.9),(W+1.9,H0-.18,D+1.9),STN*.96,'ashlar',1.1),block((-W-2.05,H0-.18,-D-2.05),(W+2.05,H0,D+2.05),STN*1.08,'marble',1.4)]
    for i in range(6):M.append(block((-1.9,0,D+1.9+.32*(5-i)),(1.9,H0*(i+1)/6-.02,D+2.25+.32*(5-i)),STN*1.05,'marble',2))
    for s in(-1,1):M.append(J([bar((s*2.1,.12,D+4.1),(s*2.1,H0+.05,D+1.95),.34,.30,STN*1.05,'marble',(1,0,0))]))
    if lod<2: # terrace rail
        def rail(a,b):
            a,b=V(*a),V(*b);n=max(2,int(round(np.linalg.norm(b-a)/1.25)));R=[]
            for i in range(n+1):p=a+(b-a)*i/n;R+=[bar(p,p+V(0,.92,0),.16,.16,STN*1.1,'marble',(0,0,1)),tg(blob(p+V(0,1.0,0),(.10,.12,.10),STN*1.12,(8,6)[lod],5),'marble')]
            R+=[bar(a+V(0,.78,0),b+V(0,.78,0),.11,.10,STN*1.1,'marble'),bar(a+V(0,.34,0),b+V(0,.34,0),.07,.30,STN*1.05,'marble')];return R
        e=W+1.85;f=D+1.85
        for a,b in(((-e,H0,f),(-2.15,H0,f)),((2.15,H0,f),(e,H0,f)),((e,H0,f-1.2),(e,H0,-f+1.2)),((e,H0,-f),(-e,H0,-f)),((-e,H0,-f+1.2),(-e,H0,f-1.2)))+(((e,H0,f),(e,H0,f-1.2)),((-e,H0,f),(-e,H0,f-1.2)),((e,H0,-f),(e,H0,-f+1.2)),((-e,H0,-f),(-e,H0,-f+1.2))):M+=rail(a,b)
    col=lathe([(.30,0),(.33,.05),(.24,.16),(.215,.3),(.20,h*.6),(.185,h)],(14,9,6)[lod],LAC,'wood',cap=False);base=lathe([(.40,0),(.42,.07),(.34,.16)],(14,9,6)[lod],STN,'marble')
    P=[(x,z) for x in bx for z in bz if x in(bx[0],bx[-1]) or z in(bz[0],bz[-1])]
    for x,z in P:M+=[base.at(x,H0,z),col.at(x,H0,z)]
    # walls set one bay back in front, lattice panels
    y=H0;zf=1.4
    def lattice(a,b,y0,y1):
        a,b=V(a[0],0,a[1]),V(b[0],0,b[1]);L=np.linalg.norm(b-a);d=(b-a)/L;N_=np.cross(d,V(0,1,0));Pp=lambda s,yy,o=0:a+d*s+V(0,yy,0)+N_*o;O=[pane(Pp(0,y0,-.05),Pp(L,y0,-.05),Pp(L,y1,-.05),Pp(0,y1,-.05),CREAM*.62,'plaster',1.)];n=max(2,int(round(L/.62)));k=y0+.95
        for i in range(n):
            s0,s1=L*i/n+.03,L*(i+1)/n-.03;O+=[bar(Pp(s0+.04,y0),Pp(s0+.04,y1),.08,.08,LAC*.9,'wood',N_),bar(Pp(s1-.04,y0),Pp(s1-.04,y1),.08,.08,LAC*.9,'wood',N_)]+[bar(Pp(s0,yy),Pp(s1,yy),.08,.08,LAC*.9,'wood') for yy in(y0+.05,k,y1-.05)]+[pane(Pp(s0,y0,.0),Pp(s1,y0,.0),Pp(s1,k,.0),Pp(s0,k,.0),LAC*.75,'plank',1.)]
            if lod==0:
                m_=4;O+=[bar(Pp(s0+(s1-s0)*j/m_,k),Pp(s0+(s1-s0)*j/m_,y1),.028,.03,LAC*.85,'plain',N_) for j in range(1,m_)]+[bar(Pp(s0,k+(y1-k)*j/7),Pp(s1,k+(y1-k)*j/7),.028,.03,LAC*.85,'plain') for j in range(1,7)]
            elif lod==1:O+=[bar(Pp((s0+s1)/2,k),Pp((s0+s1)/2,y1),.04,.03,LAC*.85,'plain',N_)]
        return O
    for x0,x1 in zip(bx,bx[1:]):M+=lattice((x0+.2,zf),(x1-.2,zf),y,y+h-.55)
    for x in bx:M+=[base.at(x,H0,zf),col.at(x,H0,zf)]
    M+=[wall((W,zf),(W,-D),y,y+h-.4,CREAM,'plaster',seed=2),wall((W,-D),(-W,-D),y,y+h-.4,CREAM,'plaster',[(2*W*.25,.6,y+1.2,y+2.5),(2*W*.75,.6,y+1.2,y+2.5)],.12,seed=3),wall((-W,-D),(-W,zf),y,y+h-.4,CREAM,'plaster',seed=4)]
    # beams and bracket sets
    yb=H0+h
    for z in(bz[0],zf,bz[-1]):M+=[bar((-W-.4,yb-.18,z),(W+.4,yb-.18,z),.20,.36,LAC*.8,'wood'),pane((-W,yb-.1,z),(W,yb-.1,z),(W,yb+.65,z),(-W,yb+.65,z),CREAM*.55,'plaster',2,flip=z<0),bar((-W-.3,yb-.62,z),(W+.3,yb-.62,z),.12,.24,lin('#4f6a5e'),'wood')]
    for x in(bx[0],bx[-1]):M+=[bar((x,yb-.18,-D-.4),(x,yb-.18,D+.4),.20,.36,LAC*.8,'wood'),bar((x,yb-.62,-D),(x,yb-.62,D),.12,.24,lin('#4f6a5e'),'wood')]
    def bracket(sc=1.):
        O=[block((-.17,0,-.17),(.17,.18,.17),OLDOAK*1.2,'wood',3)]
        for i,(l,yy) in enumerate(((.42,.18),(.68,.40))):O+=[bar((-l,yy+.09,0),(l,yy+.09,0),.12,.17,(LAC if i else lin('#4f6a5e'))*1.0,'wood'),bar((0,yy+.09,-l),(0,yy+.09,l),.12,.17,(LAC if i else lin('#4f6a5e')),'wood')]+[block((a-.09,yy+.17,b-.09),(a+.09,yy+.27,b+.09),OLDOAK*1.2,'wood',3) for a,b in((-l+.08,0),(l-.08,0),(0,l-.08),(0,-l+.08))]
        return J(O)
    if lod<2:
        br=bracket();S_=[(x,s*D) for s in(-1,1) for x in list(bx)+([(a+b)/2 for a,b in zip(bx,bx[1:])] if lod==0 else [])]+[(s*W,z) for s in(-1,1) for z in(-1.4,1.4)]
        for x,z in S_:M.append(br.at(x,yb,z))
    M.append(pane((-W-1.2,yb+.62,-D-1.2),(W+1.2,yb+.62,-D-1.2),(W+1.2,yb+.62,D+1.2),(-W-1.2,yb+.62,D+1.2),OLDOAK*.7,'plank',2))
    # upper storey
    y2=yb+.55+1.75;W2,D2=4.2,2.35;f1,_=hipgable(lod,W,D,yb+.55,1.95,2.35,.62,GTILE,'tile',seed=5,trim=LAC*.8);M+=f1[: ]
    M+=[block((-W2,y2-.6,-D2),(W2,y2+2.6,D2),CREAM*.9,'plaster',.9,top=False)]
    for x in(-W2,-1.6,1.6,W2):M+=[bar((x,y2-.5,s*(D2+.03)),(x,y2+1.8,s*(D2+.03)),.28,.24,LAC,'wood',(0,0,1)) for s in(-1,1)]
    for a,b in(((-W2+.15,D2+.03),(-1.75,D2+.03)),((-1.45,D2+.03),(1.45,D2+.03)),((1.75,D2+.03),(W2-.15,D2+.03))):M+=lattice(a,b,y2+.45,y2+1.55)
    M+=[bar((-W2-.3,y2+1.72,s*D2),(W2+.3,y2+1.72,s*D2),.22,.34,LAC*.8,'wood') for s in(-1,1)]+[bar((s*W2,y2+1.72,-D2-.3),(s*W2,y2+1.72,D2+.3),.22,.34,LAC*.8,'wood') for s in(-1,1)]
    if lod<2:
        br=bracket()
        for x in(-W2,-1.6,1.6,W2)+((-2.9,0,2.9) if lod==0 else ()):M+=[br.at(x,y2+1.88,s*D2) for s in(-1,1)]
        M+=[jar((s*3.0,0,D+3.1),1.0,STN*.8,lod) for s in(-1,1)]
    f2,_=hipgable(lod,W2,D2,y2+2.42,1.75,2.7,.60,GTILE,'tile',seed=8,trim=LAC*.8);M+=f2
    return grime(bake(J(M),2.4,(24,14,8)[lod]),.7,.2),Mesh()
def tigrane_temple(lod):
    """stepped brick platform with buttressed sides, three stairs meeting at the first terrace, a shrine on top"""
    M=[];B=lin('#b8a58a');L=[(15,13.0,0,5.6),(10.6,8.8,5.6,9.6),(6.6,5.4,9.6,12.8)]
    for k,(w,d,y0,y1) in enumerate(L):
        ba=(y1-y0)*.13;M.append(block((-w,y0,-d),(w,y1,d),B*(1-.05*k),'brick',1.1,batter=ba,seed=k));M.append(block((-w+ba-.10,y1-.28,-d+ba-.10),(w-ba+.10,y1+.12,d-ba+.10),B*1.16,'brick',1.6,seed=k+4))
        if lod<2:
            for s in(1,-1):
                for x in np.arange(-w+1.2,w-.8,2.3):
                    if not(s>0 and k==0 and abs(x)<2.2):M.append(bar((x,y0,s*(d-.10)),(x,y1-.3,s*(d-ba-.02)),1.0,.55,B*1.03,'brick',(0,0,1),.02))
                for z in np.arange(-d+1.2,d-.8,2.3):M.append(bar((s*(w-.10),y0,z),(s*(w-ba-.02),y1-.3,z),1.0,.55,B*1.03,'brick',(1,0,0),.02))
            for s in(1,-1): # weep slots
                for x in np.arange(-w+2.35,w-1,2.3):M.append(block((x-.10,y0+(y1-y0)*.55,s*(d-ba*.55)-.06),(x+.10,y0+(y1-y0)*.55+.8,s*(d-ba*.55)+.10),(.02,.016,.012),'plain',3)) if not(s>0 and k==0 and abs(x)<2.6) else 0
    def stair(p0,p1,w,n,side=(1,0,0)):
        p0,p1=V(*p0),V(*p1);O=[];s=np.array(side,float);n=max(3,n//(1,2,5)[lod]);D_=p1-p0;fl=unit(D_*[1,0,1]);run=np.linalg.norm(D_*[1,0,1])/n;rs=D_[1]/n
        for i in range(n):
            a=p0+fl*run*i+V(0,rs*i,0);b=a+V(0,rs,0);c=b+fl*run;O+=[(a-s*w,a+s*w,b+s*w,b-s*w),(b-s*w,b+s*w,c+s*w,c-s*w)]
        m=flatq(O,B*1.22,'brick',[[(0,0),(2*w,0),(2*w,rs),(0,rs)],[(0,.4),(2*w,.4),(2*w,.4+run),(0,.4+run)]]*n);R=[m]
        if (m.n[0]@(-fl))<0:R=[Mesh(m.v,m.t[:,::-1],m.c,uv=m.uv)];R[0]=tg(R[0],'brick')
        for t in(1,-1): # solid side wall, stepped off the ground
            a,b=p0+s*t*(w+.32)-fl*.35,p1+s*t*(w+.32)+fl*.1;q=.31;up=.85;c_=B*1.05;ln=np.linalg.norm((b-a)*[1,0,1]);A0,A1=a+V(0,up-.25,0),b+V(0,up,0);yb0=p0[1]-.02
            for sg in(1,-1):
                o=s*t*q*sg;k=12;Q=[];U=[]
                for e in range(k):
                    u0,u1=e/k,(e+1)/k;P0,P1=A0+(A1-A0)*u0+o,A0+(A1-A0)*u1+o;G0,G1=V(P0[0],yb0,P0[2]),V(P1[0],yb0,P1[2]);Q.append((G0,G1,P1,P0));U.append([(ln*u0,0),(ln*u1,0),(ln*u1,P1[1]-yb0),(ln*u0,P0[1]-yb0)])
                m_=flatq(Q,c_,'brick',U);m_=m_ if m_.n[0]@(s*t*sg)>0 else tg(Mesh(m_.v,m_.t[:,::-1],m_.c,uv=m_.uv),'brick');R.append(m_)
            R.append(pane(A0-s*q,A0+s*q,A1+s*q,A1-s*q,B*1.18,'brick',1.2,flip=np.cross(s,A1-A0)[1]<0));e0=V(A0[0],yb0,A0[2]);R.append(pane(e0-s*q,e0+s*q,A0+s*q,A0-s*q,B*1.08,'brick',1.2,flip=np.cross(s,V(0,1,0))@(-fl)<0))
        return R
    d0=L[0][1];M+=stair((0,0,d0+9.0),(0,5.7,d0-1.1),1.7,34);zt=d0-.73
    for s in(1,-1):M+=stair((s*13.4,0,d0+1.15),(s*2.6,5.7,d0+1.15),1.25,34,(0,0,1))
    M+=[block((-3.6,0,d0-1.2),(3.6,5.72,d0+2.75),B*1.05,'brick',1.2)]
    for s in(1,-1):
        for z in(d0+2.45,):M.append(block((s*3.2-.55,5.6,z-.55),(s*3.2+.55,7.0,z+.45),B*1.12,'brick',1.))
    M+=[bar((-3.6,8.35,d0+2.2),(3.6,8.35,d0+2.2),.9,.8,B*1.15,'brick',(0,1,0),.04)]+[block((s*2.75-.75,5.7,d0+1.75),(s*2.75+.75,8.1,d0+2.65),B*1.08,'brick',1.) for s in(1,-1)]
    M+=stair((0,5.72,L[1][1]+4.2),(0,9.72,L[1][1]-.7),1.25,22)+stair((0,9.72,L[2][1]+3.1),(0,12.9,L[2][1]-.6),1.1,18)
    # shrine: glazed-looking dark blue brick is prestige of a rich late city; here plain lime and bitumen black
    y=12.9;w,d,h=3.7,3.0,4.0;g=lin('#d5cbb4')
    for i,(a,b) in enumerate(ring4(-w,w,-d,d)):M.append(wall(a,b,y,y+h,g,'plaster',[(w,.8,y,y+2.7)] if i==0 else [],.5,seed=20+i))
    for i,(a,b) in enumerate(ring4(-w,w,-d,d)):
        A=V(a[0],0,a[1]);D_=unit(V(b[0],0,b[1])-A);N_=np.cross(D_,V(0,1,0));ln=math.dist(a,b);n=7 if i%2==0 else 5
        for k in range(n+1):
            s=ln*k/n
            if i==0 and abs(s-w)<1.1:continue
            p=A+D_*s+N_*.02;M.append(bar(p+V(0,y,0),p+V(0,y+h,0),.42,.30,g*1.02,'plaster',N_,.02))
        if lod<2:
            for k in range(int(ln/.75)+1):p=A+D_*min(ln,k*.75)+V(0,y+h,0);M.append(block(tuple(p-V(.20,0,.20)),tuple(p+V(.20,.55,.20)),g*1.04,'plaster',2))
    M.append(block((-w-.1,y+h-.5,-d-.1),(w+.1,y+h+.02,d+.1),lin('#8b5a42'),'brick',1.2));M.append(oakdoor((0,y,d-.35),1.5,2.65,0,lin('#7a5330'),lod,2))
    if lod<2:
        q=R_(3);M+=[jar((s*x,5.72,d0-1.8),1.0,TERRA,lod) for s in(-1,1) for x in(4.6,5.5)]
        for s in(1,-1):M+=[bar((s*2.35,y,d+.6),(s*2.35,y+6.2,d+.6),.16,.16,OLDOAK),tg(tube([(s*2.35,y+6.2,d+.6),(s*2.35,y+6.7,d+.6)],[.14,.02],lin('#b08a4a'),8),'plain')]
    return grime(bake(J(M),3.4,(22,14,8)[lod]),1.2,.3),Mesh()
def lean(m,rx,rz):return m.xf(trs((0,0,0),0,rx,rz))
def boulder(w,h,d,seed,lod,col=lin('#8f8b80')):
    """upright worked by hand and weather: slab with a soft skin"""
    res=(.21,.34,.62)[lod]*max(1,h/4);hh=np.array([w/2,h/2,d/2]);f=lambda G:(lambda q:(np.linalg.norm(np.maximum(np.abs(q*[1+.10*0,1,1])-hh*np.stack([1-.13*(q[:,1]/hh[1]+.2),0*q[:,1]+1,1-.10*(q[:,1]/hh[1])],1)+.16,0),axis=1)-.16+.10*fast(q*1.1+seed*3.1,1.,seed)+.045*fast(q*3.2+seed,1.,seed+1)))(G.reshape(-1,3)).reshape(G.shape[:-1]);v,t=isosurface(f,-hh-.25,hh+.25,res)[:2];m=Mesh(np.array(v)+[0,h/2,0],t,col);m.c=m.c*(1+.16*noise(m.v,1.2,seed)+.10*noise(m.v,4.,seed+1))[:,None];li=np.clip(noise(m.v+seed,1.6,seed+7)*1.6-.35,0,1);m.c=mix(m.c,lin('#a8a878'),li*.22);return tg(m,'crag')
def stone_circle(lod):
    """great ring of dressed uprights with lintels, five taller pairs inside, some fallen"""
    q=R_(12);M=[];R=9.6;n=18;gone={5,6,11,12,15};lint={0,1,2,3,7,8,9,13,16};up=[boulder(1.75,4.65,1.0,i,lod) for i in range(4)];ln=[boulder(3.4,.85,1.05,10+i,lod) for i in range(3)]
    for i in range(n):
        a=TAU*(i+.5)/n;x,z=R*math.sin(a),R*math.cos(a)
        if i not in gone:M.append(lean(up[i%4],q.normal(0,.022),q.normal(0,.022)).at(x,-.45,z,ry=a+q.choice([0,math.pi])))
        elif i in(5,12,15):M.append(up[i%4].xf(trs((0,0,0),0,math.pi/2*.97,0)).at(x*1.12,.45,z*1.12,ry=a+q.normal(0,.5)))
        if i in lint:b=TAU*(i+1)/n;M.append(ln[i%3].at(R*.985*math.sin(b),4.02,R*.985*math.cos(b),ry=b))
    big=[boulder(2.0,6.2,1.15,20+i,lod) for i in range(2)];bl=boulder(4.6,1.05,1.25,25,lod)
    for k,a in enumerate((math.pi,math.pi*.60,math.pi*1.40,math.pi*.24,math.pi*1.76)):
        c=V(4.7*math.sin(a),0,4.7*math.cos(a));t=V(math.cos(a),0,-math.sin(a));h=(6.4,5.9,5.9,5.4,5.4)[k]/5.9
        for s in(-1,1):
            if k==4 and s>0:M.append(big[0].xf(trs((0,0,0),0,math.pi/2,0)).at(*(c+t*2.6+V(0,.5,0)),ry=a+.4));continue
            M.append(lean(big[(k+s)%2],q.normal(0,.015),q.normal(0,.02)).at(*(c+t*s*1.35-V(0,.4,0)),ry=a,k=h))
        if k!=4:M.append(bl.at(*(c+V(0,5.62*h,0)),ry=a))
    M.append(boulder(4.4,.5,1.1,31,lod).at(0,-.12,-1.3));sm=[boulder(.7,1.7,.5,40+i,lod) for i in range(3)]
    for i in range(22):
        a=TAU*i/22+.1
        if i not in(4,9,17):M.append(lean(sm[i%3],q.normal(0,.07),q.normal(0,.07)).at(7.3*math.sin(a),-.1,7.3*math.cos(a),ry=a,k=q.uniform(.8,1.2)))
    return grime(bake(J(M),2.6,(24,14,8)[lod]),.8,.35),Mesh()
ages_new=dict(hanrei_hall=hanrei_hall,tigrane_temple=tigrane_temple,stone_circle=stone_circle)
ALLB=dict(ages_new)
