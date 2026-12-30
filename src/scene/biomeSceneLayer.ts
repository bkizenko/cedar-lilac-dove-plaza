import {drainSteps,type Steps} from '@/game/steps';
import {fieldClearingTest} from '../game/fieldClearing';
import {riverGreen} from './desertSurface';
import {DETAIL_RULES} from '../game/detailLevel';
import * as THREE from 'three';
import {FellLogLayer} from './fellLogLayer';
import {provinceAt,ecologicalConditionsAt,PROVINCE_KINDS,type EcologicalProvinceGrid,type ProvinceKind} from '../game/ecologicalProvinces';
import {BiomeVegetation,BiomeDressing,resourceTreeForm,BIOME_VEGETATION_RULES,type ResourceTree,type DressingPoint,type VegetationContext,type VegetationStyle,type VegetationProfile} from './biomeVegetation';
import type {DressingForm} from './vegetationKit';
import {peekGeology} from './painterGeology';
import {BotanicalForest} from './botanicalForest';
import {setTreeCut} from './treeBotany';
import {treeBudget,type TreeDetail} from '../game/graphicsSettings';
import {FillerForest,type FillerTree,type FillerBlob} from './fillerForest';
import {DRAW_DISTANCE_RULES,type DrawBands} from '../game/drawDistance';
import {loadTreeSet,type TreeSet} from './treeSet';
import type {TreeSite,BaseForm} from './botanicalSpecies';
import {keptBare} from '../game/liners';
import {routeCorridors} from '../game/routeWear';
import {railLaid} from '../game/ladder/rail';
import {TRAINS,onTrack,trackOf} from '../game/trains';
import {StandField,understoryBias,openAt,type StandSite} from '../game/forestEcology';
/** Read-only adapter contract. Integrator can pass Game directly after the
 * versioned ecology grid is attached to its generated world. */
export type BiomeSceneGame={chopMarks?:ReadonlySet<number>;world:{size:number;camps?:{x:number;z:number}[];/** forestEcologyVersion 1: stands (forestEcology.ts); absent = the original per-tree species choice */options?:{forestEcologyVersion?:1};mapgen?:{preset?:string;wind?:{x:number;z:number}}};state:{worldOptions?:{region?:string};seed:number;trees:ResourceTree[];buildings:{hp:number;x:number;z:number;w:number;d:number;type?:string}[]};
 height:(x:number,z:number)=>number;waterAt:(x:number,z:number)=>number;exploredAt:(x:number,z:number)=>boolean;
 seasonMix:()=>{winter:number;autumn:number;snow:number}};
export const BIOME_SCENE_RULES={treeRefreshSeconds:.1,treeRefreshSecondsLow:.2,dressingRefreshSeconds:.5,dressingCellMetres:6,dressingRadiusMetres:65,dressingMaxEyeMetres:240,
 dressingMaxCandidates:1024,painterCellMetres:3.2,painterMaxCandidates:1500,dryClearanceMetres:.3,maximumDressingGrade:.65,bankSearchMetres:11,buildingMarginMetres:.7} as const;
/** All coefficients affect an actual surface channel, not an independent flat
 * biome paint layer. The active terrain shader is intentionally untouched here. */
export const BIOME_SURFACE_PROFILES:Record<ProvinceKind,{organic:number;litter:number;grit:number;damp:number;roughness:number;microHeightMetres:number;detailScaleMetres:number;tint:[number,number,number];dressingDensity:number}>={
 meadow:{organic:.90,litter:.08,grit:.08,damp:.20,roughness:.96,microHeightMetres:.035,detailScaleMetres:5,tint:[.32,.39,.18],dressingDensity:.86},
 'mixed-woodland':{organic:.60,litter:.64,grit:.12,damp:.38,roughness:.94,microHeightMetres:.06,detailScaleMetres:4,tint:[.24,.29,.15],dressingDensity:.62},
 'conifer-forest':{organic:.38,litter:.88,grit:.20,damp:.32,roughness:.95,microHeightMetres:.05,detailScaleMetres:3.5,tint:[.24,.25,.18],dressingDensity:.40},
 alpine:{organic:.15,litter:.08,grit:.85,damp:.12,roughness:.90,microHeightMetres:.09,detailScaleMetres:7,tint:[.44,.45,.43],dressingDensity:.21},
 wetland:{organic:.74,litter:.30,grit:.06,damp:.90,roughness:.79,microHeightMetres:.04,detailScaleMetres:4.5,tint:[.22,.30,.21],dressingDensity:.83},
 'dry-scrub':{organic:.30,litter:.20,grit:.64,damp:.08,roughness:.97,microHeightMetres:.08,detailScaleMetres:6,tint:[.42,.36,.23],dressingDensity:.37},
 arid:{organic:.06,litter:.02,grit:.95,damp:.01,roughness:.98,microHeightMetres:.055,detailScaleMetres:8,tint:[.61,.48,.29],dressingDensity:.16},
 'warm-coast':{organic:.68,litter:.32,grit:.22,damp:.44,roughness:.91,microHeightMetres:.045,detailScaleMetres:5.5,tint:[.34,.40,.21],dressingDensity:.53},
};
export function biomeSurfaceParametersAt(grid:EcologicalProvinceGrid,x:number,z:number,desert=false){
 const gx=(x/grid.size+.5)*grid.width-.5,gz=(z/grid.size+.5)*grid.width-.5;
 const ix=Math.max(0,Math.min(grid.width-2,Math.floor(gx))),iz=Math.max(0,Math.min(grid.width-2,Math.floor(gz))),fx=Math.max(0,Math.min(1,gx-ix)),fz=Math.max(0,Math.min(1,gz-iz));
 const samples=[[ix,iz,(1-fx)*(1-fz)],[ix+1,iz,fx*(1-fz)],[ix,iz+1,(1-fx)*fz],[ix+1,iz+1,fx*fz]];
 const result={fringe:desert?0:1,organic:0,litter:0,grit:0,damp:0,roughness:0,microHeightMetres:0,detailScaleMetres:0,tint:[0,0,0] as [number,number,number]};
 let total=0;
 for(const [cx,cz,weight] of samples){const kind=PROVINCE_KINDS[grid.kinds[cz*grid.width+cx]],profile=BIOME_SURFACE_PROFILES[kind];if(!profile||weight<=0)continue;total+=weight;
  for(const channel of ['organic','litter','grit','damp','roughness','microHeightMetres','detailScaleMetres'] as const)result[channel]+=profile[channel]*weight;
  for(let c=0;c<3;c++)result.tint[c]+=profile.tint[c]*weight;
 }
 if(!total){const p=BIOME_SURFACE_PROFILES[provinceAt(grid,x,z).kind];return {...p,fringe:desert?0:1,tint:[...p.tint] as [number,number,number]};}
 for(const channel of ['organic','litter','grit','damp','roughness','microHeightMetres','detailScaleMetres'] as const)result[channel]/=total;
 for(let c=0;c<3;c++)result.tint[c]/=total;
 const conditions=ecologicalConditionsAt(grid,x,z);
 if(desert)result.fringe=riverGreen(conditions.freshwaterDistanceMeters,conditions.moisture,conditions.soil);
 result.damp*=Math.max(0,Math.min(1,(conditions.moisture-.15)/.75));return result;
}
/** Prepared vertex attributes for a later TerrainSurface bind. X/Z and all
 * existing heights stay untouched; organic/soil/roughness/normal channels blend. */
