/** three.js adapter for the shared character rig (ASTRA-13/ASTRA-12). Every bone variant is ONE shared geometry drawn as an
 * InstancedMesh, so cost scales with draws per distinct outfit, not people: near and mid tier pose seven bones plus the held items
 * per person on the CPU (instance matrices, no skinning); far tier is one merged static silhouette per outfit. The old merged
 * unit meshes are untouched and remain the archived LEGACY people set; `PeopleLayer` is only a drawing replacement and the
 * world keeps the legacy meshes as invisible picking proxies, so selection and hover behave exactly as before. */
import * as THREE from 'three';
import {ensureInstanceCapacity} from './instanceCapacity';
import {heldItemMesh,heldKey,itemEraForAge,conditionBucket,CONDITION_BUCKET_MID} from './itemRegistry';
import {meshGeometry,itemMaterial} from './itemGeometry';
import {personTierAt} from '../game/detailLevel';
import {RIG_BONES,RIG_PIVOTS,bodyClassFor,boneMatrices,farParts,itemParts,mul,newBoneMatrices,composeEuler,rigMeshData,rigOutfit,type BodyClass,type ItemId,type RigGear,type RigOutfit,type RigPart,type RigSlot,type RigBone} from './characterRig';
import {DeathTracker,newAnimState,stepAnimator,CORPSE_RULES,type AnimContext,type AnimState,type UnitLike} from './characterAnim';
import {lifePose} from './peopleLife';
import {NEUTRAL_POSE,poseAtTier,type Pose} from './animationClips';
import {hashSeed} from './buildingParts';
import {SEASONS,type Culture,type Season} from './cultureGrammar';
import type {LodTier} from './buildingParts';
import {individualFor,lodIndividual,roleOf,type Individual,type PeopleLook,type Role} from './peopleLook';
import {carryStyleFor,quantizeChoice,type CarryChoice} from './carryStyles';
import {carryLoadParts} from './carryLoads';
import {sexOf} from '../game/couples';
import {WORK_PROPS,type WorkProp} from './workMotions';

export type PeopleSet='human'|'rig'|'rig0'|'legacy';
export const PEOPLE_RULES={maxVariants:900,startCapacity:16,maxBodies:900,/** meshes unused for this many frames are kept; geometry is tiny */shadowTier:1,/** set true to switch off the people-v2 procedural life layer (breathing, sway, gestures) */noLife:false as boolean} as const;
/** Who a team's people are: the culture that dresses them. The simulation has no civ per tribe yet, so the world adapter supplies this. */
export type PeopleIdentity={culture:Culture;teamColor:string;affiliation?:string;/** one colour for the whole dress */uniform?:string;/** people v2: the society's PeopleLook; absent = the first rig's look */look?:PeopleLook};
/** Everything the layer reads from the game, so the layer is testable without the simulation. */
export type PeopleWorld={time:number;/** a world without air: everybody wears a suit */airless?:boolean;/** age of a people: 0 Stone, 1 Bronze, 2 Iron... */ageOf?(team:number):number;/** in the saddle: seat above the ground and ahead of the unit's place, metres; the horse's step 0..1 */mountOf?(u:UnitLike):{y:number;z:number;phase:number}|null;/** aboard a ship: how far from the unit's own point he is drawn (the one at the helm is reckoned amidships), whether he sits at an oar, and whether she is under way */aboardOf?(u:UnitLike):{x:number;y:number;z:number;row:boolean;go:boolean;/** where in the stroke the oars are, 0 to 1 */stroke?:number;/** pace over the deck */walk?:number;/** what he does at his post */does?:string}|null;/** a picture from close by: no help for the eye */closeUp?:boolean;/** game speed multiplier (1, 2, 4, 8): animation cycles are paced in real seconds, not sim seconds */timeScale?:number;season:Season;era:number;identity(team:number):PeopleIdentity;
 /** real gear: garment, armor asset, optional helmet/shield */gearOf(u:UnitLike):RigGear;
 projectFor(u:UnitLike):AnimContext['project'];workClipOf?(u:UnitLike):AnimContext['workClip'];farmFor(u:UnitLike):AnimContext['farm'];fireLitNear(u:UnitLike):boolean;loadOf(u:UnitLike):number;
 /** the real state of what this unit holds: the item era (0 flint .. 4 steel) and its condition 0..1 when the game knows them (farm tool wear, shield wear); absent = from the age */heldOf?(u:UnitLike,item:ItemId):{era?:number;condition?:number}|null;
 aliveIds():ReadonlySet<number>;visible(x:number,z:number):boolean;/** role from real unit state (peopleLook.roleOf); absent = derived from type and age class */roleOf?(u:UnitLike):Role};
