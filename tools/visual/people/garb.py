"""Clothes as separate pieces on the same body: robe, wrap, coat, cloak, drape, headcloth, caps, shawl, sandals. Dress = a list of pieces per people.
python3 garb.py <out.png> [front|back]"""
from folk import *
from scipy.spatial import ConvexHull
import os,sys;sys.path.append(os.path.join(os.path.dirname(os.path.abspath(__file__)),'..'))
from hwkit import *
from stone import sheet
NA=72;TH=np.linspace(0,2*math.pi,NA,endpoint=False);DD=np.stack([np.sin(TH),np.cos(TH)],1)
def legw(A,f):
    wt=np.zeros((len(A),len(CB)));sx=np.clip(A[:,0]/.14,-1,1)*.5+.5;leg=np.clip(f*1.35-.12,0,.97);wt[:,0]=1-leg;wt[:,CB.index('thighL')]=leg*sx;wt[:,CB.index('thighR')]=leg*(1-sx);return wt
class Garb(Person):
    def build(s):
        o=s.o
        if o.get('sandals'):o['bare']=1
        if o.get('style'):o['hair']=o['style']
        super().build();v=s.v
        if o.get('bare_top'):
            s.parts=[p for p in s.parts if p[0] is not s.tunic];U=[CB.index(x) for x in('chest','spine','hips','upperarmL','upperarmR','forearmL','forearmR')]
            f=[q for q in BF['body'] if np.bincount(CD[q]).argmax() in U and v[q].mean(0)[1]>s.by-.06];m=sub(v,f,s.skin);m.n=s.bn[m.src];m.c*=(1+.10*noise(m.v*[14,9,14],1.,3))[:,None];s.add(tg(m,'plain'))
        else:s.c_tunic()
        s.c_skirt()
        for k in('sandals','coat','cloak','drape','shawl','turban','cap','wraphead','sash','bangles'):
            if o.get(k):getattr(s,'g_'+k)(o[k])
    # --- colour laid into the weave
    def c_tunic(s):
        o=s.o;m=s.tunic
        if o.get('yoke'):
            ny=s.J['neck'][1];d=np.hypot(m.v[:,0],(ny-m.v[:,1])*.9);k=np.clip(1-np.abs(d-.115)/.016,0,1)*(m.v[:,2]>s.J['neck'][2]-.02);m.c[:]=mix(m.c,lin(o['yoke']),k)
        if o.get('cuff'):
            for sd in 'LR':
                a,b=s.J['forearm'+sd],s.J['hand'+sd];L=np.linalg.norm(b-a);t=((m.v-a)@(b-a))/L/L;e=s.o.get('sleeve',.55);k=np.clip(1-np.abs(t-e+.10)/.09,0,1)*(np.linalg.norm(m.v-(a+np.outer(t,b-a)),axis=1)<.12)*(t>.0);m.c[:]=mix(m.c,lin(o['cuff']),np.clip(k*2,0,1))
        if o.get('clavi'): # two upright bands from the shoulders
            k=(np.abs(np.abs(m.v[:,0])-.085)<.0105)*(m.v[:,1]>s.by-.1);m.c[:]=mix(m.c,lin(o['clavi']),k*.9)
    def c_skirt(s):
        o=s.o;sk=[p for p in s.parts if len(p[0].v)==21*NA]
        if not sk:return
        m=sk[0][0];f=np.concatenate([np.full(NA,i/19) for i in range(20)]+[np.ones(NA)]);a=np.tile(np.arange(NA),21)
        if o.get('clavi'):k=np.isin(a,[5,NA-5]);m.c[:]=mix(m.c,lin(o['clavi']),k*.85)
        if o.get('stripes'):
            for c,lo,hi in o['stripes']:m.c[:]=mix(m.c,lin(c),((f>=lo)&(f<=hi))*.88)
        if o.get('pleats'):m.c*=(1+.22*np.sin(a*math.pi/2))[:,None]
    def rows(s,ys,off,span=(0,2*math.pi),arms=False,n=NA):
        """rings that lie outside everything already worn"""
        AR=[CB.index(x) for x in('forearmL','forearmR','handL','handR')+(() if arms else('upperarmL','upperarmR'))];P=np.vstack([p[0].v[(p[1]/np.maximum(p[1].sum(1,keepdims=True),1e-6))[:,AR].sum(1)<.45] for p in s.parts if len(p[0].v)>200]);R=[];th=np.linspace(span[0],span[1],n)
        for y in ys:
            q=P[np.abs(P[:,1]-y)<.035];q=q if arms else q[np.abs(q[:,0])<.25*s.H/1.74];c=np.array([0,s.cz]);q=q[:,[0,2]]-c;an=np.arctan2(q[:,0],q[:,1]);rr=np.hypot(*q.T);r=np.array([max(rr[np.abs((an-t+math.pi)%(2*math.pi)-math.pi)<.14],default=np.nan) for t in th]);ok=~np.isnan(r);r=np.interp(np.arange(n),np.arange(n)[ok],r[ok]) if ok.any() else np.full(n,.16);R.append(r)
        return th,np.array(R)+off
    def g_sandals(s,c):
        c=lin(c)
        for sd in 'LR':
            p=s.v[np.unique(BF['body'])];p=p[(CD[np.unique(BF['body'])]==CB.index('foot'+sd))&(p[:,1]<.05)];q=p[:,[0,2]];h=q[ConvexHull(q).vertices];ce=h.mean(0);h=ce+(h-ce)*1.07;n=len(h);V=np.vstack([np.c_[h[:,0],np.full(n,-.002),h[:,1]],np.c_[h[:,0],np.full(n,.013),h[:,1]],[[ce[0],.013,ce[1]]]]);t=[]
            for i in range(n):j=(i+1)%n;t+=[(i,i+n,j),(j,i+n,j+n),(i+n,2*n,j+n)]
            m=Mesh(V,t,c)
            if m.n[-1][1]<0:m=Mesh(V,np.array(t)[:,::-1],c)
            s.add(tg(m,'hide'),'foot'+sd);z0,z1=q[:,1].min(),q[:,1].max();allp=s.v[np.unique(BF['body'])]
            for u,lift in((.76,.0),(.60,.0),(.46,.0)):
                z=z0+(z1-z0)*u;w=allp[(np.abs(allp[:,2]-z)<.014)&(np.abs(allp[:,0]-ce[0])<.075)&(allp[:,1]<.13)]
                if len(w)<6:continue
                cc=np.array([w[:,0].mean(),.01]);P=[]
                for a in np.linspace(-.15,math.pi+.15,15):d=np.array([math.cos(a),math.sin(a)]);r=((w[:,[0,1]]-cc)@d).max()+.006;P.append([cc[0]+d[0]*r,max(.004,cc[1]+d[1]*r),z+lift*math.sin(a)*.4])
                s.add(tg(tube(np.array(P),.0055,c*1.1,5,True,.6),'hide'),'foot'+sd)
    def g_coat(s,k):
        """long wool coat, open down the front, over the tunic"""
        o=s.o;s.wrapcloth(k,s.J['neck'][1]-.11,o.get('coat_hem',.40),.020,gap=.13,flare=.05,sleeves=True)
    def g_cloak(s,k):s.wrapcloth(k,s.J['neck'][1]-.085,s.o.get('cloak_hem',.20),.026,gap=.62,flare=.07,arms=True)
    def wrapcloth(s,k,y0,y1,off,gap,flare,arms=False,sleeves=False):
        c=lin(k['c']);e=lin(k.get('edge',k['c']));ys=np.linspace(y0,y1,26);n=96;th,R=s.rows(ys,off,(gap,2*math.pi-gap),arms,n)
        from scipy.ndimage import gaussian_filter
        R=gaussian_filter(R,(1.6,1.8));f=np.linspace(0,1,26);R=R-(off-.004)*np.clip(1-f/.22,0,1)[:,None]*(1 if sleeves else 0)
        if arms:R=np.maximum(R-(off-.012)*np.clip(1-f/.14,0,1)[:,None],(.205*np.abs(np.sin(th))**.7+.02)*s.H/1.74*np.clip(f[:,None]/.10,0,1))
        for i in range(1,26):R[i]=np.maximum(R[i],R[i-1]*(.994 if f[i]>.25 else .97))
        R=R+flare*f[:,None]*.6+(.020*np.sin(th*13+1.2*np.sin(3*f[:,None]))+.012*np.sin(th*21+2))*np.clip(f[:,None]*2-.15,0,1);VV=np.stack([R*np.sin(th),np.broadcast_to(ys[:,None],R.shape)+(.012*np.sin(th*5))*f[:,None],s.cz+R*np.cos(th)],-1)
        g=np.minimum(th-gap,2*math.pi-gap-th);col=np.broadcast_to(c,VV.shape).copy();col*=(1+.15*noise(VV*[7,4,7],1.,51))[...,None];edge=(g<.055)[None]|(f[:,None]>.955);col=np.where(edge[...,None],e,col);out=np.stack([np.sin(th),0*th,np.cos(th)],-1)
        A=np.concatenate([VV,VV-out*.008],0);
        m=sheet(VV,col,np.broadcast_to(out,VV.shape));inn=sheet(VV-out*.007,col*.45,-np.broadcast_to(out,VV.shape));m=join([m,inn]);w=np.vstack([legw(VV.reshape(-1,3),np.clip((s.by-VV[...,1].reshape(-1))/(s.by-s.hem+1e-6),0,1))*1.]*2);up=np.clip((m.v[:,1]-s.by)/(s.J['chest'][1]-s.by+.05),0,1);W_=np.zeros_like(w);W_[:,CB.index('chest')]=up;w=w*(1-up[:,None])+W_
        if arms:w[:,0]+=.0;leg=w[:,[CB.index('thighL'),CB.index('thighR')]].sum(1);w[:,CB.index('thighL')]*=.45;w[:,CB.index('thighR')]*=.45;w[:,0]+=leg*.55
        s.add(tg(m,'cloth'),w=w)
        if arms: # yoke over the shoulders
            T=BF['helper-tights'];ny=s.J['neck'][1];ce=lambda q:s.v[q].mean(0);ok=lambda q:np.bincount(CD[q]).argmax() in[2,3,5,8] and ny-.17<ce(q)[1]<ny+.02 and not(abs(ce(q)[0])<.05+.25*max(0,ny-ce(q)[1]) and ce(q)[2]>s.J['neck'][2]) and abs(ce(q)[0])<.225*s.H/1.74
            m=shell(s.v,[q for q in T if ok(q)],.040,6,c,.02,'cloth');m.c*=(1+.15*noise(m.v*7,1.,51))[:,None];s.add(m)
        if sleeves:
            T=BF['helper-tights'];U=[CB.index(x) for x in('upperarmL','upperarmR','forearmL','forearmR','chest')];ny=s.J['neck'][1]
            def ok(q):
                p=s.v[q].mean(0);d=np.bincount(CD[q]).argmax()
                if d not in U:return False
                if CB[d][:7]=='forearm':a=s.J[CB[d]];b=s.J['hand'+CB[d][-1]];return (p-a)@(b-a)/((b-a)@(b-a))<.86
                return not(CB[d]=='chest' and abs(p[0])<.028+.10*max(0,ny-p[1]) and p[2]>0) and p[1]<ny+.02 and (CB[d]!='chest' or p[1]>ny-.17)
            m=shell(s.v,[q for q in T if ok(q)],lambda q,n:.032+.006*noise(q*[16,7,16],1.,12),5,c,.014,'cloth');m.c*=(1+.15*noise(m.v*7,1.,51))[:,None]
            for sd in 'LR':a,b=s.J['forearm'+sd],s.J['hand'+sd];t=((m.v-a)@(b-a))/((b-a)@(b-a));k_=(t>.72)&(np.linalg.norm(m.v-(a+np.outer(t,b-a)),axis=1)<.11);m.c[k_]=e
            s.add(m)
    def g_drape(s,k):
        """length of cloth over the left shoulder, round the back and across the front to the hip"""
        c=lin(k['c']);e=lin(k.get('edge',k['c']));J=s.J;P=np.vstack([p[0].v for p in s.parts if len(p[0].v)>200]);P=P[np.abs(P[:,0])<.215*s.H/1.74];sh=J['neck']+[.115*s.H/1.74,-.01,-.01];hip=np.array([-.17*s.H/1.74,s.by-.02,s.cz]);n=70;w_=13;ax=unit(sh-hip);ce=(sh+hip)/2;V=np.zeros((n,w_,3))
        zf=np.array([0,0,1.]);ct=unit(np.cross(zf,ax))
        for i,a in enumerate(np.linspace(0,2*math.pi,n)):
            d=ax*math.cos(a)+zf*math.sin(a) # ring through shoulder and hip, front and back
            for j,u in enumerate(np.linspace(-1,1,w_)):
                wd=(.085 if k.get('wide',1)==1 else .085*k['wide'])*(1-.45*max(0,math.cos(a)))*u;cc=ce+ct*wd-[0,.02*abs(math.sin(a)),0];q=P-cc;t=q@d;pr=np.linalg.norm(q-np.outer(t,d),axis=1);h=t[(pr<.032)&(t>0)];V[i,j]=cc+d*((h.max() if len(h) else .15)+.012)
        from scipy.ndimage import gaussian_filter1d
        for ax_ in(0,1):V=gaussian_filter1d(V,1.7 if ax_==0 else 1.,axis=ax_,mode='wrap' if ax_==0 else 'nearest')
        V+=(.006*np.sin(np.linspace(-1,1,w_)*11+np.linspace(0,9,n)[:,None]))[...,None]*unit(V-ce);V[-1]=V[0];col=np.broadcast_to(c,V.shape).copy();col*=(1+.14*noise(V*9,1.,61))[...,None];col[:,[0,-1]]=e;col[:,[1,-2]]=mix(c,e,.7)
        N=unit(V-ce);m=join([sheet(V,col,N),sheet(V-N*.006,col*.4,-N)]);s.add(tg(m,'cloth'),w=s.near(m.v,('chest','spine','hips')))
        # end hanging down the back or front from the shoulder
        for sg,L in((1,k.get('tail',.36)),(-1,k.get('tail',.36)*1.25)):
            Q=[];xs=np.linspace(-.055,.055,7)
            near=P[(np.abs(P[:,0]-sh[0])<.03)&(P[:,1]<J['neck'][1]+.03)&(np.abs(P[:,2]-sh[2])<.09)];top=near[:,1].max()+.004
            for t in np.linspace(0,1,14):
                y=top-L*t;row=[]
                for x in xs:
                    p=P[(np.abs(P[:,1]-y)<.03)&(np.abs(P[:,0]-(sh[0]+x))<.03)];z=(p[:,2]*sg).max()*sg if len(p) else sh[2]+sg*.03;row.append([sh[0]+x*(.92+.45*t)-.01*t,y,z+sg*((.012+.007*math.sin(x*105+t*3))*min(1,t*4+.3))])
                Q.append(row)
            Q=np.array(Q);Q[1:,:,2]=gaussian_filter1d(Q[:,:,2],1.2,axis=0)[1:];Q[0,:,2]=sh[2]+sg*.004;cc=np.broadcast_to(c,Q.shape).copy();cc[-2:]=e;cc*=(1+.14*noise(Q*9,1.,63))[...,None];m=join([sheet(Q,cc,(0,.3,sg)),sheet(Q-[0,0,sg*.005],cc*.4,(0,0,-sg))]);s.add(tg(m,'cloth'),w=s.near(m.v,('chest','spine')))
    def posed(s,R=None):
        m=super().posed(R);g=(m.c@np.array([.3,.59,.11]))[:,None];k=np.isin(m.k,[hwkit.TAGS.index('cloth')])[:,None];m.c=np.where(k,g*np.array([1.05,1.,.92])+(m.c-g)*.62,m.c);return m
    def near(s,V,bones):
        bi=np.unique(BF['body']);u=[CB.index(b) for b in bones];d,i=cKDTree(s.v[bi]).query(V,k=8);q=1/(d+.02);w=(CW[bi[i]]*q[...,None]).sum(1);z=np.zeros_like(w);z[:,u]=w[:,u]+1e-4;return z
    def headrings(s,ys,off,n=48):
        P=np.vstack([p[0].v for p in s.parts]);P=P[P[:,1]>s.E[1]-.2];c=np.array([0,s.E[2]-.085]);O=[]
        for y in ys:
            q=P[(np.abs(P[:,1]-y)<.018)&(np.hypot(P[:,0],P[:,2]-c[1])<.16)];q=q[:,[0,2]]-c;an=np.arctan2(q[:,0],q[:,1]);rr=np.hypot(*q.T);t=np.linspace(0,2*math.pi,n,endpoint=False);r=np.array([np.percentile(rr[np.abs((an-a+math.pi)%(2*math.pi)-math.pi)<.22],96) if (np.abs((an-a+math.pi)%(2*math.pi)-math.pi)<.22).any() else np.nan for a in t]);ok=~np.isnan(r);r=np.interp(np.arange(n),np.arange(n)[ok],r[ok],period=n);O.append(r)
        from scipy.ndimage import gaussian_filter1d
        return t,gaussian_filter1d(np.array(O),2,axis=1,mode='wrap')+off,c
    def g_turban(s,k):
        c=lin(k['c']);fh=s.fh;y0=s.E[1]+fh*.42;M=[];tn=k.get('turns',5);t,R,ce=s.headrings([y0,y0+.03,y0+.055],.004)
        for i in range(tn):
            u=i/(tn-1);y=y0+.010+.058*u;r=(R[0]*(1-u)+R[2]*u)*(1-.10*u)+.012*math.sin(math.pi*(u*.8+.1));tl=.10*math.sin(i*2.1+.6);P=np.stack([ce[0]+r*np.sin(t),y+tl*r*np.sin(t+i*1.3)+.010*np.cos(t),ce[1]+r*np.cos(t)],1);P=np.vstack([P,P[:1]]);M.append(tube(P,.0165,c*(.84+.10*(i%3)),9,False,.75))
        top=np.array([0,y0+.062,ce[1]]);b=blob(top,(R[2].mean()*.92,.036,R[2].mean()*.98),c*.9,22,9);b.c*=(1+.2*np.sin(np.arctan2(b.v[:,0],b.v[:,2]-ce[1])*7+b.v[:,1]*120))[:,None];M.append(b);m=tg(join(M),'cloth');m.c*=(1+.12*noise(m.v*30,1.,71))[:,None]
        if k.get('stripe'):m.c[:]=mix(m.c,lin(k['stripe']),(np.sin(np.arctan2(m.v[:,0],m.v[:,2]-ce[1])*16)>.80)*.7)
        s.add(m,'head')
        if k.get('tail',1):
            L=k.get('len',.30);Q=[]
            P=np.vstack([p[0].v for p in s.parts]);
            for u in np.linspace(0,1,12):
                y=y0+.02-L*u;row=[]
                for x in np.linspace(-1,1,7):
                    xx=.03+x*(.035+.030*u);p=P[(np.abs(P[:,1]-y)<.025)&(np.abs(P[:,0]-xx)<.025)&(P[:,2]<ce[1]+.05)];z=p[:,2].min() if len(p) else ce[1]-.1;row.append([xx,y,z-.010-.005*math.sin(x*5+u*4)])
                Q.append(row)
            from scipy.ndimage import gaussian_filter1d
            Q=np.array(Q);Q[:,:,2]=gaussian_filter1d(Q[:,:,2],1.2,axis=0);m=join([sheet(Q,c*.95,(0,0,-1)),sheet(Q+[0,0,.005],c*.4,(0,0,1))]);f=np.clip((s.J['head'][1]+.03-m.v[:,1])/.10,0,1);w=np.zeros((len(m.v),len(CB)));w[:,4]=1-f*.8;w[:,2]=f*.8;s.add(tg(m,'cloth'),w=w)
    def g_cap(s,k):
        """round wool or cotton cap: band, flat or domed crown"""
        c=lin(k['c']);e=lin(k.get('band',k['c']));fh=s.fh;y0=s.E[1]+fh*k.get('low',.45);h=k.get('h',.062);ys=np.linspace(y0,y0+h*.9,4);t,R,ce=s.headrings(ys,.007);n=len(t);b=min(.034,h*.62);r0=R[0];rt=np.minimum(R[2],r0)*k.get('top',.97)
        prof=[(1.02,-.002,e),(1.055,.004,e),(1.055,b,e),(1.03,b+.003,e*.8),(1.,b+.004,c)]+([(.99,h,c),(.93,h+.008,c),(.5,h+.011,c),(.02,h+.010,c)] if k.get('flat',1) else [(.97,h*.75,c),(.80,h*1.05,c),(.5,h*1.28,c),(.02,h*1.38,c)]);V=[];C=[]
        for q,(f,y,cc) in enumerate(prof):u=min(1,max(0,y/h));r=(r0*(1-u)+rt*u)*f;V.append(np.stack([ce[0]+r*np.sin(t),y0+y+.012*np.cos(t)*(-1 if k.get('back',0) else 0)+0*t,ce[1]+r*np.cos(t)],1));C.append(np.broadcast_to(cc,(n,3)).copy())
        if k.get('pattern'):
            p=lin(k['pattern'])
            for q in(1,2):C[q]=np.where((np.arange(n)%4<2)[:,None]^(q==2),p,C[q])
            if not k.get('bandonly'):C[5]=np.where((np.arange(n)%6<2)[:,None],p,C[5])
        V=np.array(V);C=np.array(C);V=np.concatenate([V,V[:,:1]],1);C=np.concatenate([C,C[:,:1]],1);N=V-np.array([0,y0-.02,ce[1]]);m=sheet(V,C,N);m.c*=(1+.12*noise(m.v*32,1.,72))[:,None];s.add(tg(m,'cloth'),'head')
    def g_shawl(s,k):
        """cloth over the hair and shoulders, face open"""
        c=lin(k['c']);e=lin(k.get('edge',k['c']));v=s.v;E=s.E;fh=s.fh;ey,ez=E[1],E[2];P=np.vstack([p[0].v for p in s.parts]);ce=np.array([0,ez-.085]);n=60;ga=.80;th=np.linspace(ga,2*math.pi-ga,n);V=[];low=k.get('low',.34)
        ys=np.r_[np.linspace(s.H+.012,ey+fh*.45,7),np.linspace(ey+fh*.25,s.J['neck'][1]-low,20)]
        for i,y in enumerate(ys):
            if y>ey-fh*.9:cc=ce
            else:cc=np.array([0,mix(ce[1],s.cz,min(1,(ey-fh*.9-y)/.12))])
            q=P[(np.abs(P[:,1]-y)<.022)&(np.hypot(P[:,0],P[:,2]-cc[1])<(.15 if y>s.J['neck'][1]+.03 else .30))];q=q[:,[0,2]]-cc;an=np.arctan2(q[:,0],q[:,1]);rr=np.hypot(*q.T);up=y>ey+fh*.44;g=(ga*(.0 if up else 1.))*np.clip(1,0,1);g=ga if not up else ga*max(0,1-(y-(ey+fh*.44))/.02)*.6;tt=np.linspace(g,2*math.pi-g,n);r=np.array([max(rr[np.abs((an-t+math.pi)%(2*math.pi)-math.pi)<.20],default=.02) for t in tt]);r=np.maximum(r+.012,.012 if i==0 else .05);
            if i==0:r[:]=.015
            V.append(np.stack([cc[0]+r*np.sin(tt),np.full(n,y),cc[1]+r*np.cos(tt)],1))
        from scipy.ndimage import gaussian_filter
        V=np.array(V);R_=V.copy()
        for q in(0,2):V[1:,:,q]=gaussian_filter(R_[:,:,q],(1.1,1.4))[1:]
        fo=np.linspace(0,1,len(ys));out=unit(V-np.stack([np.zeros(len(ys)),ys-.03,np.full(len(ys),ce[1])],1)[:,None]);V+=out*(.007*np.sin(np.linspace(0,1,n)*60+3*np.sin(fo[:,None]*5))*np.clip(fo[:,None]*2-.3,0,1))[...,None];col=np.broadcast_to(c,V.shape).copy();col*=(1+.14*noise(V*9,1.,81))[...,None];col[7:,[0,1,-1,-2]]=e;col[-2:]=e
        if k.get('dots'):col[8:-3:3,2::5]=lin(k['dots'])
        m=join([sheet(V,col,out),sheet(V-out*.006,col*.4,-out)]);f=np.clip((s.J['head'][1]+.02-m.v[:,1])/.12,0,1);w=np.zeros((len(m.v),len(CB)));w[:,4]=1-f;w[:,2]=f;s.add(tg(m,'cloth'),w=w)
    def g_wraphead(s,k):s.g_turban({**k,'tail':0,'turns':4})
    def g_sash(s,k):
        c=lin(k['c']);h=k.get('h',.085);ys=np.linspace(s.by+h*.55,s.by-h*.45,7);th,R=s.rows(ys,.006,(0,2*math.pi),False,NA+1);R=np.maximum.accumulate(R,0)*0+R.max(0)[None]*.5+R*.5;R=np.minimum(R,np.r_[s.rr,s.rr[:1]][None]+.030+(.03 if s.o.get('coat') else 0));R+=.004*np.sin(np.arange(7)*2.6)[:,None];V=np.stack([R*np.sin(th),np.broadcast_to(ys[:,None],R.shape)+.006*np.sin(th*2),s.cz+R*np.cos(th)],-1);col=np.broadcast_to(c,V.shape).copy();col*=(1+.12*np.sin(np.arange(7)*2.6))[:,None,None]
        if k.get('edge'):col[[1,5]]=lin(k['edge'])
        s.add(tg(sheet(V,col,np.stack([np.sin(th),0*th,np.cos(th)],-1)[None].repeat(7,0)),'cloth'),'hips');z=V[3,0,2];x=.06;s.add(tg(join([tube([(x,s.by,z),(x+.012,s.by-.10,z+.018),(x+.004,s.by-.25,z+.030)],[.016,.020,.018],c*.95,7,True,.4),tube([(x-.01,s.by,z+.002),(x-.02,s.by-.08,z+.02),(x-.024,s.by-.19,z+.030)],[.015,.018,.016],c*.85,7,True,.4)]),'cloth'),'hips')
    def g_bangles(s,c):
        for sd in 'LR':
            a,b=s.J['forearm'+sd],s.J['hand'+sd];ax=unit(b-a);p=s.v[np.unique(BF['body'])];p=p[CD[np.unique(BF['body'])]==CB.index('forearm'+sd)]
            for u in(.86,.90,.94):
                o=a+(b-a)*u;q=p[np.abs((p-o)@ax)<.012]-o;r=np.linalg.norm(q-np.outer(q@ax,ax),axis=1).max()+.004 if len(q) else .032;e1=unit(np.cross(ax,[0,0,1]));e2=np.cross(ax,e1);t=np.linspace(0,2*math.pi,18);s.add(tg(tube(o+r*(np.outer(np.cos(t),e1)+np.outer(np.sin(t),e2)),.0034,lin(c),6,False),'plain'),'forearm'+sd)
