/**
 * Landing of a new people from beyond the edge (design section 4.4, "How"). Package C2.
 * A new society takes a free slot (appended below the cap, or a dead slot after resetSocietySlot proves it clean),
 * with a new name, its own outland language (outlandGenome, when state.languages exists), a generated civ, and the
 * real people and stores its party carries (ARRIVAL_BEHAVIOURS). By sea it comes ashore on its rumour's side using
 * the same placement pieces as the old sea landing (findDryFoundation, placementValid); on a pangaea map it walks
 * in from the map edge on that side. Seeded: every choice is hash32/makeRng over (seed, arrival id).
 */
import {whileLanding} from '../autoScope';
import {clearWildPlantStanding} from '../ecology';
import type {Game} from '../sim';
import type {ResKind,Tribe} from '../types';
import type {ArrivalKind,Rumour,RumourSide} from './schema';
import {ARRIVAL_BEHAVIOURS,announceArrival,BEHAVIOUR_RULES} from './behaviour';
import {ensureRecord} from './phase';
import {ARRIVAL_RULES} from './arrivals';
import {roomFor} from './room';
import {ruinsOf} from '../ruinsWorld';
import {calendar,foodDemand} from '../settlement';
import {secondsToSpring} from '../foodPlan';
import {yearScaleOf,seasonSecondsOf} from '../calendarPacing';
import {hash32,makeRng,pick} from '../rulerCore';
import {generateCiv} from '../civGenerator';
import {foundDynasty} from '../dynasty';
import {emptyLedger} from '../glory';
import {rulersEnabled,ensureRulers} from '../rulersRuntime';
import {ensureSkins} from '../skinState';
import {calmSkin} from '../naming/colours';
import {dressPeople,newcomerName} from '../naming/society';
import {skinFromCiv} from '../../scene/civSkin';
import {outlandGenome} from '../languages/genome';
import {LANG_CAP} from '../languages/schema';
import {notifySocietyEvent} from '../extensions';
import {lastWorldAge} from '../ladder/industry';
import {CITY_LEADERS,BUILDINGS} from '../constants';
import {resetSocietySlot,slotBlocker} from './slotReset';
import {SURVIVAL_RULES} from '../survivalNeeds';
import {nearestFreshWater} from '../waterWorks';
import {makingLandfall} from '../autoKnown';
import {insidePreparationFootprint} from '../sitePreparation';
import {generateRivalProfiles,COMPETENCE_AXES} from '../rivalCompetence';

export const LANDING_RULES={version:1,cap:ARRIVAL_RULES.slotCap,
 /** a new hall stands at least this far from every other hall */hallClear:110,preferredHallClear:220,settlementClear:75,
 /** search radius around each anchor */searchMetres:150,
 /** on foot the party starts this far from its hall, toward the edge it came from */walkInMetres:30,/** by boat they come up from the shore, if it lies within this */beachMetres:170} as const;
const COLORS=['#8a6a45','#4f6f8c','#7a4a52','#5a7a5c','#b88a3c','#6f6a78','#a4503a','#57807f'] as const;
const DIRS:Record<RumourSide,{x:number;z:number}>={n:{x:0,z:-1},s:{x:0,z:1},e:{x:1,z:0},w:{x:-1,z:0}};

/** Where the boats were drawn up: dry ground by open water that people can walk up from. */
function beachBy(g:Game,site:Point,d:Point):Point|null{
 let best:Point|null=null,score=Infinity;const sea=g.world.waterY;
 for(let k=0;k<32;k++){const a=k*Math.PI/16,ux=Math.cos(a),uz=Math.sin(a);
  for(let r=12;r<=LANDING_RULES.beachMetres;r+=6){const x=site.x+ux*r,z=site.z+uz*r;if(Math.abs(x)>g.world.size/2-12||Math.abs(z)>g.world.size/2-12)break;
   if(g.height(x,z)>g.waterAt(x,z)+.2)continue;if(Math.abs(g.waterAt(x,z)-sea)>.6)break; // a river or a lake is not the sea
   const p={x:site.x+ux*(r-7),z:site.z+uz*(r-7)};if(!g.walkable(p.x,p.z)||!g.workBoard.connected(g,p.x,p.z,site.x,site.z))break;
   const s=r-25*(ux*d.x+uz*d.z);if(s<score){score=s;best=p;}break;}}
 return best;
}
/** Whose fallen village they have settled beside, if any. */
export function ruinedNear(g:Game,site:Point):string|undefined{
 const old=ruinsOf(g).filter(r=>r.kind==='village'&&Math.hypot(r.x-site.x,r.z-site.z)<90)[0];if(!old)return undefined;
 return g.state.tribes.find(t=>t.id!==0&&t.id!==3&&!t.alive&&t.fallenT>0&&Math.abs(old.fell-t.fallenT)<1200)?.name??'an older people';
}
export type LandingResult={team:number;reused:boolean;kind:ArrivalKind;name:string;site:{x:number;z:number};byFoot:boolean;
 people:number[];carried:{food:number;wood:number;stone:number;copper:number};lang?:number};

