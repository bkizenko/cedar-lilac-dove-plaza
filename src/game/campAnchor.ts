import {clanCamp} from './nomads';
import{inheritedCommunityCaches,primaryCommunityHome}from'./communityCaches';
import type {Game} from './sim';
import type {Building,Unit} from './types';
import {connectedForUnit} from './waterTravel';
import {nearbyStepBuildings,stepBuildingFamily} from './buildingQueries';
import {preciseSegmentClear} from './routeProgress';
/** Camp identity survives loss of architecture. Stores are the society's existing
 * finite inventory, not a second stockpile or a virtual completed building. */
export const CAMP_RULES={version:1,unbuiltGeneration:10,deliveryRadiusMeters:3,peopleSupported:5} as const;
export type CampAnchor={kind:'camp';team:number;x:number;z:number;y:number;radius:number};
export type SupplyDrop=Building|CampAnchor;
export function campAnchor(g:Game,team:number):CampAnchor|null {
 const c=clanCamp(g,team)||g.state.campSites?.find(c=>c.team===team)||g.world.camps.find(c=>c.team===team);
 if(!c||!g.tribe(team)?.alive)return null;
 return {kind:'camp',team,x:c.x,z:c.z,y:g.height(c.x,c.z),radius:CAMP_RULES.deliveryRadiusMeters};
}
const ownedSupply=(b:Building,team:number)=>b.team===team&&
 (['townhall','warehouse','cornerstone'].includes(b.type)||team===3&&b.raiderCamp===true);
/** A quay with its own warehouse takes goods in at the water. */
const quayStore=(g:Game,b:Building)=>b.type==='dock'&&!!g.state.naval?.ports.some(p=>p.dockId===b.id&&p.works.warehouse);
export function supplyDrops(g:Game,team:number):SupplyDrop[]{
 const buildings=(team===3?g.state.buildings:stepBuildingFamily(g,'ordinarySupply')).filter(b=>(ownedSupply(b,team)||b.team===team&&b.hp>0&&quayStore(g,b))&&g.finished(b));
 // A functioning hall supersedes the original camp's communal cache.
 const camp=primaryCommunityHome(g,team)?.kind==='camp'?campAnchor(g,team):buildings.some(b=>b.type==='townhall')?null:campAnchor(g,team);
 const inherited=inheritedCommunityCaches(g,team).filter(p=>p.kind==='camp').map(p=>({kind:'camp' as const,team,x:p.x,y:p.y,z:p.z,radius:CAMP_RULES.deliveryRadiusMeters}));
 return camp?[...buildings,camp,...inherited]:[...buildings,...inherited];
}
/** The coarse grid can close an alley that still fits a carrier. An ordinary
 * load already at an owned store may use the physically clear frontage. */
function reachedCargoFrontage(g:Game,u:Unit,b:Building){
 if(u.order!=='return'||u.type!=='worker'||u.militia||u.prisoner||u.recalled||u.emergency||
    u.standingGuard||u.escortId!==undefined||u.productionProjectId!==undefined||u.boat||u.haulage==='canoe'||
    u.hullRecovery||u.townResourceDelivery||u.packJourneySupplies||
    !ownedSupply(b,u.team)&&!(b.team===u.team&&quayStore(g,b))||!g.finished(b)||u.carry<=0&&!u.itemCargo)return null;
 const clearance=.001;
 const halfWidth=b.w*.4+u.r+clearance,halfDepth=b.d*.4+u.r+clearance;
 const dx=u.x-b.x,dz=u.z-b.z;
 if(Math.abs(dx)<halfWidth&&Math.abs(dz)<halfDepth)return null;
 const x=b.x+Math.max(-halfWidth,Math.min(halfWidth,dx));
 const z=b.z+Math.max(-halfDepth,Math.min(halfDepth,dz));
 if(Math.hypot(x-u.x,z-u.z)>1.8-clearance||!g.canStep(u,u.x,u.z)||!preciseSegmentClear(g,u,x,z))return null;
 return {x:u.x,z:u.z};
}