EA={'caucasian':.75,'african':.15,'asian':.10};EH={'caucasian':.5,'asian':.5,'african':.0};EC={'caucasian':.15,'african':.80,'asian':.05}
def M_(**k):return Garb(**{**dict(sex='m',muscle='average',weight='average',mantle=0,beads=0,round=1,cloth='cloth',band=None),**k})
def F_(**k):return Garb(**{**dict(sex='f',mantle=0,round=1,cloth='cloth',band=None,legs='#6b5a45'),**k})
PEOPLES={
 'Marsh':(lambda:M_(seed=21,eth=EA,skin='#8f6343',hair='#1d1510',tunic='#a79b80',hem=.17,sleeve=.88,sandals='#5a4028',belt='#4a3828',cloak=dict(c='#54453a',edge='#8d7650'),cloak_hem=.24,turban=dict(c='#b9ae96',stripe='#4a4038'),style='short',beard=.8),
          lambda:F_(seed=22,eth=EA,skin='#96694a',hair='#1d1510',tunic='#6f5648',hem=.13,sleeve=.86,flare=1.5,cuff='#a88b58',yoke='#a88b58',sandals='#5a4028',shawl=dict(c='#3f3833',edge='#7d5a44'),bead='#6d8078')),
 'Canyon':(lambda:M_(seed=31,eth=EA,skin='#97694a',hair='#241a13',tunic='#b39b76',hem=.40,sleeve=.10,clavi='#74402f',sandals='#6a4a2e',drape=dict(c='#8a5540',edge='#c9b083',tail=.42),wraphead=dict(c='#b7a585'),style='short',beard=.6),
          lambda:F_(seed=32,eth=EA,skin='#a0714f',hair='#241a13',tunic='#a98f6c',hem=.10,sleeve=.30,flare=1.4,sandals='#6a4a2e',clavi='#5a3f36',drape=dict(c='#634a3f',edge='#b59a70',tail=.40),bead='#b0793a',bangles='#b08a4a')),
 'Highland':(lambda:M_(seed=41,eth=EH,skin='#9d7050',hair='#1c1511',tunic='#8f8570',hem=.55,sleeve=.9,legs='#6f6758',shoe='#4b3a2c',coat=dict(c='#756b5e',edge='#4b3a34'),coat_hem=.34,sash=dict(c='#7a4235',edge='#a88b58'),cap=dict(c='#7d766a',band='#6b3b32',pattern='#b3995f',bandonly=1,h=.070),style='short',beard=0),
          lambda:F_(seed=42,eth=EH,skin='#a87a58',hair='#1c1511',tunic='#5f4d44',hem=.12,sleeve=.88,flare=1.2,stripes=[('#96603f',.80,.84),('#b3995f',.86,.88),('#5a6450',.90,.94)],cuff='#96603f',sash=dict(c='#b0a68e'),drape=dict(c='#7f7364',edge='#7a4235',wide=1.25,tail=.34),cap=dict(c='#7d766a',band='#7a4235',pattern='#b3995f',bandonly=1,h=.062),bead='#a86a3a',bangles='#8f9294')),
 'Coral coast':(lambda:M_(seed=51,eth=EC,skin='#5f402c',hair='#120d0a',bare_top=1,tunic='#bdb196',hem=.26,flare=.7,stripes=[('#6b3d33',.08,.13),('#51504a',.80,.83),('#6b3d33',.86,.93)],sandals='#5a4028',belt='#6b3d33',drape=dict(c='#b5a98e',edge='#6b3d33',wide=.75,tail=.34),cap=dict(c='#c2b79d',band='#c2b79d',pattern='#6d5a46',h=.074),style='short',beard=0),
          lambda:F_(seed=52,eth=EC,skin='#6a4731',hair='#120d0a',tunic='#7a4338',hem=.13,sleeve=-.2,flare=1.0,vneck=.05,stripes=[('#b9a47c',.70,.73),('#40403c',.76,.88),('#b9a47c',.91,.94)],sandals='#5a4028',shawl=dict(c='#8d5a44',edge='#b9a47c',dots='#c4b48f',low=.26),bead='#c9bfa8',bangles='#b08a4a')),
}
if __name__=='__main__':
    import time,traceback;out=sys.argv[1];back=len(sys.argv)>2 and sys.argv[2]=='back';scene_reset(bg=('#b8c4cc',.80),ground=None,sun=4.2);g=box((-60,-.3,-60),(60,0,60),lin('#8d7a5c'));place_real(tg(g,'earth'),TX,'g');import bpy;bpy.data.lights['sun'].color=(1,.94,.86);i=0
    for n,(a,b) in PEOPLES.items():
        for k,f in enumerate((a,b)):
            t=time.time()
            try:p=f();m=p.posed(STAND if k==0 else {**STAND,'thighL':rot(X,-6)});print(n,k,len(m.t),round(time.time()-t,1),flush=True);place_real(m,TX,'p',trs((-3.10+i*.86+(.13 if i%2==0 else -.05),0,0),(.28 if k==0 else -.22)+(math.pi if back else 0)))
            except Exception as e:print(n,k,repr(e),[(x.lineno,x.name) for x in traceback.extract_tb(e.__traceback__)][-3:])
            i+=1
    shot(out,(0,1.35,11.2),(0,.88,0),(2200,760),56,40)
