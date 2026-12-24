"""python3 build_animals.py [asset id ...]   ->  assets/visual/animals/<id>.glb"""
from animals import *
from PIL import Image
OUT=os.path.abspath(HERE+'/../../assets/visual/animals');TMP=os.environ.get('HW_TMP','/tmp')
SETS=[(s,x,y,c) for s in('cattle','goat','sheep') for x,y,c in(('f',0,'a'),('m',0,'b'),('f',1,'a'))]
def aid(s,x,y,c):return f"{s}_{'young' if y else 'female' if x=='f' else 'male'}_{c}"
def run(s,x,y,c):
    n=aid(s,x,y,c);S=1024 if y else 2048 if s=='cattle' else 1536;tx=dict(size=S,base=f'{TMP}/{n}_b.png',normal=f'{TMP}/{n}_n.png');l,b,lift=build(s,x,bool(y),c,hires=(4500 if y else 9000),tex=tx,targets=(0,2400,620,130))
    j={}
    for k,q in(('base',88),('normal',90)):j[k]=f'{TMP}/{n}_{k}.jpg';Image.open(tx[k]).resize((1024,1024) if S>1024 else (S,S),Image.LANCZOS).save(j[k],quality=q,subsampling=0)
    lods=[[(l[0],3),(l[0].gloss,2)]]+[[(m,0)] for m in l[1:]];t=write_glb(f'{OUT}/{n}.glb',n,lods,dict(id=n,species=s,forward='+X',unit='metre',lodDistances=[0,14,40,110]),b,lift,textures=j);print(n,t,round(os.path.getsize(f'{OUT}/{n}.glb')/1024),'KB',flush=True)
if __name__=='__main__':
    for q in SETS:
        if len(sys.argv)<2 or aid(*q) in sys.argv[1:]:run(*q)