export function supplyApproach(g:Game,u:Unit,drop:SupplyDrop){
 if(drop.kind!=='camp')return g.interactionSpot(u,drop)??reachedCargoFrontage(g,u,drop);
 let best:{x:number;z:number}|null=null,dist=Infinity;
 for(const radius of [0,drop.radius])for(let i=0;i<(radius?16:1);i++){
  const a=i*Math.PI/8,x=drop.x+Math.cos(a)*radius,z=drop.z+Math.sin(a)*radius;
  if(!g.walkable(x,z)||!connectedForUnit(g,u,x,z))continue;
  if(nearbyStepBuildings(g,x,z,u.r,g.navigationRevision()).some(b=>Math.abs(x-b.x)<b.w*.4+u.r&&Math.abs(z-b.z)<b.d*.4+u.r&&g.solidBuilding(b)))continue;
  const d=Math.hypot(x-u.x,z-u.z);if(d<dist){best={x,z};dist=d;}
 }
 return best;
}
/** PERF3: "is this unit standing at any of its society's supply entrances". Shared-routes worlds skip a drop the unit is nowhere near before computing its frontage spot (the per-unit
 * interactionSpot cache holds one building, so asking about every storehouse in turn recomputed 32 samples per drop per call). Both tests are exact: a reached building needs the unit inside its
 * frontage envelope (footprint half-size plus 3.05 m), a reached camp needs it within the camp's delivery ring plus the 1 m arrival radius. Other worlds run the original loop. */
export function atSupplyDrop(g:Game,u:Unit,team=u.team):boolean{
 return reachedSupplyDrop(g,u,team)!==undefined;
}
export function reachedSupplyDrop(g:Game,u:Unit,team=u.team):SupplyDrop|undefined{
 const near=g.state.worldOptions?.flowFieldVersion===1;
 for(const drop of supplyDrops(g,team)){
  if(near){
   if(drop.kind==='camp'){if(Math.hypot(u.x-drop.x,u.z-drop.z)>drop.radius+1.01)continue;}
   else{const reach=Math.max(u.r,.45)+2.7;if(Math.abs(u.x-drop.x)>drop.w*.4+reach||Math.abs(u.z-drop.z)>drop.d*.4+reach)continue;}
  }
  const p=supplyApproach(g,u,drop);
  if(p&&supplyReached(g,u,drop,p))return drop;
 }
}
export function supplyReached(g:Game,u:Unit,drop:SupplyDrop,spot:{x:number;z:number}){
 return drop.kind==='camp'?Math.hypot(u.x-spot.x,u.z-spot.z)<=1:g.buildingWorkReached(u,drop);
}
/** Another body standing on a building's frontage spot blocks it physically
 * (escort and captive, guards and a returning raider all aim at the same
 * nearest spot). Near such a crowd, walk to the nearest free frontage instead;
 * any frontage sample counts as reaching the building. */
const frontageTaken=(g:Game,u:Unit,p:{x:number;z:number})=>g.state.units.some(o=>o!==u&&o.hp>0&&!o.boat&&Math.hypot(o.x-p.x,o.z-p.z)<=1.2);
export function uncrowdedApproach(g:Game,u:Unit,b:Building,spot:{x:number;z:number}){
 if(Math.hypot(u.x-spot.x,u.z-spot.z)>6||!frontageTaken(g,u,spot))return spot;
 let best:{x:number;z:number}|null=null,score=Infinity;
 for(let i=0;i<16;i++){const a=i*Math.PI/8,p=g.interactionSpot({...u,x:b.x+Math.sin(a)*40,z:b.z+Math.cos(a)*40},b);if(!p||frontageTaken(g,u,p))continue;const d=Math.hypot(p.x-u.x,p.z-u.z);if(d<score){score=d;best=p;}}
 return best||spot;
}
