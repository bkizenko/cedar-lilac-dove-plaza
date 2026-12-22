"""python3 export_beasts.py <outdir>: wild animals as game files, three detail levels. No skeleton yet."""
import sys,json,os
from beasts import *
out=sys.argv[1];man={};os.makedirs(out,exist_ok=True)
for k,fn in BEASTS.items():
    L=[fn(i) for i in range(3)]
    for p in L:
        for x in p:
            if len(x.t):x.n=unit(x.n)
    tr,dr=write_glb_tex(f'{out}/{k}.glb',k,L,'../textures',{'front':'+X','units':'metres'});man[k]={'triangles':tr,'draws':dr,'size':[round(float(v),2) for v in np.ptp(L[0][0].v,0)]};print(k,tr,dr,man[k]['size'],os.path.getsize(f'{out}/{k}.glb')//1024,'KB',flush=True)
json.dump(man,open(f'{out}/manifest.json','w'),indent=1)
