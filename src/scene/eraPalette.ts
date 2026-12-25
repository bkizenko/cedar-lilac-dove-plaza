/** ERA-TRUE LOOK in the scene (DESIGN-PRINCIPLES rule 5): a society is drawn only with the pigments and forms it has earned
 *  (src/game/palette: data in pigments.ts). Pure: no three.js, no Game. Two entry points, both no-ops without an allowance:
 *   - `earnSkin(skin, allow)`: the society's CivSkin with unearned colours pulled to earths (walls, roof, trim, accent, cloth, garb)
 *     and unearned forms swapped for simple ones (vault and dome roofs, vaulted halls, arched gates). The silhouette grammar stays.
 *   - `restrictSpec(spec, allow, mark)`: the last filter on ANY generated building (skinned or plain Village): every material it uses is
 *     checked, dome roofs become conical thatch, and a people with no dye marks its banners with painted soot bands instead of hue.
 *  Interface colours (minimap, selection rings, flags in panels) are not paint and never pass through here. */
import {HALL_OF_ROOF} from './civSkinData';
import type {CivSkin} from './civSkin';
import type {CivMaterials,RoofForm} from './civStyles';
import type {BuildingSpec,Part} from './buildingParts';
import {CARVED_PALETTES,getCarvedPalette,type CarvedMaterialId} from './carvedPalette';
import {earnedHex,mayBuild,shownPigments,pigmentRow,type PaletteAllowance} from '../game/palette/rules';
import type {PigmentUse} from '../game/palette/pigments';

/** Roof forms that are a vault or a dome, and the simple roof each falls back to. */
export const UNEARNED_ROOF:Partial<Record<RoofForm,{needs:'vault'|'dome';use:RoofForm}>>={
 vault:{needs:'vault',use:'flatParapet'},chhatri:{needs:'dome',use:'palmGable'},feltDome:{needs:'dome',use:'conicalThatch'},
};
/** Materials that are not people-made colour: living plants, water, fire, bare iron, shadow. Never repainted. */
const NATURAL=new Set(['foliage','foliageDark','trunk','water','fire','moss','iron','recess']);
const slotOf=(mat:string)=>mat.replace(/^.*[.:]/,'');
/** How a part material takes colour: dyed cloth, paint (everything else people make), or null for natural materials and living turf. */
export function useOfMaterial(mat:string,course?:string):PigmentUse|null{
 if(NATURAL.has(mat)||course==='turf')return null;
 const slot=slotOf(mat);if(slot==='ground'||slot==='dark')return null;
 return /^cloth/i.test(slot)?'cloth':'paint';
}
const SLOTS=['wall','wall2','roof','trim','accent','cloth'] as const;
const skinMemo=new Map<string,CivSkin>();
/** The skin as this society can really build and paint it now. Returns the same object when nothing changes. */
export function earnSkin<T extends CivSkin|null|undefined>(skin:T,allow:PaletteAllowance|undefined):T{
 if(!skin||!allow)return skin;
 const k=skin.id+'|'+(skin.palette?SLOTS.map(s=>skin.palette![s].hex).join(''):'')+skin.garb.body+skin.garb.trim+skin.roof+'|'+allow.key,hit=skinMemo.get(k);if(hit)return hit as T;
 let changed=false;const out:CivSkin={...skin};
 if(skin.palette){
  const pal={...skin.palette} as CivMaterials;
  for(const s of SLOTS){const sw=pal[s],use=useOfMaterial(s,sw.course);if(!use)continue;const hex=earnedHex(sw.hex,use,allow);if(hex!==sw.hex){pal[s]={...sw,hex};changed=true;}}
  if(changed)out.palette=pal;
 }
 const body=earnedHex(skin.garb.body,'cloth',allow),trim=earnedHex(skin.garb.trim,'cloth',allow);
 if(body!==skin.garb.body||trim!==skin.garb.trim){out.garb={...skin.garb,body,trim};changed=true;}
 const swap=UNEARNED_ROOF[skin.roof];
 if(swap&&!mayBuild(allow,swap.needs)){out.roof=swap.use;changed=true;if(skin.forms)out.forms={...skin.forms,hall:HALL_OF_ROOF[swap.use]};}
 const f=out.forms;
 if(f){
  const hall=f.hall==='vault'&&!mayBuild(allow,'vault')?'terrace':f.hall,gate=f.gate==='arch'&&!mayBuild(allow,'trueArch')?'lintel':f.gate;
  if(hall!==f.hall||gate!==f.gate){out.forms={...f,hall,gate};changed=true;}
 }
 const res=changed?out:skin;if(skinMemo.size>400)skinMemo.clear();skinMemo.set(k,res);return res as T;
}

