"""Look at one building with a person for scale. python3 scene_ages.py <texdir> <out> <name> [yaw dist height lens]"""
import sys,time
sys.path[:0]=['/home/claude/mh']
from ages import *
import importlib,ages
try:
    import ages2;ages.ALLB.update(ages2.ALLB);import ages5;ages.ALLB.update(ages5.ALLB)
except ImportError:pass
import bpy
def stage(sun=4.4,bg=('#b4c2cc',.85),az=38,el=48):
    s=scene_reset(bg=bg,ground=None,sun=sun);l=bpy.data.lights['sun'];l.color=(1,.90,.76);bpy.data.objects['sun'].rotation_euler=(math.radians(90-el),0,math.radians(az));return s
def ground(R=60,seed=3,dirt=None):
    n=360;x=np.linspace(-1,1,n);x=R*(.35*x+.65*x**3);X,Z=np.meshgrid(x,x,indexing='ij');A=np.stack([X,0*X,Z],-1);A[...,1]=.10*noise(A,.12,2)*np.clip((np.hypot(X,Z)-14)/14,0,1);d=np.clip(1.25-np.hypot(X,Z)/(dirt or 15)+.40*noise(A,.35,4)+.22*noise(A,1.2,5),0,1);g=sheet(A,mix(lin('#7f7c5e'),lin('#6d6a50'),np.clip(noise(A,.2,8)*.5+.5,0,1)),(0,1,0));e=sheet(A+[0,.004,0],lin('#94805f'),(0,1,0));k=d.reshape(-1);f=k[g.t].mean(1)>.5;q=np.random.default_rng(seed)
    a=Mesh(g.v,g.t[~f],g.c,g.n);b=Mesh(e.v,e.t[f],e.c*(1+.14*noise(e.v,.8,9))[:,None],e.n);place_real(tg(a,'grass'),TEX,'g');place_real(tg(b,'earth'),TEX,'g')
if __name__=='__main__':
    TEX=sys.argv[1];out=sys.argv[2];nm=sys.argv[3];yaw,dist,h,lens=[float(v) for v in(sys.argv[4:8] or(34,34,9,50))];t=time.time();m,f=ages.ALLB[nm](0);print(nm,'tris',len(m.t)+len(f.t),'size',np.ptp(m.v,0).round(1),round(time.time()-t,1),'s',flush=True)
    stage();bpy.context.scene.view_settings.look='AgX - Medium High Contrast';ground();place_real(m,TEX,'b')
    if len(f.t):place_real(f,TEX,'f')
    import folk
    z=m.v[:,2].max()+1.2;P=folk.man(mantle=0,seed=7);W=folk.woman()
    for p,x,zz,r in((P,-1.8,z,.5),(W,2.6,z+.9,-2.4)):place_real(p.posed(folk.STAND if x<0 else folk.WALK()),'/home/claude/mh/tex','p',trs((x,0,zz),r))
    y=m.v[:,1].max();a=math.radians(yaw);shot(out,(dist*math.sin(a),h,dist*math.cos(a)),(0,y*.42,0),(1400,900),lens,44)
