"""Write the later-age buildings as game files with three detail levels. python3 export_ages.py <outdir>"""
import sys,json,bpy
from ages5 import *
import ages,ages2
B={**ages.ALLB,**ages2.ALLB};out=sys.argv[1];man={}
for k,fn in B.items():
    L=[fn(i) for i in range(3)]
    for m,f in L:
        for x in(m,f):
            if len(x.t):x.n=unit(x.n)
    tr,dr=write_glb_tex(f'{out}/{k}.glb',k,L,'../textures',{'front':'+Z','units':'metres'});man[k]={'triangles':tr,'draws':dr,'size':[round(float(v),1) for v in np.ptp(L[0][0].v,0)]};print(k,tr,dr,man[k]['size'],flush=True)
json.dump(man,open(f'{out}/manifest.json','w'),indent=1)
