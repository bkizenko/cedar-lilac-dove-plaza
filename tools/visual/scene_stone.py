import sys
from stone import *
def put(k,x,z,ry=0,lod=0):
    a,b=ALL[k](lod)
    if len(a.t):place(a,k,trs((x,0,z),ry=ry))
    if len(b.t):place(b,k+'f',trs((x,0,z),ry=ry),foliage=True)
def ground(spots,R=16,n=200,c='#7a694d'):
    """one mesh: grass blending into trodden earth around the spots"""
    x=np.linspace(-R,R,n);X,Z=np.meshgrid(x,x*.8-2,indexing='ij');A=np.stack([X,0*X-.004,Z],-1);w=np.zeros_like(X);nz=noise(A,.9,3)*.45+noise(A,2.6,5)*.25
    for a,b,r in spots:w=np.maximum(w,np.clip((1.05-np.hypot(X-a,Z-b)/r+nz*.35)*2.6,0,1))
    g=mix(lin(GROUND),lin('#7f7b4a'),.5+.5*noise(A,.35,8))*(1+.12*noise(A,3.1,2))[...,None];e=lin(c)*(1+.16*noise(A,1.7,6)+.08*noise(A,7,1))[...,None];place(sheet(A,g*(1-w[...,None])+e*w[...,None],(0,1,0)),'ground2')
GROUND='#6d7044'
def grass(n,R,avoid,seed=4):
    q=np.random.default_rng(seed);B=[]
    for _ in range(n):
        x,z=q.uniform(-R,R),q.uniform(-R*.8,R*.55)
        if any((x-a)**2+(z-b)**2<(r*.93)**2 for a,b,r in avoid):continue
        for _ in range(5):
            y=q.uniform(0,TAU);d=np.array([math.cos(y),0,math.sin(y)])*q.uniform(.03,.10);h=q.uniform(.10,.26);p=np.array([x,0,z])+q.normal(0,.05,3)*[1,0,1];B.append(facing(ribbon([p,p+d*.4+[0,h*.6,0],p+d+[0,h,0]],[.022,.016,0],mix(lin('#5d6a35'),lin('#a39a58'),q.random()**1.5)),np.array([.25,.9,.35])))
    place(join(B),'grass',foliage=True)
if __name__=='__main__':
    scene_reset(bg=('#cfd9dd',1.0),ground=None if sys.argv[1] in('camp','village') else GROUND,sun=5.2);m=sys.argv[1]
    if m=='camp':
        spots=[(-5.6,-1.2,3.2),(0,-3.6,3.2),(5.4,-2.2,3.3),(0,.9,3.6),(-3.9,3.0,2.4),(4.2,2.6,2.6),(-8.6,-4.6,2.5)]
        ground(spots)
        put('hide_tent',-5.6,-1.6,.55);put('brush_hut',-.2,-4.4,.05);put('bone_hut',5.6,-2.7,-.5);put('campfire',.1,.9);put('meat_rack',-4.0,3.0,.35);put('hide_rack',2.2,-1.5,-.45);put('toolmaking_spot',4.3,2.7,-.55);put('skull_pole',-2.6,-2.2,.25);put('storage_tent',-8.9,-5.0,.6)
        grass(2600,12,spots);shot('/tmp/s_camp.png',(-.4,6.2,13.0),(0,.35,-.9),(1700,950),36,44)
    elif m=='village':
        spots=[(-5.2,-1.6,3.8),(5.0,-2.6,3.0),(0,2.4,3.0),(5.4,2.9,3.0),(-1.0,-5.6,3.0),(-6.0,3.7,2.2),(.4,-1.6,3.2)]
        ground(spots)
        put('round_hut',-5.0,-2.0,.45);put('raised_store',4.9,-2.6,-.4);put('tanning_yard',5.4,2.9,-.25);put('fish_rack',-.6,1.9,.15);put('grave',-6.2,3.9,.3);put('flint_mine',.3,-6.0,.2)
        grass(2600,12,spots);shot('/tmp/s_village.png',(-.2,6.8,14.2),(0,.5,-.9),(1700,950),36,44)
    else:
        put(m,0,0,.45);shot(f'/tmp/s_{m}.png',(0,2.6,7.4),(0,1.15,0),(900,700),42,32)
