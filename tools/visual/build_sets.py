"""Writes assets/visual/{stone-age,farm}/*.glb and assets/visual/manifest.json. python3 build_sets.py"""
from stone import *
import farm
OUT=os.path.join(os.path.dirname(os.path.abspath(__file__)),'../../assets/visual')
ID={'hide_tent':'hut, first age','storage_tent':'warehouse, first age','brush_hut':'hut variant, first age','bone_hut':'hut variant, cold regions','round_hut':'hut, Neolithic','raised_store':'warehouse, Neolithic granary','meat_rack':'dryrack, holding meat','fish_rack':'dryrack, holding fish','hide_rack':'tanner, first age','toolmaking_spot':'workshop, first age','tanning_yard':'tanner, Neolithic','flint_mine':'new: flint mine','skull_pole':'new: monument','grave':'new: burial ground','campfire':'hearth, first age'}
FARM={'pen_post':lambda l:(farm.post(l),Mesh()),'pen_rails_2m':lambda l:(farm.rails('rail',l),Mesh()),'pen_wattle_2m':lambda l:(farm.rails('wattle',l),Mesh()),'pen_gate_closed':lambda l:(farm.gate(l),Mesh()),'pen_gate_open':lambda l:(farm.gate(l,True),Mesh()),'pen_trough':lambda l:(farm.trough(l),Mesh()),'pen_hayrack':farm.hayrack,'pen_bedding':farm.bedding,'pen_shelter':farm.byre,
 **{f'apple_{s}':(lambda l,s=s:farm.orchard('apple',s,l)) for s in('bare','leaf','blossom','fruit')},'olive_leaf':lambda l:farm.orchard('olive','leaf',l),'olive_fruit':lambda l:farm.orchard('olive','fruit',l),**{f'vine_{s}':(lambda l,s=s:farm.vine(s,l)) for s in('bare','leaf','fruit')},
 **{f'{k}_{s}':(lambda l,k=k,s=s:(Mesh(),farm.legume(s,l) if k=='legume' else farm.flax(s,l) if k=='flax' else farm.cereal(k,s,l))) for k in('wheat','barley','legume','flax') for s in farm.STAGES}}
if __name__=='__main__':
    man=[]
    for sub,S in(('stone-age',ALL),('farm',FARM)):
        for k,f in S.items():
            L=[f(l) for l in(0,1,2)];v=np.vstack([m.v for m in L[0]]);tr,dc=write_glb_tex(f'{OUT}/{sub}/{k}.glb',k,L,'../textures');assert np.isfinite(v).all(),k
            man.append({'id':k,'file':f'{sub}/{k}.glb','triangles':tr,'materials':dc,'sizeMetres':[round(float(x),2) for x in v.max(0)-v.min(0)],'use':ID.get(k,'farm and pen kit')});print(k,tr,man[-1]['sizeMetres'],os.path.getsize(f'{OUT}/{sub}/{k}.glb')//1024,'KB')
    json.dump({'units':'metres, +Y up, ground origin, entrance faces +Z','materials':'HW_wood, HW_thatch, HW_hide, HW_daub, HW_rock, HW_earth, HW_grass use ../textures; HW_plain and HW_leaf use vertex colour only','assets':man},open(f'{OUT}/manifest.json','w'),indent=1)
