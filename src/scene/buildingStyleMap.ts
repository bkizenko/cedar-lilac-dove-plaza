/** Maps stable building type IDs (src/game/types.ts BldType, footprints from
 * src/game/constants.ts BUILDINGS) onto Option H families, and derives the
 * seeded context. Pure: the same building ID always yields the same family,
 * variant and geometry; footprints are read, never changed.
 *
 * Geometry is shared per variant (family x era bucket x material x climate x
 * variant index) so instancing stays possible: a village of 60 houses draws a
 * handful of distinct cottages, not 60 unique meshes. */
import {AGE_TYPES,buildingLook} from '../game/ages/table';
import {campShelter} from './campShelter';
import {BUILDINGS} from '../game/constants';
import {withWealthTiers} from './wealthTiers';
import {withNearDetail} from './nearDetail';
import {dressWorks} from './worksDetail';
import {capMidTier,hashSeed,type BuildingSpec,type Part} from './buildingParts';
import {getBuildingMute} from './buildingDetail';
import {generateCivBuilding,type CivContext,type CivRole} from './civBuildings';
import {heraldryKey,BANNER_ORDER,type Heraldry} from './villageIdentity';
import {lateVariant,type LateVariant} from './build3d/late/index';
import {earnSkin,restrictSpec} from './eraPalette';
import {earlySpec,isLine,isEarly,type EarlyInput} from './build3d/index';
import type {PaletteAllowance} from '../game/palette/rules';
import {formsOf,lookOf,roleForType,skinSignature,villageRetint,type CivSkin} from './civSkin';
import type {CivId} from './civStyles';
import {generateFamily,getBuildingGrammar,type BuildMaterial,type Climate,type FamilyContext,type FamilyId,type Trade,type Tradition,type WallAxis} from './buildingFamilies';

export type Habitat='plains'|'forest'|'hills'|'desert'|'tundra'|'wetland';
export type CarvedBuildingInput={/** a world without air */airless?:boolean;communal?:boolean;storeys?:number;/** Walls faced in dressed stone. */faced?:boolean;campShelter?:boolean;/** ERA-TRUE LOOK: the pigments and forms this building's society has earned (src/game/palette). Absent = unrestricted (galleries, previews, tests of the raw grammar). */earned?:PaletteAllowance;worldSeed:number;type:string;id:number;era:number;habitat?:Habitat;footprint:{w:number;d:number};
 waterSide?:'+x'|'-x'|'+z'|'-z';wallAxis?:WallAxis;
 /** Tiled cells (walls, gate, trench, moat, canal, aqueduct): which of the four neighbours the cell touches (JOIN bits in buildingHelpers). Wins over wallAxis. */join?:number;
 /** Gate leaves swung open (the gate is unlocked and nothing hostile is near). */gateOpen?:boolean;
 /** Stable settlement identity (e.g. founding town-hall id or team). Gives the
  * village its own building tradition; omitted means one world-wide tradition. */
 settlementSeed?:number;
 /** Actual household/civic prosperity 0..1 from simulation state, when known.
  * Quantised into three tiers so the variant pool stays bounded. */
 prosperity?:number;
 /** Review-only decorative powered watermill. The live game keeps grindingStone a
  * hand quern: nearby water alone never creates a mill, flume or mechanism. */
 reviewWatermill?:boolean;
 /** Actual state: is the fire burning (hearth, forge, kiln, oven, smokehouse)? Live
  * callers must pass real state; omitted means lit (review/preview only). */
 lit?:boolean;
 /** The society's CivSkin (civSkin.ts): its grammar draws houses, halls and markets, its palette repaints every other family. Absent/neutral = the plain Village grammar. */
 skin?:CivSkin|null;
 /** This village's heraldry (villageIdentity.ts): finial, rim trim and banner cut that tell same-colour villages apart. Skin grammars only. */
 heraldry?:Heraldry;
 /** A ruler has just died: this society's banners hang at half-mast (skin grammars only). */
 mourning?:boolean;
 /** Building condition 0..1 (hp/maxHp); quantised to three wear tiers for skin grammars. */
 condition?:number;
 /** share black from fire 0..1 (game/forces/fire.ts burntShare) */
 burnt?:number;
 /** Share of the building work done, for the rebuilt buildings: posts, walls, rafters and cover appear in turn. */progress?:number};
