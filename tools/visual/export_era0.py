"""python3 export_era0.py <outdir>: Old Stone Age camp pieces as game files, three detail levels"""
import sys,json,os
sys.path[:0]=['people','/home/claude/mh','.']
import folk
from era0 import *
out=sys.argv[1];man={};os.makedirs(out,exist_ok=True);S=hwkit.TAGS.index('suede');Hd=hwkit.TAGS.index('hide')
for k,fn in ERA0.items():
    L=[fn(i) for i in range(3)]
    for p in L:
        for x in p:
            if len(x.t):x.n=unit(x.n);x.k=np.where(x.k==Hd,S,x.k)
    tr,dr=write_glb_tex(f'{out}/{k}.glb',k,L,'../textures',{'front':'+Z','units':'metres'});man[k]={'triangles':tr,'draws':dr,'size':[round(float(v),1) for v in np.ptp(L[0][0].v,0)]};print(k,tr,dr,man[k]['size'],os.path.getsize(f'{out}/{k}.glb')//1024,'KB')
json.dump(man,open(f'{out}/manifest.json','w'),indent=1)