export function biomeSurfaceAttributes(grid:EcologicalProvinceGrid,positions:THREE.BufferAttribute,desert=false){return drainSteps(biomeSurfaceAttributesSteps(grid,positions,desert));}
/** biomeSurfaceAttributes, interruptible: yields a 0..1 fraction every few thousand vertices. Same arrays. */
export function* biomeSurfaceAttributesSteps(grid:EcologicalProvinceGrid,positions:THREE.BufferAttribute,desert=false):Steps<{cover:Float32Array;material:Float32Array;tint:Float32Array}>{
 const cover=new Float32Array(positions.count*4),material=new Float32Array(positions.count*4),tint=new Float32Array(positions.count*3);
 for(let i=0;i<positions.count;i++){if((i&2047)===2047)yield i/positions.count;const p=biomeSurfaceParametersAt(grid,positions.getX(i),positions.getZ(i),desert);cover.set([p.organic,p.litter,p.grit,p.damp],i*4);material.set([p.roughness,p.microHeightMetres,p.detailScaleMetres,p.fringe],i*4);tint.set(p.tint,i*3);}
 return {cover,material,tint};
}
function hash(x:number,z:number,seed:number,salt=0){let n=Math.imul(x|0,73856093)^Math.imul(z|0,19349663)^seed^salt;n=Math.imul(n^(n>>>16),0x45d9f3b);return ((n^(n>>>16))>>>0)/4294967296;}
/** Boulders may rest on steep scree, but never in water or inside a building footprint. */
function screeGroundAllowed(game:BiomeSceneGame,x:number,z:number){
 const rules=BIOME_SCENE_RULES;
 if(Math.abs(x)>game.world.size*.49||Math.abs(z)>game.world.size*.49||game.height(x,z)<game.waterAt(x,z)+rules.dryClearanceMetres)return false;
 if((game.state as {airways?:unknown}).airways&&keptBare(game as never,x,z))return false;
 return !game.state.buildings.some(b=>b.hp>0&&Math.abs(x-b.x)<b.w*.5+rules.buildingMarginMetres&&Math.abs(z-b.z)<b.d*.5+rules.buildingMarginMetres);
}
/** Blade and tuft dressing is drawn on High graphics only. */
export const DETAILED_GRASS_KINDS:ReadonlySet<string>=new Set(['grass','tallgrass','drygrass','flowers','bloom']);
export function dressingGroundAllowed(game:BiomeSceneGame,x:number,z:number){
 const rules=BIOME_SCENE_RULES,h=game.height(x,z);
 if(Math.abs(x)>game.world.size*.49||Math.abs(z)>game.world.size*.49||h<game.waterAt(x,z)+rules.dryClearanceMetres)return false;
 if((game.state as {airways?:unknown}).airways&&keptBare(game as never,x,z))return false;
 const grade=Math.max(Math.abs(game.height(x+2,z)-game.height(x-2,z)),Math.abs(game.height(x,z+2)-game.height(x,z-2)))/4;
 if(grade>rules.maximumDressingGrade)return false;
 return !game.state.buildings.some(b=>b.hp>0&&Math.abs(x-b.x)<b.w*.5+rules.buildingMarginMetres&&Math.abs(z-b.z)<b.d*.5+rules.buildingMarginMetres);
}
function dressingForm(kind:ProvinceKind,random:number,bank:boolean):DressingForm{
 if(kind==='wetland'&&bank)return 'reeds';
 if(kind==='alpine')return random<.75?'pebbles':'grass';
 if(kind==='arid')return random<.55?'pebbles':'scrub';
 if(kind==='dry-scrub')return random<.7?'scrub':'pebbles';
 if(kind==='meadow')return random<.16?'flowers':'grass';
 if(kind==='mixed-woodland')return random<.24?'scrub':'grass';
 if(kind==='conifer-forest')return random<.36?'scrub':'grass';
 return random<.2?'scrub':'grass';
}
/** Painterly undergrowth: a denser jittered grid, forms chosen per province and moisture, coloured flower patches, nearest-first so the
 * instance cap always keeps what is around the camera. Same eligibility rules as the classic scatter (dry, gentle, outside buildings). */