/** Distinct dwelling/granary geometries a skinned society keeps resident (id-keyed, so two huts in one village never match). */
export const SKIN_DWELLING_VARIANTS=64;
type Mapping={family:FamilyId;trade?:Trade;scale?:'small'|'large'};

/** Variants per family: distinct geometries kept resident per era/material bucket. */
export const VARIANTS_PER_FAMILY:Record<FamilyId,number>={roundhouse:4,cottage:5,longhouse:3,granary:4,storehouse:3,watermill:3,quernShelter:2,
 workshop:3,palisade:3,gate:2,tower:3,church:3,marketStalls:3,hearth:3,
 fieldPlot:4,pen:3,pier:3,bridge:3,keep:3,stables:3,college:3,quarry:3,cairn:3,grove:4,outpost:3,threshing:3,stoneWall:3,trench:3,moat:3,well:3,cistern:3,millHouse:3,windmill:3,aqueduct:3,canal:3};

/** Stable building type -> family. Every BldType is mapped (batch 2 added farm,
 * pen, dock, bridge, keep, stables, university, quarry, cairn, grove,
 * cornerstone, threshing floor, stone wall, trench, moat); an unknown future
 * type still returns null and keeps the classic renderer. */
export function familyForType(type:string,era:number,climate:Climate,waterSide?:string):Mapping|null{
 switch(buildingLook(type)){
  case 'hut':return era<=1?{family:'roundhouse'}:{family:'cottage',scale:'small'};
  case 'house':return climate==='cold'||climate==='wet'?(era<=2?{family:'longhouse'}:{family:'cottage',scale:'large'}):{family:'cottage',scale:'large'};
  case 'townhall':return {family:'longhouse',scale:'large'};
  case 'barracks':return {family:'longhouse',scale:'large'};
  case 'warehouse':return era<=2?{family:'granary'}:{family:'storehouse'};
  case 'grindingStone':return waterSide?{family:'watermill'}:{family:'quernShelter'};
  case 'workshop':return {family:'workshop',trade:'bench'};
  case 'forge':return {family:'workshop',trade:'forge'};
  case 'kiln':return {family:'workshop',trade:'kiln'};
  case 'potter':return {family:'workshop',trade:'pottery'};
  case 'fibreWorkshop':return {family:'workshop',trade:'loom'};
  case 'tailor':return {family:'workshop',trade:'bench'};
  case 'tanner':case 'butcher':case 'dryrack':case 'snare':case 'press':return {family:'workshop',trade:'rack'};
  case 'lumber':return {family:'workshop',trade:'saw'};
  case 'smokehouse':return {family:'workshop',trade:'smoke'};
  case 'oven':return {family:'workshop',trade:'oven'};
  case 'palisade':return {family:'palisade'};
  case 'gate':return {family:'gate'};
  case 'watchtower':return {family:'tower'};
  case 'temple':return {family:'church'};
  case 'market':return {family:'marketStalls'};
  case 'hearth':return {family:'hearth'};
  case 'farm':case 'vineyard':return {family:'fieldPlot'};
  case 'pen':return {family:'pen'};
  case 'dock':return {family:'pier'};
  case 'bridge':return {family:'bridge'};
  case 'keep':return {family:'keep'};
  case 'stables':return {family:'stables'};
  case 'university':return {family:'college'};
  case 'quarry':return {family:'quarry'};
  case 'cairn':return {family:'cairn'};
  case 'stakePit':case 'graves':return {family:'cairn'};
  case 'grove':return {family:'grove'};
  case 'cornerstone':return {family:'outpost'};
  case 'trainingGround':return null;
  case 'threshingFloor':return {family:'threshing'};
  case 'stonewall':return {family:'stoneWall'};
  case 'trench':return {family:'trench'};
  case 'moat':return {family:'moat'};
  case 'well':return {family:'well'};
  case 'cistern':case 'greatCistern':return {family:'cistern'};
  case 'watermill':return {family:'millHouse'};
  case 'windmill':return {family:'windmill'};
  case 'aqueduct':return {family:'aqueduct'};
  case 'canal':return {family:'canal'};
  default:return null;
 }
}
export const CARVED_TYPES=['hut','house','townhall','barracks','warehouse','grindingStone','workshop','forge','kiln','potter','fibreWorkshop','tailor','tanner','butcher','dryrack','lumber','smokehouse','oven','palisade','gate','watchtower','temple','market','hearth','farm','pen','dock','bridge','keep','stables','university','quarry','cairn','grove','cornerstone','threshingFloor','snare','stakePit','graves','vineyard','press','stonewall','trench','moat','well','cistern','greatCistern','watermill','windmill','aqueduct','canal',...AGE_TYPES] as const;