const living=(g:Game,team:number)=>g.state.units.some(u=>u.team===team&&u.hp>0);
// Arriving colonists choose a viable site, not merely an unoccupied patch of coast.
const viableWater=(g:Game,x:number,z:number)=>g.state.survivalVersion!==1||!(g.world.waterBodies?.length)||!!nearestFreshWater(g,x,z,95);
type Point={x:number;z:number};
/** Territory is the real influence field, not simply the closest capital.
 * Check the whole founding footprint, including a small apron, AND live
 * buildings because the influence field can still be awaiting its next bake. */
export function arrivalGround(g:Game){
 const n=Math.round(Math.sqrt(g.territory.length)),cell=g.world.size/n,half=g.world.size/2;
 const owner=(x:number,z:number)=>g.territory[Math.floor((z+half)/cell)*n+Math.floor((x+half)/cell)];
 const settlements=g.state.buildings.filter(b=>b.hp>0&&g.tribe(b.team)?.alive&&b.team!==3);
 const centres:Point[]=settlements.filter(b=>b.type==='townhall');
 if(!settlements.some(b=>b.team===0&&b.type==='townhall'))centres.push(g.campOf(0));
 return (x:number,z:number,clear:number=LANDING_RULES.hallClear,/** nobody lives near, whatever a distant hall may claim */empty=0)=>{
  if(empty>0)return Math.abs(x)<half-24&&Math.abs(z)<half-24&&!settlements.some(b=>Math.hypot(b.x-x,b.z-z)<empty);
  if(centres.some(h=>Math.hypot(h.x-x,h.z-z)<clear)||settlements.some(b=>Math.abs(b.x-x)<LANDING_RULES.settlementClear&&Math.abs(b.z-z)<LANDING_RULES.settlementClear))return false;
  for(const dx of [-24,0,24])for(const dz of [-24,0,24]){
   if(Math.abs(x+dx)>=half||Math.abs(z+dz)>=half||owner(x+dx,z+dz)!==255)return false;
  }
  return true;
 };
}
/** Sample only nearby resources rather than scan the whole world for every
 * foundation candidate. The landing party surveys its catchment once. */
function resourceSurvey(g:Game){
 const bins=new Map<string,{timber:number;food:number;stone:number}>();
 for(const [nodes,kind] of [[g.state.trees,'timber'],[g.state.forage,'food'],[g.state.fish,'food'],[g.state.stones,'stone']] as const)for(const node of nodes){
  if(node.amount<=0)continue;
  const key=Math.floor(node.x/65)+','+Math.floor(node.z/65),b=bins.get(key)??{timber:0,food:0,stone:0};
  b[kind]++;bins.set(key,b);
 }
 return (x:number,z:number)=>{
  let timber=0,food=0,stone=0;
  const bx=Math.floor(x/65),bz=Math.floor(z/65);
  for(let ix=bx-1;ix<=bx+1;ix++)for(let iz=bz-1;iz<=bz+1;iz++){const b=bins.get(ix+','+iz);if(b){timber+=b.timber;food+=b.food;stone+=b.stone;}}
  return {timber,food,stone};
 };
}

