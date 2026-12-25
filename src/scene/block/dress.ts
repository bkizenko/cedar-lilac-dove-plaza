/** WHAT A BLOCK PERSON WEARS: the outfits of the shared rig (peopleGear.ts) as sets of blocks. Nothing here decides dress; it only hangs blocks on joints. */
import {RIG_BONES,rigOutfit,type BodyClass,type RigOutfit,type RigPart,type RigSlot} from '../characterRig';
import type {PeopleWorld} from '../characterRigLayer';
import type {UnitLike} from '../characterAnim';
import {hashSeed,rotatePoint,type LodTier} from '../buildingParts';
import {individualFor,roleOf} from '../peopleLook';
import {carryLoadParts} from '../carryLoads';
import type {CarryChoice} from '../carryStyles';
import {BUILD} from '../human/skeleton';
import {sexOf,type Outfit} from '../human/wardrobe';
import type {BlockCrowd,BlockSet} from './parts';
import {SIZE,jointOf} from './frame';

/** Length of these legs against those of the poses: how far a step carries. */
export const BLOCK_STEP=(SIZE.hip-SIZE.ankle)/.856;
export type BlockDress={/** cut for the saddle */seat?:boolean;outfit:RigOutfit;tier:LodTier;sets:BlockSet;/** what the shared layer asks of any outfit */stub:Outfit;/** not yet their own: ask again next frame */late?:boolean};
const none=[[],[],[],[]] as const,tints=new Uint8Array(0);
const STUB={man:{pieces:none,tints,build:BUILD.man,female:0,hat:false} as Outfit,woman:{pieces:none,tints,build:BUILD.man,female:1,hat:false} as Outfit};
const live=(p:RigPart,t:LodTier)=>p.lod>=t&&(p.onlyFrom??0)<=t;
/** Highest and lowest point of a block. */
function extent(p:RigPart):[number,number]{if(!p.rot)return [p.pos[1],p.pos[1]+p.size[1]];let a=9,b=-9;const x=p.size[0]/2,z=(p.shape==='cylinder'?p.size[0]:p.size[2])/2;for(const X of [-x,x])for(const Y of [0,p.size[1]])for(const Z of [-z,z]){const y=rotatePoint([X,Y,Z],p.rot)[1]+p.pos[1];a=Math.min(a,y);b=Math.max(b,y);}return [a,b];}
export class BlockDresser{
 private crowd:BlockCrowd;private outfits=new Map<string,{o:RigOutfit;sets:(BlockSet|undefined)[];woman:boolean}>();private loads=new Map<string,BlockSet>();private spent=0;private like=new Map<string,BlockDress>();
 constructor(crowd:BlockCrowd){this.crowd=crowd;}
 /** A new frame: a few milliseconds for cutting clothes. Whoever comes later wears their old dress, or a neighbour's, for a frame or two. */
 begin(){this.spent=0;}
 get epoch(){return this.crowd.epoch;}
 /** Far people keep the head and the feet of the middle distance: by cap, hair and shoes they are still told apart. */
 private build(bones:Partial<Record<typeof RIG_BONES[number],readonly RigPart[]>>,colors:Record<RigSlot,string>,tier:LodTier,seat=false):BlockSet{
  const ids:number[]=[];for(const b of RIG_BONES)for(const q of bones[b]??[]){let p=q;if(seat&&(b==='hips'||b==='spine')){const [a,z]=extent(p);if(b==='hips'?a<.4:a<.36){if(!(b==='spine'&&z>.6))continue;const cut=(z-.47)/(z-a);p={...p,pos:[p.pos[0],p.pos[1]+(z-a)*(1-cut),p.pos[2]],size:[p.size[0],p.size[1]*cut,p.size[2]]};}}
   if(live(p,(b==='head'||b[0]==='l'?Math.min(1,tier):tier) as LodTier)&&p.shape!=='mesh'){const [a,z]=extent(p);ids.push(this.crowd.part(p,jointOf(b,a,z),p.col??colors[p.slot],tier===0));}}
  // in the saddle the cloth lies over each thigh instead of hanging through the horse
  if(seat)for(const s of [-1,1]){const j=jointOf(s>0?'legR':'legL',.32,.48);ids.push(this.crowd.part({shape:'box',size:[.15,.2,.19],pos:[s*.083,.3,0],lod:2,mat:'cloth',taper:[1.05,.95],slot:'garment'} as unknown as RigPart,j,colors.garment,tier===0),this.crowd.part({shape:'box',size:[.158,.025,.198],pos:[s*.083,.29,0],lod:2,mat:'cloth',slot:'trim'} as unknown as RigPart,j,colors.trim,tier===0));}
  if(seat)ids.push(this.crowd.part({shape:'box',size:[.32,.13,.25],pos:[0,.43,0],lod:2,mat:'cloth',slot:'garment'} as unknown as RigPart,jointOf('hips',.43,.56),colors.garment,tier===0));
  return this.crowd.set(ids);
 }
 dress(u:UnitLike,cls:BodyClass,w:PeopleWorld,tier:LodTier,old:BlockDress|null=null,seat=false):BlockDress{
  const kin=u.type+cls+u.team+tier+(seat?'s':''),near=old??this.like.get(kin);if(this.spent>4&&near&&near.sets.epoch===this.crowd.epoch&&!!near.seat===seat)return {...near,late:true};const t=performance.now(),d=this.cut(u,cls,w,tier,seat);this.spent+=performance.now()-t;this.like.set(kin,d);return d;
 }
 private cut(u:UnitLike,cls:BodyClass,w:PeopleWorld,tier:LodTier,seat:boolean):BlockDress{
  const gear=w.gearOf(u),id=w.identity(u.team),g=gear.garment,look=id.look,sex=sexOf(u as {id:number;sex?:string}),woman=sex==='woman',role=look?(w.roleOf?w.roleOf(u):roleOf({type:u.type,bodyClass:cls})):undefined;
  const key=[look?u.id:hashSeed(u.id,'v')%4,u.type,cls,u.team,g&&g.condition>0?g.item+Math.round(Math.min(1,g.condition)*4):'-',gear.fine??'-',gear.armor&&gear.armor.condition>0?gear.armor.kind:'-',gear.helmet?.kind??'-',gear.shield?.kind??'-',w.season,w.era,id.culture.key,role,look?.id,sex,id.teamColor,id.affiliation??'-',id.uniform??''].join('|');
  let e=this.outfits.get(key);if(!e){
   let ind=look?individualFor(look,id.culture.key,u.id,cls):undefined;
   if(ind&&woman&&cls!=='child')ind={...ind,beard:'none',hair:ind.hair==='crop'||ind.hair==='shaved'||ind.hair==='crest'||ind.hair==='topknot'?(['bun','long','braids'] as const)[u.id%3]:ind.hair,build:+(ind.build*.96).toFixed(3)};
   const o=rigOutfit({type:u.type as never,bodyClass:cls,seed:u.id%4,gear,culture:id.culture,season:w.season,era:w.era,teamColor:id.teamColor,affiliation:id.affiliation,woman,...(id.uniform?{uniform:id.uniform}:{}),...(look?{look,individual:ind,role,unitId:u.id}:{})});
   if(this.outfits.size>2500)this.outfits.clear();e={o,sets:[],woman};this.outfits.set(key,e);}
  const k=tier+(seat?3:0);let s=e.sets[k];if(!s||s.epoch!==this.crowd.epoch)s=e.sets[k]=this.build(e.o.bones,e.o.colors,tier,seat);
  return {seat,outfit:e.o,tier,sets:s,stub:woman?STUB.woman:STUB.man};
 }
 /** The same dress after the table was emptied. */
 again(d:BlockDress):BlockSet{return d.sets.epoch===this.crowd.epoch?d.sets:d.sets=this.build(d.outfit.bones,d.outfit.colors,d.tier,d.seat);}
 load(c:CarryChoice,tier:LodTier):BlockSet{
  const base=`load|${c.style}|${c.kind}|${c.pieces}|${Math.round(c.variety*6)}|${Math.round(c.load*4)}`,key=base+tier;let s=this.loads.get(key);
  if(!s||s.epoch!==this.crowd.epoch){s=this.build(carryLoadParts(c,hashSeed(base)),{} as Record<RigSlot,string>,tier);this.loads.set(key,s);}return s;
 }
}