/** Industrial and electrical sites: drawn only by the later ages' models (build3d/late), at every age. */
export const LATE_ONLY_TYPES=['ironworks','brickworks','colliery','powerStation','machineShop','telegraphOffice'] as const;
const CARVED=new Set<string>([...CARVED_TYPES,...LATE_ONLY_TYPES]);
/** Does the carved layer draw this type? */
export const carvedType=(type:string)=>CARVED.has(type);
export function climateFor(habitat:Habitat='plains'):Climate{
 return habitat==='hills'||habitat==='tundra'?'cold':habitat==='forest'||habitat==='wetland'?'wet':habitat==='desert'?'arid':'temperate';
}
/** Local construction material by era and habitat (wood-rich forest keeps
 * timber longer; hills move to stone early; deserts build mudbrick). */
export function materialFor(era:number,habitat:Habitat='plains'):BuildMaterial{
 if(habitat==='desert')return era<=0?'wattle':'mudbrick';
 if(era<=0)return 'wattle';
 if(habitat==='hills')return era>=2?'stone':'timber';
 if(habitat==='forest'||habitat==='wetland')return era>=4?'stone':'timber';
 return era>=3?'stone':'timber';
}
/** Era buckets that change structure (0 early, 1 established, 2 classical, 3 late, 5 imperial). */
export function eraBucket(era:number){const e=Math.max(0,Math.min(5,Math.floor(era)));return e>=5?5:e>=3?3:e;}

/** Settlement building tradition derived from a stable seed (G3). */
export function traditionFor(worldSeed:number,settlementSeed:number|undefined):Tradition{
 if(settlementSeed===undefined)return {pitchBiasDeg:0,annexBias:0,proportion:1,porchBias:0};
 const h=hashSeed(worldSeed,'tradition',settlementSeed),f=(k:number)=>((h>>>(k*8))&255)/255;
 return {pitchBiasDeg:Math.round((f(0)-.5)*10),annexBias:Math.round((f(1)-.5)*40)/100,proportion:Math.round((.9+f(2)*.2)*100)/100,porchBias:Math.round((f(3)-.5)*40)/100};
}
export function prosperityTier(p:number|undefined){return p===undefined?-1:p<.34?0:p<.67?1:2;}
export function variantIndexFor(worldSeed:number,id:number,count:number){return hashSeed(worldSeed,'variant',id)%count;}

/** Cache-key fragment for the skin-dependent inputs of a building (empty without a skin). */
export function skinKeyPart(b:Pick<CarvedBuildingInput,'skin'|'mourning'|'condition'|'type'|'heraldry'|'earned'|'campShelter'>){
 if(b.campShelter)return 'camp:'+(b.earned?.key??'');
 const k=b.skin&&b.skin.grammar?skinSignature(b.skin):'',e=b.earned?'~e:'+b.earned.key:'';
 return k?`${k}:${b.mourning?'m':''}:${b.condition===undefined||b.condition>=.7?0:b.condition>=.4?1:2}${heraldryKey(b.heraldry)}${e}`:e;
}
export type CarvedVariantKey={/** Ages 4 and up: the later ages' own model (build3d/late). */late?:LateVariant;/** Rebuilt buildings (build3d), drawn on demand. */early?:EarlyInput;warehouseBays?:{w:number;d:number;nx:number;nz:number};storeys?:number;faced?:boolean;campShelter?:boolean;key:string;family:FamilyId;ctx:FamilyContext;
 /** Skin grammar variant: drawn by generateCivBuilding instead of the Village family. */civ?:{grammar:CivId;role:CivRole;ctx:CivContext};
 /** Skin repaint of the Village family's materials. */tint?:ReturnType<typeof villageRetint>;
 /** ERA-TRUE LOOK: what the society has earned, and its village mark for undyed banner bands. */earned?:PaletteAllowance;mark?:number};