type Variant={mesh:THREE.InstancedMesh;count:number;lastUsed:number;retired?:boolean};
const linear=(c:Float32Array)=>{const o=new Float32Array(c.length),k=new THREE.Color();for(let i=0;i<c.length;i+=3){k.setRGB(c[i],c[i+1],c[i+2],THREE.SRGBColorSpace);o[i]=k.r;o[i+1]=k.g;o[i+2]=k.b;}return o;};
function toGeometry(parts:readonly RigPart[],pivot:readonly number[],colors:Record<RigSlot,string>,tier:LodTier){
 const d=rigMeshData(parts,pivot,colors,tier),g=new THREE.BufferGeometry();
 g.setAttribute('position',new THREE.BufferAttribute(d.positions,3));g.setAttribute('normal',new THREE.BufferAttribute(d.normals,3));g.setAttribute('color',new THREE.BufferAttribute(linear(d.colors),3));
 g.computeBoundingSphere();if(g.boundingSphere)g.boundingSphere.radius=Math.max(g.boundingSphere.radius,1.5);return g;
}
/** Clips in which a person wears what they carry; at work (chop, till, build...) the hands and shoulders are busy. */
const CARRY_WORN=new Set<string>(['carry','idle','walk','run','row']);
const hash=(s:string)=>(hashSeed(s)>>>0).toString(36);
/** Items v2: a held item's detailed procedural model (society, era, shield kind), or null to fall back to the first rig's parts. */
const heldItemGeometry=(item:ItemId,o:RigOutfit,era:number,tier:LodTier,condition?:number)=>{const m=heldItemMesh(item,{skin:o.look?.id,era,lod:tier===0?0:2,shieldKind:o.rendered.shield,condition});if(!m)return null;const g=meshGeometry(m);if(g.boundingSphere)g.boundingSphere.radius=Math.max(g.boundingSphere.radius,1.5);return g;};
/** A stable signature of one bone's parts and the colours they use, so identical bones of different outfits share one draw. */
const SIGS=new WeakMap<RigOutfit,Map<string,string>>();
const FAR_SIGS=new WeakMap<RigOutfit,string>();
function boneSignature(parts:readonly RigPart[],colors:Record<RigSlot,string>,tier:LodTier){
 const live=parts.filter(p=>p.lod>=tier&&(p.onlyFrom??0)<=tier);return hash(live.map(p=>[p.shape,p.size.join(','),p.pos.join(','),(p.rot??[]).join(','),p.sides??'',p.slot,p.col??colors[p.slot]].join(':')).join('|'));
}
type Pending={bone:RigBone|'far'|ItemId;tier:LodTier;key:string;build:()=>THREE.BufferGeometry};
const NO_TURN=[0,0,0],WHITE=new THREE.Color(1,1,1);
const _u=new Array(16).fill(0),_w=new Array(16).fill(0),_wn=new Array(16).fill(0);
export class CharacterRigLayer{
 private scene:THREE.Scene;private root=new THREE.Group();private material:THREE.MeshStandardMaterial;private variants=new Map<string,Variant>();private outfits=new Map<string,RigOutfit>();
 private states=new Map<number,AnimState>();private matrices=newBoneMatrices();private tint=new THREE.Color();private disposed=false;readonly deaths=new DeathTracker();
 private shadows=false;private camera=new THREE.Vector3();private world:PeopleWorld|null=null;private frame=0;
 stats={people:0,corpses:0,variants:0,draws:0,triangles:0,tiers:[0,0,0] as number[],fallbacks:0};
 constructor(scene:THREE.Scene){
  this.scene=scene;this.root.name='people-rig';scene.add(this.root);
  this.material=new THREE.MeshStandardMaterial({vertexColors:true,color:0xffffff,roughness:.9,metalness:0,side:THREE.FrontSide});
 }
 /** people nearer than this (3-D metres) may use the near tier; the adapter lowers it when more than DETAIL_RULES.maxNearPeople are inside the near radius */
 nearLimit=Infinity;
 midLimit=Infinity;
 beginFrame(world:PeopleWorld,camera:THREE.Vector3,quality:'low'|'med'|'high',shadows:boolean){
  this.world=world;this.camera.copy(camera);this.shadows=shadows&&quality!=='low';this.frame++;
  for(const v of this.variants.values()){v.count=0;}
  this.stats={people:0,corpses:0,variants:0,draws:0,triangles:0,tiers:[0,0,0],fallbacks:0};
  const alive=world.aliveIds();const died=this.deaths.sweep(alive,world.time);void died;
  if(this.states.size>PEOPLE_RULES.maxBodies*2){for(const [id,s] of this.states)if(world.time-s.seen>30)this.states.delete(id);}
 }
 private limbs=new WeakMap<RigOutfit,(Variant|undefined)[][]>();
 private inds=new Map<number,{key:string;ind:Individual}>();
 /** This person's Individual (pure function of society key, unit id and class; cached per unit). */
 private individual(u:UnitLike,cls:BodyClass,look:PeopleLook,ckey:string):Individual{
  const woman=sexOf(u as {id:number;sex?:'f'|'m'})==='f',key=ckey+'|'+cls+(woman?'|f':'');let e=this.inds.get(u.id);if(!e||e.key!==key){e={key,ind:woman?{...individualFor(look,ckey,u.id,cls),beard:'none'}:individualFor(look,ckey,u.id,cls)};this.inds.set(u.id,e);if(this.inds.size>PEOPLE_RULES.maxBodies*3){for(const k of this.inds.keys()){if(!this.states.has(k))this.inds.delete(k);if(this.inds.size<=PEOPLE_RULES.maxBodies*2)break;}}}
  return e.ind;
 }
 /** What each person wore when last looked at closely. Dress is described afresh several times a second, not every frame; a change of people, body, trade or distance shows at once. */
 private dressed=new Map<number,{until:number;tier:LodTier;cls:BodyClass;type:unknown;team:number;garment:unknown;season:unknown;era:unknown;outfit:RigOutfit}>();
 private outfitFor(u:UnitLike,cls:BodyClass,w:PeopleWorld,tier:LodTier=0):RigOutfit{
  const garment=(u as {garment?:unknown}).garment,old=this.dressed.get(u.id);
  if(old&&this.frame<old.until&&old.tier===tier&&old.cls===cls&&old.type===u.type&&old.team===u.team&&old.garment===garment&&old.season===w.season&&old.era===w.era)return old.outfit;
  const outfit=this.dress(u,cls,w,tier);
  if(this.dressed.size>PEOPLE_RULES.maxBodies*3)this.dressed.clear();
  this.dressed.set(u.id,{until:this.frame+8+u.id%8,tier,cls,type:u.type,team:u.team,garment,season:w.season,era:w.era,outfit});return outfit;
 }
 private dress(u:UnitLike,cls:BodyClass,w:PeopleWorld,tier:LodTier=0):RigOutfit{
  const era=w.ageOf?.(u.team)??w.era,woman=sexOf(u as {id:number;sex?:'f'|'m'})==='f',gear=w.gearOf(u),id=w.identity(u.team),g=gear.garment,variant=hashSeed(u.id,'v')%4,look=id.look;
  let role:Role|undefined,ind:Individual|undefined,use:Individual|undefined;
  if(look){role=w.roleOf?w.roleOf(u):roleOf({type:u.type,bodyClass:cls});ind=this.individual(u,cls,look,id.culture.key);use=tier===0?ind:lodIndividual(look,cls,ind,tier as 1|2);}
  const gq=g&&g.condition>0?g.item+Math.round(Math.min(1,g.condition)*4):'-';
  const key=[u.type,cls,u.team,gq,gear.fine??'-',gear.armor&&gear.armor.condition>0?gear.armor.kind:'-',gear.helmet?.kind??'-',gear.shield?.kind??'-',w.season,era,woman,id.culture.key,look?role+'|'+look.id+'|'+(tier===0?'n':'c'):variant,use?[use.skinTone,use.hairColour,use.hair,use.beard,use.jewel.join('+'),use.mark?.pattern??'-',use.patches,use.variant,use.hand].join(','):'-',id.teamColor,id.affiliation??'-'].join('|');
  let o=this.outfits.get(key);if(!o){
   o=rigOutfit({type:u.type as never,bodyClass:cls,seed:u.id%4,gear,culture:id.culture,season:w.season,era,woman,teamColor:id.teamColor,affiliation:id.affiliation,...(id.uniform?{uniform:id.uniform}:{}),...(look?{look,individual:use,role,unitId:u.id}:{})});
   if(this.outfits.size>1500)this.outfits.clear();this.outfits.set(key,o);
  }
  return o;
 }
 /** Bone signatures are pure per outfit and tier: computed once, not every frame. */
 private sigOf(o:RigOutfit,tier:LodTier,b:RigBone,parts:readonly RigPart[]){let m=SIGS.get(o);if(!m){m=new Map();SIGS.set(o,m);}const k=tier+b;let s=m.get(k);if(s===undefined){s=boneSignature(parts,o.colors,tier);m.set(k,s);}return s;}
 private variant(key:string,make:()=>THREE.BufferGeometry,soft=false):Variant|null{
  let v=this.variants.get(key);if(v)return v;
  if(this.variants.size>=PEOPLE_RULES.maxVariants){
   // Retire only an unused draw. Anything already written this frame stays pinned,
   // so gear/season/LOD changes cannot erase a currently visible person.
   let oldestKey:string|undefined,oldest:Variant|undefined;
   for(const [k,candidate]of this.variants)if(candidate.count===0&&(!oldest||candidate.lastUsed<oldest.lastUsed)){oldestKey=k;oldest=candidate;}
   if(oldest&&oldestKey!==undefined){oldest.retired=true;this.root.remove(oldest.mesh);oldest.mesh.geometry.dispose();oldest.mesh.dispose();this.variants.delete(oldestKey);}
   else{if(!soft)this.stats.fallbacks++;return null;}
  }
  const geo=make(),mesh=new THREE.InstancedMesh(geo,geo.getAttribute('aTex')?itemMaterial():this.material,PEOPLE_RULES.startCapacity);mesh.count=0;mesh.frustumCulled=false;mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  mesh.instanceColor=new THREE.InstancedBufferAttribute(new Float32Array(PEOPLE_RULES.startCapacity*3),3);mesh.instanceColor.setUsage(THREE.DynamicDrawUsage);mesh.name='people:'+key;mesh.receiveShadow=true;
  this.root.add(mesh);v={mesh,count:0,lastUsed:this.frame};this.variants.set(key,v);return v;
 }
 private push(v:Variant,m:ArrayLike<number>,c:THREE.Color){
  if(v.count>=v.mesh.instanceMatrix.count){v.mesh=ensureInstanceCapacity(this.scene,v.mesh,v.count+1);this.root.add(v.mesh);}
  v.mesh.instanceMatrix.array.set(m as number[],v.count*16);const ic=v.mesh.instanceColor!.array as Float32Array;ic[v.count*3]=c.r;ic[v.count*3+1]=c.g;ic[v.count*3+2]=c.b;v.count++;v.lastUsed=this.frame;
 }
 private carries=new Map<number,{key:string;c:CarryChoice}>();
 /** The load this person carries on foot and how (carryStyles): from the real cargo kind and amount, the society and the unit id. Cached per unit. */
 private carryOf(u:UnitLike,w:PeopleWorld,society:string,onFoot:boolean):CarryChoice|null{
  const planting=!!u.plantingWork,kind=planting?'food':u.carryType;
  if(!onFoot||!kind||!(planting||(u.carry??0)>0)){this.carries.delete(u.id);return null;}
  const load=planting?.2:Math.max(.08,w.loadOf(u)),key=society+'|'+kind+'|'+Math.round(load*10);let e=this.carries.get(u.id);
  if(!e||e.key!==key){e={key,c:carryStyleFor({society,kind,load,seed:u.id})};this.carries.set(u.id,e);if(this.carries.size>PEOPLE_RULES.maxBodies*3){for(const k of this.carries.keys()){if(!this.states.has(k))this.carries.delete(k);if(this.carries.size<=PEOPLE_RULES.maxBodies*2)break;}}}
  return e.c;
 }
 /** Draw a carried load on the bones that carry it (spine for back, shoulder and yoke loads, head for head loads); geometry is shared between people with the same style, cargo, fill bucket and variety. */
 private drawLoad(c:CarryChoice,tier:LodTier,outfit:RigOutfit,col:THREE.Color){
  const q=quantizeChoice(c),base=`load|${q.style}|${q.kind}|${q.pieces}|${Math.round(q.variety*6)}|${Math.round(q.load*4)}`;let parts:ReturnType<typeof carryLoadParts>|null=null;
  for(const b of RIG_BONES){
   const key=`${base}|t${tier}|${b}`;let v=this.variants.get(key);
   if(!v){
    parts??=carryLoadParts(q,hashSeed(base));const list=parts[b];if(!list||!list.some(p=>p.lod>=tier))continue;
    v=this.variant(key,()=>toGeometry(list,RIG_PIVOTS[b],outfit.colors,tier),true)??undefined;if(!v)continue;
   }
   mul(_w,_u,this.matrices[b]);this.push(v,_w,col);
  }
 }