export type FloorSite={cover:number;edge:number;soil:number;slope:number;/** canopy species of the stand here (ecology on): biases the forest floor */species?:string;/** glade openness 0..1 */open?:number};
const NO_SITE:FloorSite={cover:0,edge:0,soil:.8,slope:0};
export function painterForm(kind:ProvinceKind,r:number,bank:boolean,moisture:number,site:FloorSite=NO_SITE):DressingPoint['kind']{
 const bias=site.species?understoryBias(site.species,site.open??0,moisture):null;
 const pick=(table:[DressingPoint['kind'],number][])=>{if(bias)table=table.map(([k,w])=>[k,w*(bias[k]??1)] as [DressingPoint['kind'],number]);let t=0;for(const [,w] of table)t+=w;let v=r*t;for(const [k,w] of table){v-=w;if(v<0)return k;}return table[0][0];};
 if(bank&&(kind==='wetland'||moisture>.6))return pick([['cattail',3],['reeds',4],['tallgrass',2],['grass',1]]);
 if(site.soil<.22)return pick([['pebbles',30],['rocks',12],['cushion',kind==='alpine'?14:4],['drygrass',16],['grass',8],['bush',2]]);
 if(site.cover>.3){ // under canopy: a forest floor of ferns, moss, fungi and deadwood, drier kinds keep grass and bushes
  const dry=kind==='dry-scrub'||kind==='arid',wet=moisture>.45&&!dry;
  return dry?pick([['drygrass',24],['bush',12],['deadwood',10],['pebbles',14],['rocks',6],['stump',2],['sapling',3]]):pick([['fern',22],['bracken',wet?12:3],['moss',wet?2:0],['mushroom',wet?8:3],['deadwood',7],['log',3.6],['stump',2.4],['grass',8],['bush',5],['sapling',11],['pinelet',kind==='conifer-forest'||kind==='alpine'?14:4],['rocks',3]]);
 }
 if(site.cover>.07||site.edge>.25)return kind==='dry-scrub'||kind==='arid'?pick([['bush',14],['drygrass',22],['pebbles',10],['rocks',4]]):pick([['bush',15],['tallgrass',16],['bracken',moisture>.45?9:3],['flowers',10],['grass',24],['fern',8],['stump',1.5],['sapling',7],['rocks',2]]);
 switch(kind){
  case 'meadow':return pick([['grass',50],['tallgrass',14],['flowers',22],['shrub',3],['pebbles',3],['rocks',1.2]]);
  case 'mixed-woodland':return pick([['grass',36],['fern',22],['shrub',12],['tallgrass',8],['flowers',6],['log',2.4],['rocks',2.6],['pebbles',3]]);
  case 'conifer-forest':return pick([['fern',24],['grass',24],['shrub',7],['log',3.4],['rocks',5],['pebbles',4]]);
  case 'alpine':return pick([['pebbles',30],['rocks',14],['cushion',12],['grass',22],['tallgrass',6],['flowers',5]]);
  case 'wetland':return pick([['tallgrass',26],['grass',22],['flowers',9],['reeds',10],['cattail',9],['fern',6]]);
  case 'dry-scrub':return pick([['scrub',26],['drygrass',22],['tallgrass',10],['pebbles',16],['rocks',7],['agave',4],['grass',10],['shrub',5]]);
  case 'arid':return pick([['pebbles',34],['scrub',20],['rocks',14],['agave',9],['drygrass',9]]);
  default:return pick([['grass',38],['shrub',16],['flowers',12],['fern',8],['tallgrass',12],['pebbles',5],['rocks',2]]);
 }
}
/** Village lawn: the open ground between a settlement's own buildings gets a light, deterministic scatter of grass, tall grass and flower tufts so it never reads as a bare
 * green sheet. Painterly dressing only in the sense of look: points are nonblocking, take no ResourceNode, navigation or product, and use the same dry/gentle/outside-footprint
 * test as every other dressing point. Linear works, water works, fields, pens and quarries are left alone. Wild biomes keep their own scatter untouched. */