/** Resolve a building to its shared variant key and generation context. */
export function carvedVariantFor(asked:CarvedBuildingInput):CarvedVariantKey|null{
 const late=asked.campShelter?null:lateVariant(asked);
 if(late)return {key:late.key,late,family:familyForType(asked.type,eraBucket(asked.era),climateFor(asked.habitat))?.family??'cottage',ctx:{seed:hashSeed(asked.worldSeed,late.key),era:eraBucket(asked.era),material:'stone',climate:climateFor(asked.habitat),wealth:.5,footprint:asked.footprint}};
 const look=buildingLook(asked.type),input0=look===asked.type?asked:{...asked,type:look}; // later ages borrow a whole drawing, seeds and all
 const early=earlyVariantFor(asked);if(early)return early;
 // A large storage compound has one architectural design and one LOD rank,
 // not nine unrelated buildings which may each disappear at a different time.
 // Individual doors and roofs keep their real bay size and the aisles remain.
 const {w,d}=input0.footprint,base=BUILDINGS.warehouse;
 const nx=input0.type==='warehouse'?Math.min(3,Math.max(1,Math.ceil(w/base.w-1e-6))):1,nz=input0.type==='warehouse'?Math.min(3,Math.max(1,Math.ceil(d/base.d-1e-6))):1;
 const grouped=nx*nz>1,input=grouped?{...input0,footprint:{w:w/nx,d:d/nz}}:input0;
 let v=rawVariantFor(input.earned&&input.skin?{...input,skin:earnSkin(input.skin,input.earned)}:input);
 if(v&&grouped)v={...v,key:v.key+'|bays:'+w+'x'+d+':'+nx+'x'+nz,warehouseBays:{w,d,nx,nz}};
 if(v&&(input0.storeys??1)>1)v={...v,key:v.key+'|floors:'+input0.storeys,storeys:input0.storeys};
 if(v&&input0.faced)v={...v,key:v.key+'|faced',faced:true};
 return v&&input0.earned?{...v,key:v.key+'|e:'+input0.earned.key,earned:input0.earned,mark:input0.heraldry?input0.heraldry.trim+input0.heraldry.banner:input0.settlementSeed??0}:v;
}
/** Distinct drawings of a dwelling kept apart by id; workplaces differ less. */
const EARLY_VARIANTS=512;
function earlyVariantFor(input:CarvedBuildingInput):CarvedVariantKey|null{
 const skin=input.skin,era=eraBucket(input.era);if(!skin?.grammar||input.communal||getBuildingGrammar()!=='village'||!isEarly(input.type,Math.floor(input.era))&&!((input.type==='stonewall'||input.type==='palisade')&&(input.join??0)&16/* a wall with a known town side has its walk, parapet and steps in every age */))return null;
 const look=input.earned?earnSkin(skin,input.earned):skin,w=Math.round(input.footprint.w*100)/100,d=Math.round(input.footprint.d*100)/100,index=isLine(input.type)?0:variantIndexFor(input.worldSeed,input.id,EARLY_VARIANTS),tier=prosperityTier(input.prosperity),wealth=tier<0?(index%8)/7:Math.min(1,tier*.4+(index%8)/7*.2),wearTier=input.condition===undefined||input.condition>=.7?0:input.condition>=.4?1:2,camp=!!input.campShelter&&era===0,climate=camp?climateFor(input.habitat):undefined,stage=input.progress===undefined||input.progress>=1?undefined:Math.max(0,Math.min(.95,Math.floor(input.progress*10)/10+.05));
 // the drawing follows people, age, plot and id only, so wear, floors, wealth and building work change the same house
 const base=['early',input.type,skin.grammar,era,w,d,index,camp?climate:''].join('|'),key=[base,skinSignature(look),input.settlementSeed??'',tier,wearTier,input.storeys??1,input.faced?'faced':'',stage??'',input.lit===false?'cold':'lit',input.join??'',input.wallAxis??'',input.gateOpen?'open':'',input.waterSide??'',input.mourning?'mourn':'',heraldryKey(input.heraldry),input.earned?.key??''].join('|');
 const material=materialFor(era,input.habitat),early:EarlyInput={type:input.type,civ:skin.grammar,era,seed:hashSeed(input.worldSeed,base),footprint:{w,d},wealth,wear:[.05,.4,.75][wearTier],floors:input.storeys??1,...(input.faced?{faced:true}:{}),palette:look.palette??undefined,camp,...(climate?{climate}:{}),...(input.lit===false?{lit:false}:{}),...(stage!==undefined?{progress:stage}:{}),...(input.heraldry?{marks:input.heraldry}:{}),...(input.earned?{earned:input.earned}:{}),...(input.join!==undefined?{join:input.join}:{}),...(input.wallAxis?{axis:input.wallAxis}:{}),...(input.gateOpen?{gateOpen:true}:{}),...(input.waterSide?{waterSide:input.waterSide}:{}),...(input.mourning?{mourning:true}:{})};
 return {key,early,family:'cottage',ctx:{seed:early.seed,era,material,climate:climateFor(input.habitat),wealth,footprint:{w,d}}};
}
function rawVariantFor(input:CarvedBuildingInput):CarvedVariantKey|null{
 const era=eraBucket(input.era),habitat=input.habitat??'plains',climate=climateFor(habitat),map=input.communal?{family:'longhouse' as const,scale:'large' as const}:familyForType(input.type,era,climate,input.reviewWatermill?input.waterSide:undefined);
 if(!map)return null;
 if(input.campShelter&&input.type==='hut'&&era===0){
  const {footprint}=input,variant=variantIndexFor(input.worldSeed,input.id,4);
  const key=['camp',climate,input.settlementSeed??0,variant,footprint.w,footprint.d].join('|');
  return {key,campShelter:true,family:'roundhouse',ctx:{seed:hashSeed(input.worldSeed,key),era,climate,footprint,material:'wattle',wealth:0}};
 }
 const material=materialFor(era,habitat),skinned=!!(input.skin&&input.skin.grammar),roleHere=skinned&&!input.communal?roleForType(input.type):null,
  // A society's dwellings and granaries are each their own building: the variant is the building id, not a handful of shared meshes.
  count=roleHere==='house'||roleHere==='granary'?SKIN_DWELLING_VARIANTS:skinned&&map.family==='workshop'?SKIN_DWELLING_VARIANTS/2:VARIANTS_PER_FAMILY[map.family],index=variantIndexFor(input.worldSeed,input.id,count);
 // Wealth is a property of the variant (spread across the pool), so richer and
 // poorer houses coexist in one village without unique meshes per building.
 const spread=count>1?index/(count-1):.5,tier=prosperityTier(input.prosperity);
 // Actual prosperity dominates when the simulation supplies it; the variant
 // spread keeps neighbours in one tier from being identical.
 const wealth=tier<0?spread:Math.min(1,tier*.4+spread*.2);
 const tradition=traditionFor(input.worldSeed,input.settlementSeed);
 const fw=Math.round(input.footprint.w*100)/100,fd=Math.round(input.footprint.d*100)/100;
 const skin=input.skin&&input.skin.grammar?input.skin:null,role=skin&&!input.communal?roleForType(input.type):null,wearTier=input.condition===undefined||input.condition>=.7?0:input.condition>=.4?1:2,mourn=!!(skin&&input.mourning);
 const key=[input.type,map.family,map.trade??'',map.scale??'',era,material,climate,index,input.reviewWatermill||input.type!=='grindingStone'?input.waterSide??'':'',input.wallAxis??'',input.join??'',input.gateOpen?'open':'',input.lit===false?'cold':'lit',fw,fd,input.settlementSeed??'',tier,getBuildingGrammar(),getBuildingMute()?'mute':'',...(skin?['skin',skinSignature(skin),role??'-',wearTier,mourn?'mourn':'',...(input.heraldry?[heraldryKey(input.heraldry)]:[])]:[])].join('|');
 const ctx:FamilyContext={seed:hashSeed(input.worldSeed,key),era,material,climate,wealth,tradition,footprint:{w:fw,d:fd},
  ...(map.trade?{trade:map.trade}:{}),...(map.scale?{scale:map.scale}:{}),...(input.waterSide&&(input.reviewWatermill||input.type!=='grindingStone')?{waterSide:input.waterSide}:{}),...(input.wallAxis?{wallAxis:input.wallAxis}:{}),...(input.join!==undefined?{join:input.join}:{}),...(input.gateOpen?{gateOpen:true}:{}),...(skin?{form:formsOf(skin)}:{}),...(input.lit===false?{lit:false}:{})};
 if(skin&&role){
  const look=lookOf(skin),cctx:CivContext={seed:ctx.seed,era,wealth,wear:[.1,.35,.6][wearTier],footprint:{w:fw,d:fd},eraMode:'fixed',built:{era,wealth},...(input.lit===false?{lit:false}:{}),...(mourn?{mourning:true}:{}),...(input.heraldry?{heraldry:input.heraldry}:{}),...(look||input.heraldry?{look:{...(look||{}),...(input.heraldry?{banner:BANNER_ORDER[input.heraldry.banner%BANNER_ORDER.length]}:{})}}:{})};
  return {key,family:map.family,ctx,civ:{grammar:skin.grammar!,role,ctx:cctx}};
 }
 return skin?{key,family:map.family,ctx,tint:villageRetint(skin)}:{key,family:map.family,ctx};
}
/** The spec for a resolved variant: the skin's civ grammar, or the Village family (repainted from the skin when one is worn). */
export function variantSpec(v:CarvedVariantKey):BuildingSpec{
 if(v.late)return v.late.make();
 if(v.early)return earlySpec(v.early,v.key);
 const tall=addResidentialStoreys(rawVariantSpec(v),v.storeys??1),raw=v.faced?addStoneFacing(tall):tall,spec=v.warehouseBays?groupStorageBays(raw,v.warehouseBays):raw;
 return restrictSpec(spec,v.earned,v.mark);
}
function groupStorageBays(spec:BuildingSpec,layout:NonNullable<CarvedVariantKey['warehouseBays']>):BuildingSpec{
 const {w,d,nx,nz}=layout,mw=w/nx,md=d/nz,parts:Part[]=[];
 let entry=spec.entry;
 for(let iz=0;iz<nz;iz++)for(let ix=0;ix<nx;ix++){
  const x=-w/2+mw*(ix+.5),z=-d/2+md*(iz+.5);
  const translate=(p:readonly [number,number,number]):[number,number,number]=>[p[0]+x,p[1],p[2]+z];
  for(const p of spec.parts)parts.push({...p,pos:translate(p.pos),...(p.ends?{ends:[translate(p.ends[0]),translate(p.ends[1])] as Part['ends']}:{}),...(p.anim?{anim:{...p.anim,pivot:translate(p.anim.pivot)}}:{})});
  if(iz===nz-1&&ix===Math.floor(nx/2)&&spec.entry)entry={...spec.entry,x:spec.entry.x+x,z:spec.entry.z+z};
 }
 return {...spec,footprint:{w,d},parts,entry};
}
function rawVariantSpec(v:CarvedVariantKey):BuildingSpec{
 if(v.campShelter)return campShelter(v.ctx,v.key);
 if(v.civ){const c=v.civ.ctx;const sp=withNearDetail(generateCivBuilding(v.civ.grammar,v.civ.role,c,v.key) as BuildingSpec);return {...sp,parts:capMidTier(sp.parts),tex:{era:c.built?.era??c.era,wear:c.wear}};}
 const spec=generateFamily(v.family,v.ctx,v.key);const sp=withNearDetail(withWealthTiers(dressWorks(v.tint?{...spec,materials:v.tint}:spec,v.ctx.trade,.75-v.ctx.wealth*.6,v.ctx.wealth),v.ctx.wealth));return {...sp,parts:capMidTier(sp.parts),tex:{era:v.ctx.era,wear:Math.max(0,Math.min(1,.75-v.ctx.wealth*.6))}};
}
export function carvedBuildingSpec(input:CarvedBuildingInput):BuildingSpec|null{
 const v=carvedVariantFor(input);return v?variantSpec(v):null;
}