/** A dome ROOF: a large ball sitting on walls. Clay ovens and kilns (small, low) and finial balls are not architecture and stay. */
export const DOME_RULE={minSpan:2.4,minBase:1.15} as const;
export const isDomeRoof=(p:Part)=>p.shape==='sphere'&&p.lod>=1&&Math.min(p.size[0],p.size[2])>=DOME_RULE.minSpan&&p.pos[1]>=DOME_RULE.minBase&&!NATURAL.has(p.mat);
/** The conical roof that stands in for a dome: same span with an eave, rafters to a point. Walls keep their material; a dome made of the wall takes the roof's. */
function coneFor(p:Part):Part{
 const [w,h,d]=p.size,slot=slotOf(p.mat),mat=(slot==='wall'||slot==='wall2'?p.mat.slice(0,p.mat.length-slot.length)+'roof':p.mat==='plaster'||p.mat==='woodMid'||p.mat==='stone'?'thatch':p.mat) as Part['mat'];
 return {...p,shape:'cone',mat,size:[w*1.18,Math.max(h*.72,Math.min(w,d)*.55),d*1.18],pos:[p.pos[0],p.pos[1]+h*.4,p.pos[2]],sides:Math.max(8,p.sides??10)};
}
export const SOOT_MAT='era:soot';
/** Painted soot bands across a banner cloth: one to three, from the village's mark, so undyed banners still tell peoples apart. Near-only parts. */
function bannerBands(p:Part,mark:number):Part[]{
 if(p.rot||p.anim)return [];
 const [w,h,d]=p.size,thin=d<=w,n=1+Math.abs(mark)%3,out:Part[]=[];
 for(let i=0;i<n;i++)out.push({shape:'box',mat:SOOT_MAT as Part['mat'],size:thin?[w*1.02,Math.min(.08,h*.09),d+.012]:[w+.012,Math.min(.08,h*.09),d*1.02],pos:[p.pos[0],p.pos[1]+h*(i+1)/(n+1),p.pos[2]],lod:0});
 return out;
}
const isBannerCloth=(p:Part,use:PigmentUse|null)=>use==='cloth'&&p.shape==='box'&&Math.min(p.size[0],p.size[2])<.1&&p.size[1]>.6;
export const wearsDye=(allow:PaletteAllowance)=>shownPigments(allow).some(p=>p.uses.includes('cloth'));
/** The material table of a building as its society can really colour it now. */
export function earnTable<T extends Record<string,{hex:string;course?:string}>>(table:T,allow:PaletteAllowance):T{
 return Object.fromEntries(Object.entries(table).map(([k,v])=>{const use=useOfMaterial(k,v.course),hex=use?earnedHex(v.hex,use,allow):v.hex;return [k,hex===v.hex?v:{...v,hex}];})) as T;
}
/** Last filter on a generated building. `mark` is the village's small integer mark (team or heraldry) for the banner bands. */
export function restrictSpec(spec:BuildingSpec,allow:PaletteAllowance|undefined,mark=0):BuildingSpec{
 if(!allow)return spec;
 const base=CARVED_PALETTES[getCarvedPalette()],table:NonNullable<BuildingSpec['materials']>={...(spec.materials??{})},noDye=!shownPigments(allow).some(p=>p.uses.includes('cloth'));
 let changed=false;const seen=new Set<string>(),parts:Part[]=[],extra:Part[]=[];
 const dome=mayBuild(allow,'dome');
 for(const p0 of spec.parts){
  const p=!dome&&isDomeRoof(p0)?coneFor(p0):p0;if(p!==p0)changed=true;
  parts.push(p);
  const own=table[p.mat],use=useOfMaterial(p.mat,own?.course);
  if(!seen.has(p.mat)){
   seen.add(p.mat);
   const sw=own??base[p.mat as CarvedMaterialId];
   if(sw&&use){const hex=earnedHex(sw.hex,use,allow);if(hex!==sw.hex){table[p.mat]={...sw,hex};changed=true;}}
  }
  if(noDye&&isBannerCloth(p,use))extra.push(...bannerBands(p,mark));
 }
 if(extra.length){table[SOOT_MAT]={hex:pigmentRow('charcoal').hex,roughness:.95,grain:0};changed=true;}
 return changed?{...spec,parts:extra.length?[...parts,...extra]:parts,materials:table}:spec;
}

type LookLike={id:string;dyes:{cloth:string[];under:string;trim:string;accent:string};mark:{colour:string}};
const lookMemo=new Map<string,LookLike>();
/** A people's dress colours as it can really dye them now: cloth, underlayer, trim, accent and body paint. The earned look carries its own id so cached outfits rebuild. */
export function earnLook<T extends LookLike>(look:T,allow:PaletteAllowance|undefined):T{
 if(!allow)return look;
 const k=look.id+'|'+allow.key,hit=lookMemo.get(k);if(hit)return hit as T;
 const c=(h:string)=>earnedHex(h,'cloth',allow),dyes={cloth:look.dyes.cloth.map(c),under:c(look.dyes.under),trim:c(look.dyes.trim),accent:c(look.dyes.accent)},colour=c(look.mark.colour);
 const same=colour===look.mark.colour&&dyes.under===look.dyes.under&&dyes.trim===look.dyes.trim&&dyes.accent===look.dyes.accent&&dyes.cloth.every((h,i)=>h===look.dyes.cloth[i]);
 const out=same?look:{...look,id:look.id+'~e:'+allow.key,dyes,mark:{...look.mark,colour}};
 if(lookMemo.size>400)lookMemo.clear();lookMemo.set(k,out);return out;
}