export const VILLAGE_LAWN_RULES={reachMetres:11,perBuilding:16,maxPoints:520,skip:['palisade','gate','stonewall','trench','moat','canal','aqueduct','dock','bridge','farm','pen','quarry','cairn','grove','cornerstone','watermill','windmill'] as readonly string[]} as const;
export function villageLawnPoints(game:BiomeSceneGame,camera:{x:number;z:number},style:VegetationStyle='classic'){
 const rules=BIOME_SCENE_RULES,lawn=VILLAGE_LAWN_RULES,points:DressingPoint[]=[],seed=game.state.seed,painterly=style==='painterly';
 // Fresh banks already have their own grass and reeds. Keep the additional
 // lawn scatter out of desert courtyards, including autonomous settlements.
 if((game.state.worldOptions?.region??game.world.mapgen?.preset)==='desert')return points;
 for(const b of game.state.buildings){
  if(b.hp<=0||(b.type&&lawn.skip.includes(b.type)))continue;
  const reach=Math.hypot(b.w||0,b.d||0)/2+lawn.reachMetres;if(Math.hypot(b.x-camera.x,b.z-camera.z)>rules.dressingRadiusMetres+reach)continue;
  const bx=Math.round(b.x*4),bz=Math.round(b.z*4);
  for(let k=0;k<lawn.perBuilding;k++){
   const a=hash(bx+k*17,bz,seed,701)*Math.PI*2,edge=Math.min(b.w||4,b.d||4)/2+1.1,r=edge+Math.pow(hash(bx,bz+k*29,seed,709),.8)*lawn.reachMetres,x=b.x+Math.cos(a)*r,z=b.z+Math.sin(a)*r;
   if(Math.hypot(x-camera.x,z-camera.z)>rules.dressingRadiusMetres||!game.exploredAt(x,z)||!dressingGroundAllowed(game,x,z))continue;
   const u=hash(bx+k,bz-k*13,seed,719),kind:DressingPoint['kind']=u<.5?'grass':u<.76?(painterly?'tallgrass':'grass'):u<.93?'flowers':(painterly?'pebbles':'grass');
   points.push({x,y:game.height(x,z),z,kind,scale:.95+hash(bx+k,bz,seed,727)*.4,tone:.22,hue:hash(Math.floor(x/9),Math.floor(z/9),seed,977)*.82+hash(bx+k,bz+k,seed,733)*.18});
   if(points.length>=lawn.maxPoints)return points;
  }
 }
 return points;
}
function painterCandidates(game:BiomeSceneGame,grid:EcologicalProvinceGrid,camera:{x:number;z:number},floor?:{cover:(x:number,z:number)=>number;stand?:(x:number,z:number)=>{species:string;open:number}}){
 const rules=BIOME_SCENE_RULES,cell=rules.painterCellMetres,cx=Math.floor(camera.x/cell),cz=Math.floor(camera.z/cell),radius=Math.ceil(rules.dressingRadiusMetres/cell),points:DressingPoint[]=[];
 for(let dz=-radius;dz<=radius;dz++)for(let dx=-radius;dx<=radius;dx++){
  const ix=cx+dx,iz=cz+dz,x=(ix+.12+hash(ix,iz,game.state.seed,7)*.76)*cell,z=(iz+.12+hash(ix,iz,game.state.seed,61)*.76)*cell,d=Math.hypot(x-camera.x,z-camera.z);
  if(d>rules.dressingRadiusMetres||!game.exploredAt(x,z))continue;
  // geology: boulders and rubble lie where scree aprons run out below cliffs (even on grades too steep for grass dressing), in the local rock's colour
  const geo=peekGeology(game.world as never),gq=geo?geo.rockAt(x,z):null,allowed=dressingGroundAllowed(game,x,z);
  if(gq&&gq.scree>.3&&hash(ix,iz,game.state.seed,521)<gq.scree*.62&&screeGroundAllowed(game,x,z)){
   points.push({x,y:game.height(x,z)-.06,z,kind:'rocks',scale:.9+hash(ix,iz,game.state.seed,533)*1.5*(.5+gq.scree*.6),tone:.3,hue:hash(ix,iz,game.state.seed,541),rockTint:gq.tint,steep:true});continue;
  }
  if(!allowed)continue;
  const profile=provinceAt(grid,x,z),art=BIOME_SURFACE_PROFILES[profile.kind],cond=ecologicalConditionsAt(grid,x,z);
  // density falls with distance so the far ring thins out instead of ending on a hard line
  let site:FloorSite=NO_SITE;
  if(floor){const cover=floor.cover(x,z),around=[floor.cover(x+9,z),floor.cover(x-9,z),floor.cover(x,z+9),floor.cover(x,z-9)];
   site={cover,edge:Math.max(...around,cover)-Math.min(...around,cover),soil:gq?Math.max(0,Math.min(1,gq.soil)):Math.max(0,Math.min(1,cond.soil)),slope:0,...(floor.stand?floor.stand(x,z):{})};}
  const density=Math.min(1,art.dressingDensity*(site.cover>.3?1.75:1.1))*(1-.55*Math.pow(d/rules.dressingRadiusMetres,2))*(floor?.35+.65*Math.min(1,site.soil*1.4):1);
  if(hash(ix,iz,game.state.seed,103)>density)continue;
  let bank=false;
  if(cond.moisture>.45)for(const [ax,az] of [[1,0],[-1,0],[0,1],[0,-1],[.7,.7],[-.7,-.7]]){const px=x+ax*rules.bankSearchMetres*.6,pz=z+az*rules.bankSearchMetres*.6;if(game.height(px,pz)<game.waterAt(px,pz)+.12){bank=true;break;}}
  const patch=hash(Math.floor(x/11),Math.floor(z/11),game.state.seed,977);
  // Do not seed green turf from the generic thin-soil or forest-edge rules on a bare erg.
  const floorSite=(game.state.worldOptions?.region??game.world.mapgen?.preset)==='desert'&&profile.kind==='arid'?NO_SITE:site;
  const form=painterForm(profile.kind,hash(ix,iz,game.state.seed,157),bank,cond.moisture,floorSite);
  points.push({x,y:game.height(x,z),z,kind:form,rockTint:gq&&(form==='rocks'||form==='pebbles')?gq.tint:undefined,scale:.72+hash(ix,iz,game.state.seed,211)*.5,tone:Math.pow(Math.max(0,Math.min(1,.95-cond.moisture*1.5+(hash(ix,iz,game.state.seed,331)-.5)*.3)),1.4),hue:patch*.82+hash(ix,iz,game.state.seed,401)*.18});
 }
 points.push(...villageLawnPoints(game,camera,'painterly'));
 return points.sort((a,b)=>Math.hypot(a.x-camera.x,a.z-camera.z)-Math.hypot(b.x-camera.x,b.z-camera.z)).slice(0,rules.painterMaxCandidates);
}
export function biomeDressingCandidates(game:BiomeSceneGame,grid:EcologicalProvinceGrid,camera:{x:number;z:number},quality:VegetationContext['quality'],style:VegetationStyle='classic',floor?:{cover:(x:number,z:number)=>number;stand?:(x:number,z:number)=>{species:string;open:number}}){
 if(quality==='low')return [];
 if(style==='painterly')return painterCandidates(game,grid,camera,floor);
 const rules=BIOME_SCENE_RULES,cell=rules.dressingCellMetres,cx=Math.floor(camera.x/cell),cz=Math.floor(camera.z/cell),radius=Math.ceil(rules.dressingRadiusMetres/cell),points:DressingPoint[]=[];
 for(let dz=-radius;dz<=radius;dz++)for(let dx=-radius;dx<=radius;dx++){
  if(points.length>=rules.dressingMaxCandidates)break;
  const ix=cx+dx,iz=cz+dz,x=(ix+.16+hash(ix,iz,game.state.seed)*.68)*cell,z=(iz+.16+hash(ix,iz,game.state.seed,59)*.68)*cell;
  if(Math.hypot(x-camera.x,z-camera.z)>rules.dressingRadiusMetres||!game.exploredAt(x,z)||!dressingGroundAllowed(game,x,z))continue;
  const profile=provinceAt(grid,x,z),art=BIOME_SURFACE_PROFILES[profile.kind];if(hash(ix,iz,game.state.seed,103)>art.dressingDensity)continue;
  let bank=false;
  if(profile.kind==='wetland')for(const [ax,az] of [[1,0],[-1,0],[0,1],[0,-1],[.7,.7],[-.7,-.7]]){
   const px=x+ax*rules.bankSearchMetres,pz=z+az*rules.bankSearchMetres;if(game.height(px,pz)<game.waterAt(px,pz)+.12){bank=true;break;}
  }
  points.push({x,y:game.height(x,z),z,kind:dressingForm(profile.kind,hash(ix,iz,game.state.seed,157),bank),scale:.72+hash(ix,iz,game.state.seed,211)*.42});
 }
 return [...villageLawnPoints(game,camera,'classic'),...points].slice(0,rules.dressingMaxCandidates);
}
/** Canopy cover from the living trees, 6 m cells, smoothed: 0 open ground .. 1 closed canopy. Drives the forest floor (ferns, moss, fungi, deadwood under canopy,
 * grass and flowers in clearings, bushes on the edge). Rebuilt only when the living-tree set changes. */