/** Extend the existing main walls to hold upper floors; lift the original
 * roof, keep the street entrance, and add restrained bands/windows. This uses
 * the actual eave height, not a fixed cut that leaves some low roofs floating. */
/** Hand-built walls may lean a little and still be walls. */
const upright=(p:Part)=>!p.rot||Math.abs(p.rot[0])+Math.abs(p.rot[2])<.09;
const mainWall=(spec:BuildingSpec)=>spec.parts.filter(p=>upright(p)&&(p.shape==='box'||p.shape==='cylinder')&&p.pos[1]<1.05&&p.size[1]>1.1&&p.size[0]>.9&&p.size[2]>.9).sort((a,b)=>b.size[0]*b.size[2]-a.size[0]*a.size[2])[0];
/** Dressed stone facing: a stone base course and corner stones up the walls. */
function addStoneFacing(spec:BuildingSpec):BuildingSpec{
 const m=mainWall(spec);if(!m)return spec;
 const [x,y,z]=m.pos,[w,h,d]=m.size,parts:Part[]=[...spec.parts,{shape:m.shape,mat:'stone',size:[w+.1,Math.min(.8,h*.35),d+.1],pos:[x,y,z],lod:2}];
 if(m.shape==='box')for(const sx of [-1,1])for(const sz of [-1,1])parts.push({shape:'box',mat:'stone',size:[.42,h,.42],pos:[x+sx*(w/2-.15),y,z+sz*(d/2-.15)],lod:2});
 return {...spec,parts};
}
function addResidentialStoreys(spec:BuildingSpec,storeys:number):BuildingSpec{
 if(storeys<=1)return spec;
 const main=mainWall(spec);
 const cut=main?main.pos[1]+main.size[1]:2.05,extra=(storeys-1)*2.15,parts:Part[]=[];
 const dark=spec.materials&&Object.keys(spec.materials).find(k=>k.endsWith('.recess')||k.endsWith('.dark'))||'recess';
 const trim=spec.materials&&Object.keys(spec.materials).find(k=>k.endsWith('.trim'))||'woodDark';
 for(const p of spec.parts){
  const [x,y,z]=p.pos,[w,h,d]=p.size;
  // Main wall and its supporting posts (but not the doorway or courtyard).
  const structural=upright(p)&&(p.shape==='box'||p.shape==='cylinder')&&y<Math.min(cut-.75,1.2)&&y+h>=cut-.22&&h>1.1;
  if(structural&&!p.ends){parts.push({...p,size:[w,h+extra,d]});}
  else if(y>=cut-.22)parts.push({...p,pos:[x,y+extra,z],...(p.ends?{ends:p.ends.map(a=>[a[0],a[1]+extra,a[2]]) as unknown as Part['ends']}:{})});
  else parts.push(p);
 }
 if(main?.shape==='box'){
  const [x,,z]=main.pos,[w,,d]=main.size;
  for(let floor=1;floor<storeys;floor++){
   const y=cut+(floor-1)*2.15;
   parts.push({shape:'box',mat:trim as Part['mat'],size:[w+.04,.13,d+.04],pos:[x,y,z],lod:1});
   for(const side of [-1,1])for(const offset of [-.24,.24])parts.push({shape:'box',mat:dark as Part['mat'],size:[Math.min(.48,w*.17),.65,.045],pos:[x+w*offset,y+.7,z+side*(d/2+.025)],lod:1});
  }
 }
 else if(main){
  const [x,,z]=main.pos,[w,,d]=main.size;
  for(let floor=1;floor<storeys;floor++){
   const y=cut+(floor-1)*2.15;
   parts.push({shape:'cylinder',mat:trim as Part['mat'],size:[w+.06,.13,d+.06],pos:[x,y,z],lod:1});
   for(const side of [-1,1])parts.push({shape:'box',mat:dark as Part['mat'],size:[.48,.65,.09],pos:[x,y+.7,z+side*d/2],lod:1});
  }
 }
 return {...spec,parts};
}
