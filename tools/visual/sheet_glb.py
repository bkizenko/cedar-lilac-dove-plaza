"""contact sheets rendered from the exported files themselves"""
from hwkit import *
import bpy
from mathutils import Matrix
def load(path,M,lod=0):
    pre=set(bpy.data.objects);bpy.ops.import_scene.gltf(filepath=path);new=[o for o in bpy.data.objects if o not in pre];root=[o for o in new if o.name.split('.')[0]==os.path.basename(path)[:-4]][0]
    bpy.context.view_layer.update()
    for o in new:
        if o.type=='MESH' and '_LOD' in o.name and not o.name.split('.')[0].endswith(f'_LOD{lod}'):o.hide_render=True
        if o.type=='MESH' and o.name.startswith('Icosphere'):o.hide_render=True
    C=Matrix(((1,0,0,0),(0,0,-1,0),(0,1,0,0),(0,0,0,1)));root.matrix_world=C@Matrix(M.tolist())@C.inverted()@root.matrix_world;return new
if __name__=='__main__':
    A=os.path.abspath(os.path.dirname(os.path.abspath(__file__))+'/../../assets/visual/animals/');mode=sys.argv[1];scene_reset(bg=('#c3cfd2',.85),ground='#4d5a30',sun=4.6)
    if mode=='compare':
        for n,x,z in(('cattle_female_a',-1.75,0),('goat_male_b',.12,.35),('sheep_female_a',1.45,.35)):load(f'{A}/{n}.glb',trs((x,0,z),ry=-.55))
        shot('/tmp/s_after.png',(.0,1.75,8.3),(-.15,.60,0),(1700,720),62,40)
    elif mode=='before':
        cur=json.load(open('/home/claude/vis/cur.json'))
        for s,x,z in(('cattle',-1.75,0),('goat',.12,.35),('sheep',1.45,.35)):k=cur[s];place(Mesh(np.array(k['v']).reshape(-1,3)-[0,k['feet'],0],np.array(k['t']),np.array(k['c']).reshape(-1,3),np.array(k['n']).reshape(-1,3)),M=trs((x,0,z),ry=-.55))
        shot('/tmp/s_before.png',(.0,1.75,8.3),(-.15,.60,0),(1700,720),62,40)
    elif mode=='family':
        x=-4.6
        for s,w in(('cattle',2.2),('goat',1.3),('sheep',1.25)):
            for v,k in(('female_a',1),('male_b',1),('young_a',.5)):x+=w*k/2;load(f'{A}/{s}_{v}.glb',trs((x,0,0 if s=='cattle' else .5),ry=-.75));x+=w*k/2-.12
        shot('/tmp/s_family.png',(0,3.2,15.5),(.1,.55,0),(2000,560),54,40)
    elif mode=='lod':
        for i in range(4):load(f'{A}/goat_male_b.glb',trs((-1.95+1.3*i,0,0),ry=-.5),i)
        shot('/tmp/s_lod.png',(0,1.3,7.4),(0,.45,0),(1700,520),50,32)