/** At very far zoom (eye more than 300 m from the focus) individual trees give way to the cheap crown blobs sooner: the hand-over radius shrinks smoothly to about a third at the 520 m orbit limit, so
 * the far-crown meshes (240 triangles each) are not drawn for ground that is a few pixels wide. Nothing changes below 300 m. */
export function farZoomDetail(lift:number){return lift<=300?1:Math.max(.3,1-(lift-300)/340);}
export class CanopyCover{
 private cells=new Map<number,number>();private key='';readonly cell=6;
 private idx(ix:number,iz:number){return (ix+4096)*8192+(iz+4096);}
 update(trees:readonly {x:number;z:number;amount:number;scale:number;planted?:boolean}[]){
  let alive=0,sum=0;for(const t of trees)if(t.amount>0||t.planted){alive++;sum+=t.x*.37+t.z*.73;}
  const key=`${trees.length}|${alive}|${Math.round(sum)}`;if(key===this.key)return;this.key=key;this.cells.clear();
  const c=this.cell;
  for(const t of trees){if(t.amount<=0&&!t.planted)continue;const r=3.4*t.scale*(t.planted?.5:1),cx=Math.floor(t.x/c),cz=Math.floor(t.z/c),span=Math.ceil(r/c);
   for(let dz=-span;dz<=span;dz++)for(let dx=-span;dx<=span;dx++){const px=(cx+dx+.5)*c,pz=(cz+dz+.5)*c,d=Math.hypot(px-t.x,pz-t.z);if(d>r+c*.5)continue;const k=this.idx(cx+dx,cz+dz);this.cells.set(k,Math.min(1,(this.cells.get(k)??0)+(1-Math.max(0,d-r*.4)/(r+c*.6))*.55));}}
 }
 cover=(x:number,z:number)=>{const ix=Math.floor(x/this.cell),iz=Math.floor(z/this.cell);let s=0;for(let dz=-1;dz<=1;dz++)for(let dx=-1;dx<=1;dx++)s+=(this.cells.get(this.idx(ix+dx,iz+dz))??0)*(dx||dz?.7:1.6);return Math.min(1,s/4.4);};
}
/** Where a tree grows, as the botanical forest reads it: ecological moisture and temperature, slope, soil depth (geology when the map has it: thin soil and scree
 * stunt and thin the stand), aspect and distance to water. */