/** Slots a dead society holds that may be reused now: dead, past grace, nobody left, not annexed, not marked unsafe. */
export function reusableSlots(g:Game,urgent=false):number[]{
 const c=g.state.civs,out:number[]=[];if(!c)return out;
 for(const t of g.state.tribes){
  if(t.id===0||t.id===3||t.alive||c.noReuse?.includes(t.id))continue;
  if((!urgent&&g.state.time-(t.fallenT||0)<ARRIVAL_RULES.graceSeconds)||slotBlocker(g,t.id))continue;
  out.push(t.id);
 }
 return out;
}
/** Free slots for the arrival check: room below the cap plus reusable dead slots. */
/** Left to itself the world takes as many peoples as its land holds, counted in the living; by hand the player may go on to `cap`. */
export const openSlots=(g:Game,cap?:number)=>cap===undefined?roomFor(g.state):Math.max(0,cap-g.state.tribes.length)+reusableSlots(g).length;

/** Map facts the landing needs: pangaea (arrive on foot) and how far inland a party settles. */
export function landingFrame(g:Game){
 const size=g.state.worldOptions?.size||1040,half=size/2,pangaea=g.state.worldOptions?.layout==='pangaea';
 // Survey progressively wider rings of the actual terrain. Never shrink the
 // original search area or change coordinates under an existing village.
 const base=pangaea?half*.72:Math.min(half*.8,(g.world.islandR||160)*.62);
 const progress=Math.min(1,Math.max((g.state.tribes[0]?.age??0)/5,g.state.time/14400));
 const reach=base+Math.max(0,half*.93-base)*progress;
 return {size,half,pangaea,reach};
}
function anchors(g:Game,side:RumourSide,kind:ArrivalKind,seed:number):{x:number;z:number}[]{
 const f=landingFrame(g),d=DIRS[side],r=makeRng(hash32(seed,'civs:anchor'));
 const base={x:d.x*f.reach,z:d.z*f.reach},out:{x:number;z:number}[]=[];
 const site=ARRIVAL_BEHAVIOURS[kind].site;
 if(site==='harbour'){const docks=[...(g.world.dockSites??[])].sort((a,b)=>Math.hypot(a.x-base.x,a.z-base.z)-Math.hypot(b.x-base.x,b.z-base.z));out.push(...docks.slice(0,3));}
 out.push(base);
 // the side's two shoulders, then the other sides: an arrival always tries its own side first
 const turn=(a:number)=>({x:Math.cos(a)*f.reach,z:Math.sin(a)*f.reach}),ang=Math.atan2(d.z,d.x),j=(r()-.5)*.3;
 out.push(turn(ang+.45+j),turn(ang-.45+j),turn(ang+Math.PI/2),turn(ang-Math.PI/2),{x:base.x*.5,z:base.z*.5});
 return out;
}
 /** A free and viable frontier, ranked by separation, resources and room
  * before settling. No diplomatic arrival is an automatic land grant. */