 /** Draw one person (or a corpse when `pose` is given). `scale` is the legacy body scale so the rig matches the old size. Returns false if not drawn. */
 write(u:UnitLike,scale:readonly [number,number,number],bob:number,brightness:number,tintHue:number,override?:{pose:Pose;sink:number;outfit?:RigOutfit;cls?:BodyClass;/** held items to show with a review pose (render sheets) */items?:{itemR?:ItemId;itemL?:ItemId};/** a carried load to show with a review pose */carry?:CarryChoice}){
  const w=this.world;if(this.disposed||!w)return false;
  const cls=override?.cls??bodyClassFor(u,w.time);
  const dx=u.x-this.camera.x,dz=u.z-this.camera.z,dy=u.y-this.camera.y,dist3=Math.hypot(dx,dy,dz),raw=dist3>=this.midLimit?2:dist3<this.nearLimit?personTierAt(dist3):Math.max(1,personTierAt(dist3)),tier=(override&&raw>1?1:raw) as LodTier;
  const outfit=override?.outfit??this.outfitFor(u,cls,w,tier);
  if(!override)this.stats.tiers[tier]++;
  let pose:Pose,itemR=outfit.itemR,itemL=outfit.itemL,carry:CarryChoice|null=null,props:WorkProp[]|undefined;
  if(override){pose=override.pose;carry=override.carry??null;if(override.items){itemR=override.items.itemR;itemL=override.items.itemL;}}
  else{
   this.deaths.see(u,w.time,scale[0],outfit.key,cls,{outfit,scale:[scale[0],scale[1],scale[2]]});
   carry=this.carryOf(u,w,outfit.look?.id??w.identity(u.team).culture.key,!u.haulage&&!u.boat);
   if(tier<2){
    let st=this.states.get(u.id);if(!st){st=newAnimState(u,w.time);this.states.set(u.id,st);}
    const f=stepAnimator(st,u,{time:w.time,cls,era:w.era,timeScale:w.timeScale,project:w.projectFor(u),workClip:w.workClipOf?.(u),fireLit:w.fireLitNear(u),load:w.loadOf(u),farm:w.farmFor(u),carry:carry&&!u.plantingWork?{style:carry.style,mass:carry.mass}:null});
    pose=f.pose;props=f.props;if(carry&&!CARRY_WORN.has(f.clip))carry=null;if(!itemR&&f.itemR)itemR=f.itemR;if(!itemR&&!props&&f.clip==='craft'&&outfit.role==='smith')itemR='hammer';
    if(props){if(!f.itemR)itemR=undefined;itemL=undefined;}
    else if(tier===1)pose=poseAtTier(pose,1);else if(outfit.look&&f.clip!=='row'&&!PEOPLE_RULES.noLife)pose=lifePose(pose,f.clip,w.time,u.id,this.inds.get(u.id)?.ind.age);
   }else pose=NEUTRAL_POSE;
  }
  const y=u.y+bob-(override?.sink??0);
  // people v2: the society's mean frame and this person's own height, build and wear (instance level: no new geometry)
  let fh=1,fb=1,dirt=0;
  if(outfit.look){const ind=override?.outfit?outfit.ind:this.inds.get(u.id)?.ind,hk=outfit.look.body.height;fh=hk*(ind?.height??1);fb=(ind?.build??1)*hk**.35;dirt=ind?.dirt??0;}
  composeEuler(_u,[u.x,y,u.z],[0,u.facing,0],[scale[0]*fb,scale[1]*fh,scale[2]*fb]);
  this.tint.setScalar(brightness*(1-dirt)).offsetHSL((tintHue-.5)*.02,0,0);
  if(tier!==2||carry)boneMatrices(pose,cls,this.matrices);
  const col=this.tint;
  if(tier===2){
   // merged silhouette: neutral pose, drawn through the hips matrix of the neutral rig
   let sig=FAR_SIGS.get(outfit);if(sig===undefined){sig=boneSignature(farParts(outfit,w.identity(u.team).culture),outfit.colors,2);FAR_SIGS.set(outfit,sig);}
   const key=`far|${sig}`,v=this.variant(key,()=>toGeometry(farParts(outfit,w.identity(u.team).culture),[0,0,0],outfit.colors,2));
   if(!v)return false;this.push(v,_u,col);if(carry)this.drawLoad(carry,2,outfit,col);this.stats.people++;return true;
  }
  // The meshes of one outfit are looked up by name once and kept while they live.
  let kept=this.limbs.get(outfit);if(!kept)this.limbs.set(outfit,kept=[[],[],[]]);const meshes=kept[tier];
  for(let i=0;i<RIG_BONES.length;i++){
   const b=RIG_BONES[i];let v:Variant|null|undefined=meshes[i];
   if(!v||v.retired){
    const parts=outfit.bones[b],sig=this.sigOf(outfit,tier,b,parts),pivot=RIG_PIVOTS[b];
    v=this.variant(`t${tier}|${b}|${sig}`,()=>toGeometry(parts,pivot,outfit.colors,tier));if(!v)continue;meshes[i]=v;
   }
   mul(_w,_u,this.matrices[b]);this.push(v,_w,col);
  }
  if(carry)this.drawLoad(carry,tier,outfit,col);
  if(props)for(const p of props){ // shared shapes: one draw for each thing, however many people work with it
   const v=this.variant(`work|${p.id}|t${tier}`,()=>toGeometry(WORK_PROPS[p.id](),[0,0,0],outfit.colors,tier),true);if(!v)continue;
   composeEuler(_wn,p.at,p.rot??NO_TURN,1);mul(_w,_u,_wn);this.push(v,_w,WHITE);
  }
  for(const [sock,item] of [['itemR',itemR],['itemL',itemL]] as const){
   if(!item)continue;const id=w.identity(u.team),held=w.heldOf?.(u,item)??null,hEra=held?.era??itemEraForAge(w.era),hBucket=conditionBucket(held?.condition??(item==='shield'?outfit.rendered.shieldCondition:undefined));
   const v=this.variant(`t${tier}|${item}|c${hBucket}|${heldKey(item,outfit.look?.id,hEra,outfit.rendered.shield)}|${item==='standard'||item==='shield'?hash(outfit.colors.flag+outfit.colors.flag2+outfit.colors.charge+(outfit.look?.shield??'')+(outfit.rendered.shield??'')+id.culture.flag.division):item==='staff'?hash((outfit.look?.id??'')+outfit.colors.trim):''}`,()=>heldItemGeometry(item,outfit,hEra,tier,CONDITION_BUCKET_MID[hBucket])??toGeometry(itemParts(item,id.culture,outfit.look,{shield:outfit.rendered.shield as never,shieldCondition:outfit.rendered.shieldCondition}),[0,0,0],outfit.colors,tier));
   if(!v)continue;mul(_wn,_u,this.matrices[sock]);this.push(v,_wn,col);
  }
  if(!override)this.stats.people++;return true;
 }
 /** Corpses of units that really died, still on the ground. */
 writeCorpses(heightAt:(x:number,z:number)=>number,visible:(x:number,z:number)=>boolean){
  const w=this.world;if(!w)return;
  for(const c of this.deaths.corpses){
   const snap=c.snap as {outfit:RigOutfit;scale:[number,number,number]}|null;if(!snap||!visible(c.x,c.z))continue;const o=snap.outfit;
   const p=this.deaths.pose(c,w.time),u:UnitLike={id:c.id,type:c.type,team:c.team,x:c.x,y:heightAt(c.x,c.z),z:c.z,vx:0,vz:0,facing:c.facing,hp:0,order:'idle'};
   if(this.write(u,snap.scale,0,.9,.5,{pose:p.pose,sink:p.sink,outfit:o,cls:o.bodyClass}))this.stats.corpses++;
  }
 }
 endFrame(){
  let draws=0,tris=0;
  for(const [key,v] of this.variants){
   const m=v.mesh;m.count=v.count;m.visible=v.count>0;m.castShadow=this.shadows&&!key.startsWith('far');
   if(v.count){m.instanceMatrix.clearUpdateRanges();m.instanceMatrix.addUpdateRange(0,v.count*16);m.instanceMatrix.needsUpdate=true;if(m.instanceColor){m.instanceColor.clearUpdateRanges();m.instanceColor.addUpdateRange(0,v.count*3);m.instanceColor.needsUpdate=true;}draws++;tris+=v.count*((m.geometry.attributes.position?.count??0)/3);}
  }
  // Release one stale outfit mesh per frame once it is no longer visible.
  // The deterministic outfit generator recreates the same model on demand.
  for(const [key,v] of this.variants){
   if(v.count===0&&this.frame-v.lastUsed>300){
    v.retired=true;
    this.root.remove(v.mesh);v.mesh.geometry.dispose();v.mesh.dispose();this.variants.delete(key);break;
   }
  }
  this.stats.variants=this.variants.size;this.stats.draws=draws;this.stats.triangles=tris;
 }
 get object(){return this.root;}
 dispose(){
  if(this.disposed)return;this.disposed=true;for(const v of this.variants.values()){this.root.remove(v.mesh);v.mesh.geometry.dispose();v.mesh.dispose();}this.variants.clear();this.scene.remove(this.root);this.material.dispose();
 }
}
void SEASONS;void CORPSE_RULES;