export function treeSiteAt(game:BiomeSceneGame,grid:EcologicalProvinceGrid,x:number,z:number):TreeSite{
 const cond=ecologicalConditionsAt(grid,x,z),gx=(game.height(x+3,z)-game.height(x-3,z))/6,gz=(game.height(x,z+3)-game.height(x,z-3))/6,slope=Math.hypot(gx,gz),geo=peekGeology(game.world as never),gq=geo?geo.rockAt(x,z):null;
 const soil=gq?Math.max(0,Math.min(1,gq.soil*(1-.7*gq.scree))):Math.max(0,Math.min(1,cond.soil));
 // aspect: slopes facing the sun (south, +z in this world) bake dry; the far side stays cool and damp
 const aspect=slope>.02?Math.max(-1,Math.min(1,gz/Math.max(slope,.05)*Math.min(1,slope*4)*-1)):0;
 return {moisture:cond.moisture,temp:cond.temperatureOffsetCelsius,slope,soil,aspect,waterDist:cond.freshwaterDistanceMeters};
}
/** Acidity of the bedrock under a point, 0 (limestone) .. 1 (granite, sandstone, sand); .5 when the map has no geology layer. Weights are [sandstone, limestone, basalt, granite], the remainder shale. */
function acidityAt(game:BiomeSceneGame,x:number,z:number){const geo=peekGeology(game.world as never),gq=geo?geo.rockAt(x,z):null;if(!gq)return .5;const w=gq.weights,shale=Math.max(0,1-w[0]-w[1]-w[2]-w[3]);return Math.max(0,Math.min(1,w[0]*.75+w[1]*0+w[2]*.25+w[3]*1+shale*.45));}
/** The stand model's view of a point: the botanical site plus province kind, altitude above local water and bedrock acidity. */
export function standSiteAt(game:BiomeSceneGame,grid:EcologicalProvinceGrid,x:number,z:number):StandSite{
 const t=treeSiteAt(game,grid,x,z);return {...t,kind:provinceAt(grid,x,z).kind,alt:game.height(x,z)-game.waterAt(x,z),acid:acidityAt(game,x,z)};
}
/** Stand field for a world, or null when the world predates forestEcologyVersion 1 (old saves keep the per-tree species choice). */
export function standFieldFor(game:BiomeSceneGame,grid:EcologicalProvinceGrid):StandField|null{
 return game.world.options?.forestEcologyVersion===1?new StandField(game.state.seed,(x,z)=>standSiteAt(game,grid,x,z)):null;
}
// Tree positions, growth, age classes, wind lean and harvests still come from
// the standing forest. Both renderers use the same local family for each tree.
const desertCanopy:Partial<Record<ProvinceKind,VegetationProfile>>={
 wetland:{kind:'wetland',treeForms:{willow:.5,acacia:.22,palm:.28}},
 meadow:{kind:'meadow',treeForms:{willow:.1,acacia:.42,palm:.48}},
 'dry-scrub':{kind:'dry-scrub',treeForms:{acacia:.7,scrub:.3}},
 arid:{kind:'arid',treeForms:{acacia:.46,scrub:.54}},
};
function toBaseForm(f:string):BaseForm{return (f==='broadleaf'||f==='conifer'||f==='willow'||f==='acacia'||f==='palm'||f==='stunted'||f==='scrub'?f:'broadleaf') as BaseForm;}
/** Drop-in integration layer, not automatically mounted by importing it.
 * Construct/dispose on WorldView rebuild; sync at normal render cadence. */
