"""UI art from the same models: building portraits, lashed-log panel frame, minimap. python3 ui_art.py <texdir> <outdir> portraits|frame"""
import sys
from scene_real import *
OUT=sys.argv[2];os.makedirs(OUT,exist_ok=True)
def ortho(path,eye,look,scale,res,samples,clear=True):
    from mathutils import Vector
    s=bpy.context.scene;s.render.film_transparent=clear;s.render.image_settings.color_mode='RGBA' if clear else 'RGB';c=bpy.data.cameras.new('c');c.type='ORTHO';c.ortho_scale=scale;o=bpy.data.objects.new('c',c);s.collection.objects.link(o);e=Vector((eye[0],-eye[2],eye[1]));t=Vector((look[0],-look[2],look[1]));o.location=e;o.rotation_euler=(t-e).to_track_quat('-Z','Y').to_euler();s.camera=o;s.render.resolution_x,s.render.resolution_y=res;s.cycles.samples=samples;s.render.filepath=path;bpy.ops.render.render(write_still=True)
def light(exp=.35):
    s=scene_reset(bg=('#c3cbd0',1.1),ground=None,sun=5.6);sun=bpy.data.objects['sun'];sun.rotation_euler=(math.radians(50),0,math.radians(-46));sun.data.color=(1,.88,.72);s.view_settings.exposure=exp;s.view_settings.look='AgX - Medium High Contrast';return s
if sys.argv[3]=='portraits':
    for k in ('round_hut','hide_tent','brush_hut','bone_hut','raised_store','meat_rack','hide_rack','toolmaking_spot','tanning_yard','flint_mine','skull_pole','campfire','grave'):
        light();a,b=ALL[k](0);ms=[m.xf(trs(ry=.5)) for m in(a,b) if len(m.t)]
        for m in ms:place_real(m,TEX,'p')
        v=np.vstack([m.v for m in ms]);lo,hi=v.min(0),v.max(0);c=(lo+hi)/2;e=np.array([0,.50,1.]);e/=np.linalg.norm(e);R=np.array([1,0,0]);Up=np.cross(e,R);q=v-c;span=max(np.ptp(q@R),np.ptp(q@Up))*1.06;c=c+Up*((q@Up).max()+(q@Up).min())/2+R*((q@R).max()+(q@R).min())/2;ortho(f'{OUT}/{k}.png',c+e*20,c,span,(320,320),40)
else:
    light(.1);q=np.random.default_rng(4);W=mix(lin('#4a3b2e'),lin('#6a5848'),.4);r=.052;L=1.0
    for s_ in(-1,1):
        place_real(log((-L-.09,0,s_*L),(L+.09,.0,s_*L),r,W,q,14,16,.97,lin('#a08a68'),bend=.004),TEX,'f');place_real(log((s_*L,.035,-L-.09),(s_*L,.035,L+.09),r,W*1.08,q,14,16,.97,lin('#a08a68'),bend=.004),TEX,'f')
    rp=lin('#a8916a')
    for x in(-1,1):
        for z in(-1,1):
            for o in(-.036,-.012,.012,.036):
                for d in(1,-1):
                    t=np.linspace(-1,1,9);p=np.stack([x*L+t*.075+o,.02+.098*np.sqrt(np.clip(1-(t*.92)**2,0,1)),z*L+d*t*.075-d*o],1);place_real(tube(p,.0125,rp*q.uniform(.75,1.15),7),TEX,'r')
    ortho(f'{OUT}/frame.png',(0,10,.001),(0,0,0),2.34,(720,720),64)