export const findArrivalSite=(g:Game,team:number,side:RumourSide,kind:ArrivalKind,seed:number):Point|null=>whileLanding(g,()=>makingLandfall(g,()=>arrivalSite(g,team,side,kind,seed)));
function arrivalSite(g:Game,team:number,side:RumourSide,kind:ArrivalKind,seed:number):Point|null{
 const L=LANDING_RULES,f=landingFrame(g),unclaimed=arrivalGround(g),resources=resourceSurvey(g),points=anchors(g,side,kind,seed);
 // Distant coasts/rivers are useful survey anchors even after world expansion.
 const home=g.campOf(0);
 const farCoast=[...(g.world.dockSites??[])].sort((a,b)=>Math.hypot(b.x-home.x,b.z-home.z)-Math.hypot(a.x-home.x,a.z-home.z));
 points.push(...farCoast.slice(0,8));
 // an island of one's own: the nearest to the side they come from first
 const isles=(g.world.mapgen?.isles??[]).filter(i=>i.settle).sort((a,b)=>(b.x*DIRS[side].x+b.z*DIRS[side].z)-(a.x*DIRS[side].x+a.z*DIRS[side].z));points.splice(hash32(seed,'isle')%2?0:1,0,...isles.map(i=>({x:i.x,z:i.z})));
 for(const clear of [L.preferredHallClear,L.hallClear]){
  const ok=(x:number,z:number)=>{
   if(Math.abs(x)>=f.half-30||Math.abs(z)>=f.half-30||!unclaimed(x,z,clear))return false;
   const r=resources(x,z);
   if(r.timber<2||clear===L.preferredHallClear&&(!r.stone||!r.food))return false;
   return viableWater(g,x,z)&&g.placementValid('townhall',x,z,team);
  };
  for(const a of points){const s=g.findDryFoundation('townhall',a.x,a.z,Math.min(L.searchMetres,clear===L.preferredHallClear?64:95),ok);if(s)return s;}
 }
 // Every shore is claimed, but a claim is not a village. People in need settle where no one lives, and the one who claims it must talk or fight.
 for(const empty of [130,95,70]){
  const ok=(x:number,z:number)=>Math.abs(x)<f.half-30&&Math.abs(z)<f.half-30&&unclaimed(x,z,0,empty)&&resources(x,z).timber>=2&&viableWater(g,x,z)&&g.placementValid('townhall',x,z,team);
  for(const a of points){const s=g.findDryFoundation('townhall',a.x,a.z,95,ok);if(s)return s;}
 }
 return null;
}
export function freshTribe(g:Game,id:number,name:string,seed:number,kind:ArrivalKind,prior?:Tribe):Tribe{
 const r=makeRng(hash32(seed,'civs:tribe')),b=ARRIVAL_BEHAVIOURS[kind],specs:ResKind[]=['food','wood','stone','copper'];
 const spec=pick(r,specs),lead=pick(r,CITY_LEADERS[spec]||CITY_LEADERS.wood),age=Math.max(0,(g.tribe(0)?.age??0)-1);
 const t:Tribe={id,name,short:name,color:COLORS[hash32(seed,'civs:color')%COLORS.length],food:0,wood:0,stone:0,copper:0,iron:0,age,
  aggro:b.aggro,expand:.6+r()*.5,tech:.45+r()*.35,lastRaid:g.state.time,thinkT:2+id*.4,alive:true,hostile:b.hostile,ally:false,spec,tradeCd:0,
  leader:lead.name,leaderTitle:lead.title,csType:lead.csType,tension:b.hostile?.6:0,tensionBand:0,spears:Math.min(4,b.fighters)*(kind==='seaRaiders'?1:2),bows:kind==='seaRaiders'?2:0,blades:0,fallenT:0,
  trust:b.trust,recoveryUntil:0,compactUntil:0,lastSettlement:g.state.time,seeds:0,animalProcessingVersion:1};
 // world-level version flags the other rivals carry (none of their stores or knowledge)
 const like=prior??g.state.tribes.find(x=>x.id!==0&&x.id!==3);
 if(like)for(const k of Object.keys(like))if(/Version$/.test(k)&&k!=='copperMetallurgyVersion')(t as unknown as Record<string,unknown>)[k]=(like as unknown as Record<string,unknown>)[k];
 // Each arrival owns its own ledger and brings a finite supply of drinking water.
 if(g.state.survivalVersion===1||like?.survival)t.survival={waterLiters:0,waterConsumedLiters:0,waterDeliveredLiters:0,waterLostLiters:0,fuelBurnedWood:0,waterShortageSeconds:0,coldExposurePersonSeconds:0};
 return t;
}
function uniqueName(g:Game,base:string,seed:number){
 let n=base;for(let i=1;g.state.tribes.some(t=>t.alive&&t.name===n)&&i<8;i++)n=base+['ar','en','ok','ul','is','an','or'][(hash32(seed,'civs:name',i))%7];return n;
}

/**
 * Lands the people a rumour announced. Returns null (nothing changed) when no slot is free or no site passes.
 * A dead slot is reset first; if the reset cannot prove the slot clean it is marked noReuse and this landing
 * tries the next free slot (decision D5 fallback b).
 */
