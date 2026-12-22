import sys;sys.argv=['x','/tmp/goods'];sys.path[:0]=['/home/claude/hwvis/tools/ui','/home/claude/hwvis/tools/visual']
from dock_icons import *
reset(2.45,.14);gr=mat('#7d5a20','#d0a551',(.55,.85),0,9,.5,.02,'#ecd090');tw=mat('#4a3018','#8a6238',(.6,.9),0,9,.5,.02,'#b58a58');P=[];W=[]
for a,L,z in((-.50,1.0,-.05),(.50,1.0,-.05),(0,1.12,.10)):
    t=np.linspace(0,1,9);an=a*(.35+.75*t);d=np.stack([np.sin(an),np.cos(an),0*t],1);o=np.array([a*.10,-1.02,z]);p=np.vstack([o,o+np.cumsum(d*L/9,0)]);P.append(tube(p,.045,(1,1,1),9,False));e=p[-1];D=d[-1];S_=np.array([D[1],-D[0],0]);r=-math.atan2(D[0],D[1])
    for k in range(5):
        w=(1.,1.08,1.05,.92,.75)[k]
        for s_ in(-1,1):
            b=blob((0,0,0),(.105*w,.185*w,.10*w),(1,1,1),16,12).xf(trs((0,0,0),0,0,r-s_*.42));b.v+=e+D*(.175*k-.12)+S_*s_*.125*w;P.append(b)
        b=blob((0,0,0),(.085*w,.16*w,.10),(1,1,1),14,10).xf(trs((0,0,0),0,0,r));b.v+=e+D*(.175*k-.05)+np.array([0,0,.07]);P.append(b)
    b=blob((0,0,0),(.075,.17,.075),(1,1,1),14,10).xf(trs((0,0,0),0,0,r));b.v+=e+D*.80;P.append(b)
for y in(-.80,-.74,-.68):
    q=np.linspace(0,2*math.pi,25);W.append(tube(np.stack([.17*np.cos(q),y+0*q,.03+.15*np.sin(q)],1),.034,(1,1,1),8,False))
put(join(P),gr);put(join(W),tw)
bpy.context.scene.render.filepath='/tmp/goods/food.png';bpy.ops.render.render(write_still=True)