export class BiomeSceneLayer {
 private grid:EcologicalProvinceGrid;private trees:BiomeVegetation|BotanicalForest;private dressing:BiomeDressing;private treeSet:TreeSet;private canopy=new CanopyCover();
 private logs:FellLogLayer;private treeIn=0;private dressingIn=0;private lastQuality='';private lastViewKey='';private lastBands:DrawBands|null=null;
 private style:VegetationStyle;
 /** ecological stands (new worlds); null keeps the original species choice */
 stands:StandField|null=null;
 /** cosmetic filler forest (painterly botanical set only); render-only, see fillerForest.ts */
 private lastDetail:TreeDetail|undefined;private filler:FillerForest|null=null;private fillerOut:{trees:FillerTree[];blobs:FillerBlob[]}={trees:[],blobs:[]};private buildingHash=new Map<number,{x:number;z:number;r:number}[]>();private buildingCount=-1;
 lastFiller:{detailEff:number;farEff:number;trees:number;blobs:number;deferred:number;treeCapped:boolean;blobCapped:boolean}|null=null;
 constructor(scene:THREE.Scene,game:BiomeSceneGame,grid:EcologicalProvinceGrid,style:VegetationStyle='classic',treeSet:TreeSet=loadTreeSet()){
  this.grid=grid;this.style=style;this.treeSet=treeSet;setTreeCut(treeSet==='facet');const seed=game.state.seed,desert=(game.state.worldOptions?.region??game.world.mapgen?.preset)==='desert';
  const profileAt=(x:number,z:number)=>{
   const p=provinceAt(grid,x,z);
   return desert?desertCanopy[p.kind]??p:p;
  };
  if(style==='painterly'&&treeSet!=='lobed'){const w=game.world.mapgen?.wind,wl=w?Math.hypot(w.x,w.z)||1:0;this.stands=standFieldFor(game,grid);
   this.trees=new BotanicalForest(scene,{seed,desert,cut:treeSet==='facet',ecology:this.stands??undefined,siteAt:(x,z)=>treeSiteAt(game,grid,x,z),baseFormAt:(id,x,z)=>{const p=profileAt(x,z);return {base:toBaseForm(resourceTreeForm(id,p,seed)),kind:p.kind};},wind:w?[w.x/wl,w.z/wl]:undefined,
    nearMetres:DETAIL_RULES.treeNear,farMetres:BIOME_VEGETATION_RULES.farMetres,lowFarMetres:BIOME_VEGETATION_RULES.lowFarMetres,stumpHeightScale:BIOME_VEGETATION_RULES.stumpHeightScale});
   this.filler=new FillerForest({seed,size:game.world.size,height:(x,z)=>game.height(x,z),waterAt:(x,z)=>game.waterAt(x,z),
    provinceAt:(x,z)=>{const p=provinceAt(grid,x,z);return {kind:p.kind,treeDensityPerHectare:p.treeDensityPerHectare};},
    soilAt:(x,z)=>{const geo=peekGeology(game.world as never),q=geo?geo.rockAt(x,z):null;return q?Math.max(0,Math.min(1,q.soil*(1-.7*q.scree))):null;},
    camps:game.world.camps??[],ecology:this.stands??undefined,baseFormAt:(id,x,z)=>toBaseForm(resourceTreeForm(id,profileAt(x,z),seed))});}
  else this.trees=new BiomeVegetation(scene,seed,profileAt,1,style);
  if((game.state as {away?:unknown}).away)this.filler=null; // nothing grows without air
  this.dressing=new BiomeDressing(scene,style,treeSet);this.logs=new FellLogLayer(scene);
 }
 setTime(t:number){this.trees.setTime(t);this.dressing.setTime(t);}
 setWind(k:number){this.trees.setWind(k);}
 setSun(dir:THREE.Vector3,strength:number,realShadows=false){this.trees.setSun(dir,strength,realShadows);}
 private bedKey='';private bed=new Set<number>();
 /** Where the roots were dug out with the ground: on an airport and between the rails. */
 private grubbed(game:BiomeSceneGame){
  const s=game.state as {airways?:unknown;trains?:{list:{line:number}[]}},key=(s.trains?.list??[]).map(t=>t.line).join(),cell=(x:number,z:number)=>Math.floor(x/3)*8192+Math.floor(z/3);
  if(key!==this.bedKey){this.bedKey=key;this.bed.clear();if(key)for(const c of routeCorridors(game as never)){if(!railLaid(c))continue;const t=trackOf(game as never,c);for(let q=0;q<=t.len;q+=1.5){const p=onTrack(t,q),nx=Math.cos(p.yaw)*1.4,nz=-Math.sin(p.yaw)*1.4;this.bed.add(cell(p.x+nx,p.z+nz));this.bed.add(cell(p.x-nx,p.z-nz));}}}
  const air=!!s.airways,rails=this.bed.size>0;return air||rails?(x:number,z:number)=>rails&&this.bed.has(cell(x,z))||air&&keptBare(game as never,x,z):undefined;
 }
 /** Hard filter for cosmetic filler: never within `buildingClearMetres` (plus the footprint) of a building, so a settlement that grows over the forest edge never has trees growing through it. */
 private nearBuilding(game:BiomeSceneGame){
  const rails=(game.state as {trains?:{list:unknown[]}}).trains?.list.length??0,stamp=game.state.buildings.length+rails*1e5;
  if(stamp!==this.buildingCount){this.buildingCount=stamp;this.buildingHash.clear();
   // nothing tall beside the rails either
   if(rails)for(const c of routeCorridors(game as never)){if(!railLaid(c))continue;const t=trackOf(game as never,c);for(let s=0;s<=t.len;s+=5){const p=onTrack(t,s),k=Math.floor(p.x/32)*8192+Math.floor(p.z/32),l=this.buildingHash.get(k),e={x:p.x,z:p.z,r:TRAINS.branches+.8};if(l)l.push(e);else this.buildingHash.set(k,[e]);}}
   for(const b of game.state.buildings){if(b.hp<=0)continue;const k=Math.floor(b.x/32)*8192+Math.floor(b.z/32),l=this.buildingHash.get(k),e={x:b.x,z:b.z,r:Math.hypot(b.w||0,b.d||0)/2+DRAW_DISTANCE_RULES.buildingClearMetres};if(l)l.push(e);else this.buildingHash.set(k,[e]);}}
  const air=!!(game.state as {airways?:unknown}).airways;return (x:number,z:number)=>{if(air&&keptBare(game as never,x,z,true))return true;const ix=Math.floor(x/32),iz=Math.floor(z/32);for(let dz=-1;dz<=1;dz++)for(let dx=-1;dx<=1;dx++){const l=this.buildingHash.get((ix+dx)*8192+iz+dz);if(l)for(const e of l)if(Math.hypot(e.x-x,e.z-z)<e.r)return true;}return false;};
 }
 /** `view` carries the draw-distance bands and a conservative frustum test; its `key` changes when the camera moved or turned enough to need a fresh far list. `prime` lifts the per-frame
  * time budget for generating filler chunks (first build after a world loads). Without `view` the original radii apply and no filler is drawn. */
 sync(game:BiomeSceneGame,camera:{x:number;z:number},quality:VegetationContext['quality'],dt:number,view?:{bands:DrawBands;/** floor (m) on how far trees are drawn: zooming out must never pull the tree edge in front of the visible ground */minFar?:number;inView?:(x:number,z:number,r:number)=>boolean;key?:string;prime?:boolean;detail?:TreeDetail;/** eye-to-focus metres and the grow-in scale for newly found ground (botanicalForest ForestContext) */lift?:number;reveal?:(x:number,z:number)=>number}){
  this.treeIn-=Math.max(0,dt);this.dressingIn-=Math.max(0,dt);const detail=view?.detail,changed=quality!==this.lastQuality,treeChanged=changed||detail!==this.lastDetail||(view?.bands!==undefined&&view.bands!==this.lastBands)||(view?.key!==undefined&&view.key!==this.lastViewKey);this.lastQuality=quality;this.lastDetail=detail;this.lastBands=view?.bands??null;this.lastViewKey=view?.key??'';
  let treeReport:ReturnType<BiomeVegetation['sync']>|undefined,dressingCount:number|undefined,changedAgain=false;
  const context:VegetationContext={noStump:this.grubbed(game),quality,detail:detail&&{nearMetres:detail.nearMetres,cardScale:detail.cardScale},camera,known:(x,z)=>game.exploredAt(x,z),inField:fieldClearingTest(game),marked:id=>game.chopMarks?.has(id)??false,lift:view?.lift,reveal:view?.reveal,...game.seasonMix()};
  if(this.treeIn<=0||treeChanged){
   const bands=view?.bands;
   if(bands){const tb=detail?treeBudget(bands,detail.step):null,low=detail?1:quality==='low'?.6:1;const floorFar=Math.min(bands.cameraFar*.92,view.minFar??0);context.farMetres=Math.max(floorFar,tb?tb.treeFar:bands.treeFar*low);context.fadeMetres=bands.fadeMetres;context.inView=view.inView;
    if(this.filler&&(tb?tb.fillerFar>0:bands.fillerFar>0)){
     this.filler.setSimTrees(game.state.trees);
     const r=this.filler.collect(camera,{detail:(tb?tb.fillerDetail:bands.fillerDetail*low)*(2+.5*Math.min(1,context.winter??0))*farZoomDetail(view?.lift??0),far:bands.fillerFar>0?Math.max(floorFar,tb?tb.fillerFar:bands.fillerFar*low):0,fade:bands.fadeMetres,maxTrees:tb?tb.fillerMaxTrees:Math.floor(bands.fillerMaxTrees*(quality==='low'?.5:1)),maxBlobs:tb?tb.fillerMaxBlobs:Math.floor(bands.fillerMaxBlobs*(quality==='low'?.5:1)),buildMs:view.prime?Infinity:3,inView:view.inView,exclude:this.nearBuilding(game)},this.fillerOut);
     context.filler={trees:this.fillerOut.trees,blobs:this.fillerOut.blobs,detailEff:r.detailEff,farEff:r.farEff};
     this.lastFiller={detailEff:r.detailEff,farEff:r.farEff,trees:this.fillerOut.trees.length,blobs:this.fillerOut.blobs.length,deferred:r.deferred,treeCapped:r.treeCapped,blobCapped:r.blobCapped};
     // chunks still being generated: look again next frame instead of waiting a full refresh
     if(r.deferred>0)changedAgain=true;
    }else this.lastFiller=null;}
   this.logs.sync(game.state.trees,camera);treeReport=this.trees.sync(game.state.trees,context);this.treeIn=changedAgain?.0:quality==='high'?BIOME_SCENE_RULES.treeRefreshSeconds:BIOME_SCENE_RULES.treeRefreshSecondsLow;}
  if(this.dressingIn<=0||changed){let floor:{cover:(x:number,z:number)=>number;stand?:(x:number,z:number)=>{species:string;open:number}}|undefined;if(this.style==='painterly'&&this.treeSet!=='lobed'){this.canopy.update(game.state.trees);floor=this.stands?{cover:this.canopy.cover,stand:(x:number,z:number)=>({species:this.stands!.at(x,z).primary,open:openAt(game.state.seed,x,z)})}:this.canopy;}
   /* zoomed far out the ground dressing is a pixel or two tall: none is built */const all=(game.state as {away?:unknown}).away||(view?.lift??0)>BIOME_SCENE_RULES.dressingMaxEyeMetres?[]:biomeDressingCandidates(game,this.grid,camera,quality,this.style,floor),points=quality==='high'?all:all.filter(pt=>!DETAILED_GRASS_KINDS.has(pt.kind as string));dressingCount=this.dressing.sync(points,context,(x,z)=>dressingGroundAllowed(game,x,z));this.dressingIn=BIOME_SCENE_RULES.dressingRefreshSeconds;}
  return {treeReport,dressingCount};
 }
 pickingSources(){return this.trees.pickingSources();}
 dispose(){this.trees.dispose();this.dressing.dispose();this.logs.dispose();}
}