export const strengths=['Weak','Medium','Strong','Powerful','Dominating','Random'] as const;
export type Strength=typeof strengths[number];
export const landArrival=(g:Game,rumour:Rumour,strength?:Strength,peerSize=0,nearPlayerShore=false,cap?:number):LandingResult|null=>whileLanding(g,()=>comeAshore(g,rumour,strength,peerSize,nearPlayerShore,cap));
function comeAshore(g:Game,rumour:Rumour,strength?:Strength,peerSize=0,nearPlayerShore=false,cap?:number):LandingResult|null{
 const c=g.state.civs;if(!c)return null;
 const kind=rumour.kind,seed=hash32(g.state.seed,'civs:landing',rumour.id),base=ARRIVAL_BEHAVIOURS[kind];
 const rank=strength==='Random'?hash32(seed,'strength')%5:strength?strengths.indexOf(strength):-1;
 const b=rank<0?{...base,stores:{...base.stores}}:{...base,workers:[3,6,9,12,16][rank],fighters:[1,2,4,7,12][rank],fort:rank>=2,
  stores:{food:[120,300,600,1000,1600][rank],wood:50+rank*65,stone:20+rank*45,copper:rank*8}};
 if(peerSize>0){
  b.fighters=Math.max(4,Math.ceil(peerSize/5));b.workers=Math.max(9,peerSize-b.fighters);
  b.stores.food=Math.max(b.stores.food,peerSize*65*yearScaleOf(g.state));b.stores.wood=Math.max(b.stores.wood,peerSize*18);b.stores.stone=Math.max(b.stores.stone,peerSize*7);
 }
 const civ=generateCiv(hash32(g.state.seed,'civs:outland',rumour.id),rumour.id,hash32(seed,'mode')%2?'generated':'free');
 const sounds=skinFromCiv(civ).grammar??'skoldar',name=g.state.languages?newcomerName(g.state,sounds,hash32(seed,'name')):uniqueName(g,civ.name,seed); // named in its own sounds
 // a slot: room below the cap first (no reset needed), else a dead slot that resets clean
 let team=-1,reused=false,prior:Tribe|undefined;
 const most=cap??(peerSize>0||roomFor(g.state)>0?ARRIVAL_RULES.handCap:g.state.tribes.length),full=g.state.tribes.length>=most;
 if(!full&&(cap!==undefined||g.state.tribes.length<LANDING_RULES.cap||!reusableSlots(g,peerSize>0).length)){team=g.state.tribes.length;}
 else for(const slot of reusableSlots(g,peerSize>0)){
  const r=resetSocietySlot(g,slot);
  if(r.ok){team=slot;reused=true;prior=g.state.tribes[slot];break;}
  (c.noReuse??=[]).includes(slot)||c.noReuse.push(slot);
 }
 if(team<0&&!full)team=g.state.tribes.length;
 if(team<0)return null;
 const t=freshTribe(g,team,name,seed,kind,prior);
 if(reused)g.state.tribes[team]=t;else g.state.tribes.push(t);
 // The old nearPlayerShore flag used to force rivals into the player's
 // hinterland. Keep the API for saved callers, but never override vacancy.
 void nearPlayerShore;
 let site=findArrivalSite(g,team,rumour.side,kind,seed);
 for(const side of ['n','s','e','w'] as const)if(!site&&side!==rumour.side)site=findArrivalSite(g,team,side,kind,seed);
 const playerAge=g.tribe(0).age;
 if(rank>=0)t.age=Math.max(0,Math.min(lastWorldAge(g.state),playerAge+[-1,0,0,1,2][rank]));
 else if(!g.state.tribes.some(r=>r.id!==0&&r.id!==3&&r.id!==team&&r.alive&&r.age>=playerAge))t.age=playerAge;
 if(!site){
  if(reused){g.state.tribes[team]={...t,alive:false,fallenT:g.state.time-ARRIVAL_RULES.graceSeconds};}else g.state.tribes.pop();
  return null;
 }
 const f=landingFrame(g),d=DIRS[rumour.side];
 // stores: exactly what the party carries
 t.food=b.stores.food;t.foodLots={provisions:b.stores.food};t.wood=b.stores.wood;t.stone=b.stores.stone;t.copper=b.stores.copper;
 if(t.survival)t.survival.waterLiters=(b.workers+b.fighters)*SURVIVAL_RULES.waterLitersPerPersonSecond*SURVIVAL_RULES.startingWaterSeconds;
 // Established frontier farmers bring seed and inherited cultivation knowledge, not harvested crops.
 // Everyone who comes to stay brings seed and knows how to sow it; only raiders come for what others grew.
 const settlers=kind!=='seaRaiders',band=b.workers+b.fighters;
 if(peerSize>0||settlers){t.seeds=Math.max(24,Math.ceil(Math.max(peerSize,band)*3));t.cultivated=['grain'];}
 if(g.state.rivalCompetence){const profile=generateRivalProfiles(seed,[team])[String(team)];
  if(peerSize>0)for(const axis of COMPETENCE_AXES)profile[axis]=Math.max(profile[axis],rank>=3?.7:.6);
  g.state.rivalCompetence.profiles[String(team)]=profile;
 }
 // skin: the new people's own look
 const sk=ensureSkins(g.state);const look=calmSkin(skinFromCiv(civ));if(!Object.entries(sk.slots).some(([k,s])=>k!==String(team)&&s.id===look.id))sk.slots[String(team)]=look;dressPeople(g.state,team);
 const camp=g.world.camps.find(x=>x.team===team);if(camp){camp.x=site.x;camp.z=site.z;}
 // This party arrives from an established settlement with its own hall.
 if(g.state.stoneCampVersion===1&&t.age===0)t.stoneStage=1;
 const hall=g.makeBld('townhall',site.x,site.z,team);g.state.buildings.push(hall);
 const hutAt=g.findDryFoundation('hut',site.x+9,site.z+5,32,(x,z)=>g.placementValid('hut',x,z,team),[{x:site.x,z:site.z,w:BUILDINGS.townhall.w,d:BUILDINGS.townhall.d}]);
 if(hutAt)g.state.buildings.push(g.makeBld('hut',hutAt.x,hutAt.z,team));
 if(b.fort){const tw=g.findDryFoundation('watchtower' as never,site.x-10,site.z-8,30,(x,z)=>g.placementValid('watchtower' as never,x,z,team));if(tw)g.state.buildings.push(g.makeBld('watchtower' as never,tw.x,tw.z,team));}
 if(rank>=1||peerSize>0){
  for(let i=0;i<Math.ceil((b.workers+b.fighters)/4)-1;i++){
   const a=i*2.4,spot=g.findDryFoundation('hut',site.x+Math.cos(a)*(18+i),site.z+Math.sin(a)*(18+i),40,(x,z)=>g.placementValid('hut',x,z,team));
   if(spot)g.state.buildings.push(g.makeBld('hut',spot.x,spot.z,team));
  }
 }
 if(peerSize>0){
  // The landing includes a small, proportional starter settlement. Construction
  // is paid from the actual founding kit; empty plots still need seed and labour.
  const types=[...Array.from({length:Math.max(3,Math.ceil(peerSize/3))},()=>'farm' as const),
   ...Array.from({length:Math.max(1,Math.ceil(peerSize/25))},()=>'warehouse' as const),'hearth','workshop',...Array.from({length:Math.max(1,Math.ceil(peerSize/24))},()=>'grindingStone' as const),...Array.from({length:Math.max(1,Math.ceil(peerSize/24))},()=>'oven' as const),'well'] as const;
  for(const [i,type] of types.entries()){
   const cost=BUILDINGS[type];if(t.wood<cost.wood||t.stone<cost.stone)continue;
   const a=i*2.39996,spot=g.findDryFoundation(type,site.x+Math.cos(a)*32,site.z+Math.sin(a)*32,65,(x,z)=>g.placementValid(type,x,z,team));
   if(spot){g.state.buildings.push(g.makeBld(type,spot.x,spot.z,team));t.wood-=cost.wood;t.stone-=cost.stone;}
  }
 }
 // A small band lays out its first plots and a fire before anything else. Plots are bare ground: they still need sowing, weeding and a season.
 else if(settlers)for(const [i,type] of [...Array.from({length:Math.max(2,Math.ceil(band/3))},()=>'farm' as const),'hearth' as const].entries()){
  const a=i*2.39996,spot=g.findDryFoundation(type,site.x+Math.cos(a)*24,site.z+Math.sin(a)*24,60,(x,z)=>g.placementValid(type,x,z,team));if(spot)g.state.buildings.push(g.makeBld(type,spot.x,spot.z,team));
 }
 // what stood where they built was felled and picked up for it
 for(const b of g.state.buildings)if(b.team===team)for(const [list,into] of [[g.state.trees,'wood'],[g.state.stones,'stone'],[g.state.forage,null]] as const)for(const n of list)if(n.amount>0&&(n.kind==='tree'||n.kind==='stone'||n.kind==='forage')&&insidePreparationFootprint(b,n)){if(into){t[into]+=n.amount;n.amount=0;}else clearWildPlantStanding(g,n);}
 g.state.walkDirty=true;
 const byFoot=f.pangaea,people:number[]=[];
 const from=byFoot?{x:site.x+d.x*LANDING_RULES.walkInMetres,z:site.z+d.z*LANDING_RULES.walkInMetres}:site;
 const start=byFoot?(g.walkable(from.x,from.z)?from:site):beachBy(g,site,d)??site;
 for(let i=0;i<b.workers+b.fighters;i++){
  const a=i*2.399,r=peerSize?7+Math.sqrt(i)*2:3+i*.6,x=start.x+Math.cos(a)*r,z=start.z+Math.sin(a)*r;
  const valid=g.walkable(x,z),u=g.spawnUnit(i<b.workers||settlers?'worker':'spearman',valid?x:start.x,valid?z:start.z,team);
  u.homeHall=hall.id;if(g.state.clothingVersion===1)u.garment={item:'skinClothes',condition:.35+((u.id*37)%41)/100};if(start!==site){u.order='move';u.tx=site.x+Math.cos(a)*5;u.tz=site.z+Math.sin(a)*5;u.workReason=byFoot?'Walking in from beyond the edge':'Coming up from the boats';}else u.order='idle';
  people.push(u.id);
 }
 // FOOD2: a party that lands in autumn or winter has sailed with provisions for the winter (the all-societies rule: a landing in winter starved in seed 1,
 // 90 food for six people with no forage until spring). Never in spring or summer, when land and fields are theirs to work; never less than the base stores.
 // And nobody who means to stay sets out without food to reach a first harvest: of 160 small peoples that landed with less in long test worlds, 132 starved.
 {const c=calendar(g),S=seasonSecondsOf(g.state),harvest=c.phase===0?c.remaining+S:c.phase===1?c.remaining+4*S:c.phase===2?c.remaining+3*S:c.remaining+2*S; // sown in spring, reaped as autumn begins; summer is too late to sow
  const until=settlers?harvest*.85:c.phase>=2?secondsToSpring(g)*1.3:0,need=Math.ceil(foodDemand(g,team,3)*until);if(need>t.food){t.food=need;t.foodLots={provisions:need};}}
 // rulers: a society record of their own, from their generated civ (never a copy of a dead people's)
 if(rulersEnabled(g)){const R=ensureRulers(g);if(R){R.societies[String(team)]={civ,dynasty:foundDynasty(civ.ruler.seed,String(team)),ledger:emptyLedger(),greatEmerged:0};}}
 // language: an outland stock, far from every map language
 let lang:number|undefined;const L=g.state.languages;
 if(L&&L.langs.length<LANG_CAP){lang=L.nextId++;L.langs.push(outlandGenome(g.state.seed,lang,rumour.id,f.size,name));L.byTeam[String(team)]=lang;}
 // civ record: an outland people, arriving, with its kind, motive and the player's offer
 const prev=c.records.findIndex(r=>r.team===team);if(prev>=0)c.records.splice(prev,1);
 const rec=ensureRecord(c,team,g.state.time,'outland',rumour.id);rec.kind=kind;
 rec.motive=(kind==='landSeekers'?'land':kind==='tradersPost'?'port':kind==='exiles'?'exile':kind==='seaRaiders'?'prestige':'defence');
 rec.offer={until:g.state.time+BEHAVIOUR_RULES.offerSeconds};
 if(kind==='exiles'){const known=g.state.tribes.filter(x=>x.alive&&x.id!==0&&x.id!==3&&x.id!==team&&(g.state.contacts??[]).includes(x.id)).map(x=>x.id);if(known.length)rec.offer.claim=known[hash32(seed,'claim')%known.length];}
 notifySocietyEvent(g,{kind:'hallFounded',team,hallId:hall.id,via:'landed'});
 announceArrival(g,team,kind,rumour.why,ruinedNear(g,site));
 return {team,reused,kind,name,site,byFoot,people,carried:{...b.stores,wood:t.wood,stone:t.stone,food:t.food},...(lang!==undefined?{lang}:{})};
}
