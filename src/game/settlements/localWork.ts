import {matchesWorkplace} from '../workplaceTypes';
import type {Game} from '../sim';
import type {Unit,Building,BldType,Cost,ResKind} from '../types';
import {BUILDINGS,LUMBER_R,QUARRY_R,DOCK_R} from '../constants';
import {buildingCost,orderConstruction} from '../construction';
import {hasConstructionWork} from '../constructionTargets';
import {availableToPlanner} from '../workCommitments';
import {calendar,farmAvailable,isDependent,reserveSeconds,sowingStillPays,foodDemandForResidents,farmHarvestEstimate} from '../settlement';
import {onGuardDuty} from '../guardDuty';
import {buildingEraIssue} from '../methodGates';
import {aisleQuote} from '../forces/buildings';
import {FOOD_ROOM,storeFoodRoom} from '../storeRoom';
import {STORE_PLAN_RULES} from '../storePlanning';
import {policyFor} from '../realm/policy';
import {capLeft} from '../realm/intents';
import type {StewardPolicy} from '../realm/schema';
import {seasonSecondsOf,yearSecondsOf,yearScaleOf} from '../calendarPacing';
import {buildingsIn,closestHall,hallsOf} from '../realm/regions';
import {planHomeFloor} from '../autoGrowth';
import {ERA_UPGRADE_RULES} from '../buildingFabric';
import {hearthOf,householdMembers,readyToMoveHousehold} from './hearthCap';
import {settlerCrew} from './volunteers';
import {dispatchFounders} from './foundingCard';
import {specialityFamily} from './speciality';
import {siteReachable} from './siteReach';
import {fileReport} from '../realm/reports';
import {beginProduction,productionIssue,PRODUCTION_RECIPES,productionSlots,occupiedProductionSlots,type ProductionRecipe} from '../production';
import {breadCapacity} from '../foodCapacity';
import {freshWaterNearby} from '../waterNearby';
import {poweredWatermillSpot} from '../autoWatermill';
import {FOOD_NOURISHMENT,foodInventory} from '../pantry';
import {housingAdoptionIssue,knowsHousing} from '../housing';
import {localAuto,localTownFoodEmergency} from './localPolicy';
import {localFoodBalance} from './economy';
import {habitatAt,soilQuality} from '../ecology';
export {localAuto};

type Point={x:number;z:number};
type Need={type:BldType;score:number;why:string;anchors?:Point[]};
const distance=(a:Point,b:Point)=>Math.hypot(a.x-b.x,a.z-b.z);
const ready=(g:Game,u:Unit)=>u.team===0&&u.hp>0&&u.type==='worker'&&!isDependent(g,u)&&!u.selected&&!u.militia&&!u.prisoner&&
 !u.target&&!u.tradeCargoPending&&!u.tradeReservation&&!onGuardDuty(g,u)&&availableToPlanner(u)&&
 (u.order!=='gather'||!u.foodRole&&(u.job!=='food'||reserveSeconds(g)>300)&&(!u.node||'kind' in u.node&&u.node.kind!=='building'));

/** One project at a time. A hall itself sleeps eight. Empty beds are not a
 * reason to keep building huts, and a full hearth ceiling needs amenities. */
export function townNeeds(g:Game,h:Building,local:Building[],policy?:StewardPolicy):Need[]{
 const row=hearthOf(g,h.id);if(!row||!row.residents)return[];
 const rec=g.state.settlements?.halls.find(r=>r.hall===h.id);
 const family=specialityFamily(rec?.speciality)??specialityFamily(policy?.speciality);
 const s=g.state,t=g.tribe(0),phase=calendar(g).phase,n=row.residents;
 const count=(k:BldType)=>local.filter(b=>matchesWorkplace(b.type,k)).length;
 const nearby=(p:Point)=>distance(h,p)<74&&g.exploredAt(p.x,p.z);
 const timber=s.trees.filter(n=>n.amount>0&&nearby(n));
 const rock=s.stones.filter(n=>n.amount>0&&nearby(n));
 const fish=s.fish.filter(n=>n.amount>0&&nearby(n));
 const sites=(type:BldType)=>local.filter(b=>b.type===type);
 const unserved=(nodes:Point[],type:BldType,reach:number)=>nodes.filter(p=>!sites(type).some(b=>distance(b,p)<=reach));
 const timberNew=unserved(timber,'lumber',LUMBER_R).slice(0,12);
 const rockNew=unserved(rock,'quarry',QUARRY_R).slice(0,8);
 const fishNew=unserved(fish,'dock',DOCK_R).slice(0,8);
 // A exhausted quarry or lumber camp shouldn't block access to new ground.
 const timberWorking=sites('lumber').some(b=>timber.some(n=>distance(b,n)<=LUMBER_R));
 const quarryWorking=sites('quarry').some(b=>(b.excavation?.remaining??0)>0||rock.some(n=>distance(b,n)<=QUARRY_R));
 const dockWorking=sites('dock').some(b=>fish.some(n=>distance(b,n)<=DOCK_R));
 const clay=!!s.clay?.deposits.some(d=>d.remaining>0&&d.surveyedBy.includes(0)&&nearby(d));
 const meat=(t.items?.rawMeat??0)+(foodInventory(t).fish??0);
 const balance=localFoodBalance(g,h);
 const localShort=balance.hasFoodHistory&&balance.localFood<balance.demandPerMinute*.8;
 const emergency=localTownFoodEmergency(g,h.id)===true;
 const cold=phase===3,short=emergency||localShort,ceiling=row.housing>=row.ceiling&&row.room<=1;
 const needs:Need[]=[];
 const want=(type:BldType,score:number,why:string,anchors?:Point[],max=1)=>{
  if(count(type)>=max||buildingEraIssue(g,type)||emergency&&score<78)return;
  needs.push({type,score,why,anchors});
 };
 if(row.housing<=n+Math.max(3,Math.floor(n/5))){ // build ahead of the people: a town with no bed free gets no newcomers and no children
  const advanced=n>=8&&!housingAdoptionIssue(g)&&s.units.some(u=>u.homeHall===h.id&&knowsHousing(u));
  if(advanced)want('house',row.room<=1?128:73,'Build a larger family home',undefined,count('house')+1);
  want('hut',row.room<=1?125:65,'Shelter for growing households',undefined,count('hut')+1);
 }
 const foodFirst=!family||family==='fields'||family==='wilds'||family==='hearth';
 const fields=local.filter(b=>b.type==='farm'&&b.hp>0);
 // fields for the people it means to have, not only for those it has: every bed standing free will be filled by somebody hungry
 const annual=foodDemandForResidents(g,s.units.filter(u=>u.homeHall===h.id),0,0)*yearSecondsOf(g.state)*Math.max(1.1,Math.min(1.6,(row.housing+3)/Math.max(1,n)));
 const expected=fields.reduce((sum,b)=>sum+farmHarvestEstimate(g,b,1,1,1),0);
 const forecastTarget=annual*(foodFirst?1.4:.8);
 if(t.cultivated?.length&&sowingStillPays(g)&&(t.seeds??0)>=4&&expected<forecastTarget)
  want('farm',!count('farm')||short?118:foodFirst?100:72,'Grow food for this town',undefined,count('farm')+1);
 if(!count('well')&&!count('cistern')&&!count('greatCistern')&&!freshWaterNearby(g,h))want('well',ceiling?119:84,'A local source of drinking water');
 if(fishNew.length&&(!dockWorking||family==='wilds'&&fishNew.length>=4&&n>=12&&count('dock')<3))
  want('dock',family==='wilds'||family==='timber'||short?109:foodFirst?96:79,'Reach the fishing grounds',[...(g.world.dockSites??[]).filter(p=>nearby(p)&&fishNew.some(f=>distance(f,p)<=DOCK_R+7)),...fishNew],count('dock')+1);
 if(timberNew.length>=4&&(!timberWorking||family==='timber'&&n>=12&&count('lumber')<3))
  want('lumber',family==='timber'?114:80,'Shorter timber work beside the trees',timberNew,count('lumber')+1);
 if(rockNew.length>=2&&(!quarryWorking||family==='stone'&&n>=12&&count('quarry')<3))
  want('quarry',family==='stone'?114:74,'Work the local stone outcrop',rockNew,count('quarry')+1);
 if(n>=3||cold||meat>0)want('hearth',cold||meat>0||short||family==='hearth'?112:81,'Cook meals and warm the town');
 if(n>=4){
  const stores=local.filter(b=>b.type==='warehouse');
  // Existing warehouse expansions count by footprint, not simply by the
  // number of little huts. Add covered storage as the local harvest grows.
  const storage=stores.reduce((sum,b)=>sum+storeFoodRoom(b)*yearScaleOf(g.state),0);
  // the homes keep their own share; a second shared store only for a town of ten homes or more (a standing one is enlarged by planFacilityScale)
  const homes=count('hut')+count('house'),allowed=Math.max(1,Math.floor(homes/STORE_PLAN_RULES.homesPerStore));
  if(stores.length<allowed&&storage+homes*FOOD_ROOM.home*yearScaleOf(g.state)<Math.max(200,expected*1.1))want('warehouse',ceiling?118:family==='roads'||phase===2?106:66,'Keep the harvest close and sheltered',undefined,stores.length+1);
 }
 if(meat>=4||fish.length&&count('dock'))want('smokehouse',family==='wilds'||phase===2?99:75,'Preserve meat and fish');
 const grainFields=fields.filter(b=>(b.crop?.kind??b.cropType??'grain')==='grain');
 if(grainFields.length&&t.cultivated?.includes('grain')){
  // Grain is now cleaned when delivered; we need mills and ovens, not a
  // dedicated unused threshing floor. Legacy physical-chain tests can still
  // opt into their original processing rules.
  const legacy=(globalThis as any).__legacyCereal===true;
  const mills=count('grindingStone')+count('watermill')+count('windmill'),ovens=count('oven');
  const capacity=breadCapacity(g,0,local),grainPotential=grainFields.reduce((sum,b)=>sum+farmHarvestEstimate(g,b,1,1,1),0);
  const desired=Math.min(annual,grainPotential*(FOOD_NOURISHMENT.bread??1))/yearSecondsOf(s)/(FOOD_NOURISHMENT.bread??1);
  const limit=Math.max(1,Math.ceil(n/6));
  if(legacy&&!count('threshingFloor'))want('threshingFloor',short?122:family==='fields'||phase===2?98:73,'Thresh the local harvest');
  else if(!mills)want('grindingStone',short?116:90,'Mill harvested grain');
  else if(!ovens)want('oven',short?113:87,'Bake bread from local grain');
  else if(desired>0){
   if(capacity.milling<desired&&mills<limit)want('grindingStone',short?110:86,'Expand local milling',undefined,count('grindingStone')+1);
   if(capacity.baking<desired&&ovens<limit)want('oven',short?111:85,'Expand local bread baking',undefined,ovens+1);
  }
 }
 if(clay||(t.items?.clay??0)>=4){
  if(!count('potter'))want('potter',family==='crafts'?114:63,'Shape clay from a known supply');
  else if(n>=4)want('kiln',71,'Fire local pots with less fuel');
 }
 // a hamlet's clothes come from the shelter it already trades with; a town of a dozen, or one known for its crafts, keeps its own
 if(((t.items?.rawHide??0)>=2||(t.items?.plantFibre??0)>=4)&&(n>=12||family==='crafts'||!s.buildings.some(b=>b.team===0&&b.hp>0&&matchesWorkplace(b.type,'tailor'))))want('tailor',family==='crafts'||cold?101:68,'Make clothes from stored materials');
 if(n>=5||family==='crafts')want('workshop',family==='crafts'?99:52,'Make room for toolmakers');
 if(family==='metal'&&(t.copper>=2||t.iron>=2))want('forge',111,'Work the stored metal');
 if(n>=8)want('market',family==='roads'?105:79,'Connect local producers to trade');
 if(n>=12)want('temple',ceiling?110:75,'A gathering place for shared ceremonies');
 if(policy?.stance==='fortify'&&n>=6)want('barracks',97,'Shelter vulnerable residents during raids');
 return needs.sort((a,b)=>b.score-a.score);
}

const materials:ResKind[]=['wood','stone','food','iron','copper'];
function affordable(g:Game,cost:Cost,policy?:StewardPolicy){
 if(!g.canAfford(0,cost))return false;
 return materials.every(k=>!cost[k]||((cost[k]??0)<=capLeft(g,policy,k)&&g.tribe(0)[k]-(cost[k]??0)>=(policy?.reserves[k]??0)));
}
function chargeBudget(g:Game,policy:StewardPolicy|undefined,cost:Cost){
 if(!policy)return;
 const season=Math.floor(g.state.time/Math.max(1,seasonSecondsOf(g.state)));
 if(policy.spent?.season!==season)policy.spent={season,res:{}};
 const res=policy.spent.res;
 for(const k of materials)if(cost[k])res[k]=(res[k]??0)+(cost[k]??0);
}
// A hungry settlement needs later meals as well as immediate cooking. Keep
// emergency projects to physical food/water infrastructure; normal placement,
// seed, resource and budget checks are still required.
function subsistenceSite(g:Game,type:BldType){
 const t=g.tribe(0),lots=foodInventory(t);
 return ['farm','well','dock'].includes(type)||type==='hearth'&&(lots.fish>=4||lots.grain>=4||(t.items?.rawMeat??0)>=4)||
  type==='oven'&&(t.items?.flour??0)>=4||type==='grindingStone'&&lots.grain>=4;
}
function nextSite(g:Game,h:Building,local:Building[],policy?:StewardPolicy,emergency=false,housingOnly=false){
 if(g.state.weather==='storm')return;
 const halls=hallsOf(g,{kind:'realm'});
 for(const {type,anchors,why} of townNeeds(g,h,local,policy)){
  if(housingOnly&&type!=='hut'&&type!=='house')continue;
  if(emergency&&!subsistenceSite(g,type))continue;
  // A local grain mill need may use its own actual river power. An
  // expensive mill must fit this town's steward budget, and an urgent
  // survival shortage still takes the smaller hand-stone route.
  if(type==='grindingStone'&&!emergency&&!buildingEraIssue(g,'watermill',0)){
   const d=BUILDINGS.watermill,base=buildingCost('watermill',g,0);
   base.wood=(base.wood??0)+(aisleQuote(g,'watermill',d.w,d.d,0)?.wood??0);
   if(affordable(g,base,policy)){
    const billAt=(p:Point)=>{
     const grade=g.state.slopeModel==='graded'?g.siteAssessment('watermill',p.x,p.z,d.w,d.d):null;
     return{...base,wood:(base.wood??0)+(grade?.extraWood??0),stone:(base.stone??0)+(grade?.extraStone??0)};
    };
    const mill=poweredWatermillSpot(g,0,h,p=>closestHall(halls,p)===h&&affordable(g,billAt(p),policy));
    if(mill){const bill=billAt(mill);
     if(g.placeBuilding('watermill',mill.x,mill.z,0,undefined,undefined,false,0,undefined,true)){
      chargeBudget(g,policy,bill);return{site:g.state.buildings.at(-1),why:'Mill local grain with river power'};
     }
    }
   }
  }
  const d=BUILDINGS[type],cost=buildingCost(type,g,0);
  cost.wood=(cost.wood??0)+(aisleQuote(g,type,d.w,d.d,0)?.wood??0);
  if(!affordable(g,cost,policy))continue;
  if(type==='hut'||type==='house'){ // raise what stands before spreading out
   const up=affordable(g,ERA_UPGRADE_RULES.rebuild as Cost,policy)&&planHomeFloor(g,0,h)?local.find(b=>b.renovation?.eraChange):undefined;
   if(up){chargeBudget(g,policy,ERA_UPGRADE_RULES.rebuild as Cost);return{site:up,why:'More beds on the same ground'};}
  }
  const points:Point[]=[];
  for(const a of anchors??[h])for(const radius of anchors?[0,7]:[16,24,34,46]){
   const count=radius===0?1:anchors?4:12;
   for(let i=0;i<count;i++)points.push({x:a.x+Math.cos(2*Math.PI*i/count)*radius,z:a.z+Math.sin(2*Math.PI*i/count)*radius});
  }
  // Prefer suitable soil for newly laid fields; still check real paths,
  // ownership and placement before spending.
  if(type==='farm')points.sort((a,b)=>(habitatAt(g,b.x,b.z).crops*(.65+soilQuality(g,b.x,b.z)*.5)-habitatAt(g,a.x,a.z).crops*(.65+soilQuality(g,a.x,a.z)*.5)));
  for(const p of points){
   const {x,z}=p;
   if(!g.exploredAt(x,z)||closestHall(halls,p)!==h||g.placementIssue(type,x,z,0))continue;
   const grade=g.state.slopeModel==='graded'?g.siteAssessment(type,x,z,d.w,d.d):null;
   const bill={...cost,wood:(cost.wood??0)+(grade?.extraWood??0),stone:(cost.stone??0)+(grade?.extraStone??0)};
   if(!affordable(g,bill,policy)||!siteReachable(g,h,p))continue;
   if(!g.placeBuilding(type,x,z,0,undefined,undefined,false,0,undefined,true))break;
   chargeBudget(g,policy,bill);
   return {site:g.state.buildings.at(-1),why};
  }
 }
}

/** Assigned households in older saves often never moved away from the capital.
 * Send a small reachable, empty-handed automatic crew to its real home before
 * starting more distant jobs. Explicit orders and active cargo still win. */
export function recoverAssignedResidents(g:Game,h:Building,adults:Unit[]){
 const travelling=(u:Unit)=>u.order==='move'&&['Moving to the assigned town','Founding a new hearth'].includes(u.workReason??'');
 const local=adults.filter(u=>distance(u,h)<=90).length;
 const enRoute=adults.filter(u=>distance(u,h)>90&&travelling(u)).length;
 let remainingCrew=Math.max(0,2-enRoute),slots=Math.min(remainingCrew,Math.max(0,Math.ceil(adults.length*.6)-local-enRoute)),sent=0;
 const away=adults.filter(u=>distance(u,h)>120&&readyToMoveHousehold(g,u))
  .sort((a,b)=>distance(a,h)-distance(b,h)||a.id-b.id);
 const send=(u:Unit,spot:Point)=>{
  g.interruptMission(u);u.node=null;u.target=null;u.order='move';u.stationOnArrival=false;u.tx=spot.x;u.tz=spot.z;u.stuckT=0;u.workReason='Moving to the assigned town';g.invalidateRoute(u);sent++;
 };
 for(const u of away){
  if(slots<=0)break;if(travelling(u))continue;
  // Already assigned children and co-parents travel with the recovering
  // adults; those who are physically home or already travelling remain so.
  const party=householdMembers(g,[u.id],h.id).filter(v=>distance(v,h)>90&&!travelling(v));
  const grown=party.filter(v=>!isDependent(g,v)).length;
  if(!grown||grown>remainingCrew||party.some(v=>!readyToMoveHousehold(g,v)))continue;
  const spots=party.map(v=>g.interactionSpot(v,h));if(spots.some(p=>!p))continue;
  party.forEach((v,i)=>send(v,spots[i]!));slots-=grown;remainingCrew-=grown;
 }
 // A child may already have a caregiver at the assigned hearth (or now on
 // the way there); finish the old broken migration without stealing orders.
 let children=0;
 for(const u of g.state.units){
  if(children>=3)break;
  if(u.team!==0||u.hp<=0||u.prisoner||u.homeHall!==h.id||!isDependent(g,u)||distance(u,h)<=90||travelling(u)||!readyToMoveHousehold(g,u))continue;
  if(!adults.some(a=>u.parents?.includes(a.id)&&(distance(a,h)<=90||travelling(a))))continue;
  const spot=g.interactionSpot(u,h);if(spot){send(u,spot);children++;}
 }

 if(sent)g.workBoard.reset();
 return sent;
}

export function reviewTowns(g:Game){
 const st=g.state.settlements;if(!st)return;
 for(const r of st.halls){
  if(!localAuto(g,r.hall))continue;
  const emergency=localTownFoodEmergency(g,r.hall)===true;
  const scope={kind:'village' as const,hallId:r.hall},policy=policyFor(g.state.realm,scope);
  const h=hallsOf(g,scope)[0];if(!h)continue;
  const residents=g.state.units.filter(u=>u.team===0&&u.hp>0&&u.homeHall===h.id);
  // An empty hall cannot create its own workers. Refill towns and colonies
  // (including old adopted halls) with real volunteers from a viable source.
  // A realm-wide long food surplus is not required to move existing mouths.
  const adults=residents.filter(u=>u.type==='worker'&&!u.prisoner&&!isDependent(g,u));
  if(g.state.time>=(st.nextRepopulationAt??0)&&(r.charter==='town'||r.charter==='colony')&&!h.planPaused&&!h.sitePreparation?.paused&&adults.length<2&&!emergency){
   const crew=settlerCrew(g,h,true);if(crew){dispatchFounders(g,h,crew.members,crew.builders);st.nextRepopulationAt=g.state.time+60;continue;}
  }
  if(g.finished(h))recoverAssignedResidents(g,h,adults);
  const present=residents.filter(u=>distance(u,h)<=120),presentAdults=adults.filter(u=>distance(u,h)<=120);
  const free=present.filter(u=>ready(g,u)),hands=free.filter(u=>u.order!=='gather');
  // A gatherer already at the town needs no forced crew reassignment; keep
  // manual commitments and loaded shipments intact. Do not wait for an
  // idle person forever when all automatic workers are doing routine work.
  const spare=present.filter(u=>u.team===0&&u.hp>0&&u.type==='worker'&&!isDependent(g,u)&&!u.selected&&!u.militia&&!u.prisoner&&availableToPlanner(u)&&!onGuardDuty(g,u)&&!u.target&&u.carry===0&&!Object.values(u.itemCargo||{}).some(Boolean)&&u.order==='gather'&&u.job!=='food');
  for(const u of spare)if(!hands.includes(u)&&hands.length<Math.max(1,Math.floor(residents.length/5)))hands.push(u);
  // Never strip a town of all its gatherers to start another project.
  if(!hands.length&&(free.length>1||free.length===1&&residents.length>=4&&reserveSeconds(g)>300))hands.push(free[0]);
  const local=buildingsIn(g,scope);
  // Grain in reserve is not an edible meal. If a starving town has food
  // ingredients but everyone is out gathering, send a bounded local kitchen
  // crew (never interrupt cargo, manual orders or a standing guard).
  if(emergency&&!hands.length&&residents.length>=3){
   const t=g.tribe(0),lots=foodInventory(t);
   if((lots.grain>=4||lots.fish>=4||(t.items?.flour??0)>=4||(t.items?.rawMeat??0)>=4)&&
      (local.some(b=>['hearth','oven','grindingStone','smokehouse','watermill','windmill'].includes(b.type))||residents.length>=4)){
    hands.push(...present.filter(u=>u.type==='worker'&&!isDependent(g,u)&&!u.selected&&!u.militia&&!u.standingGuard&&!u.target&&availableToPlanner(u)&&!onGuardDuty(g,u))
     .sort((a,b)=>Number(b.profession==='cooking')-Number(a.profession==='cooking')).slice(0,Math.max(1,Math.floor(residents.length/6))));
   }
  }
  // Two-person villages used to assign everyone to food forever. Keep one
  // adult harvesting while the other finishes the hall or essential works.
  // Only redirect automatic, empty-handed workers; never steal a delivery.
  if(!hands.length&&presentAdults.length>=2){
   const candidate=presentAdults.filter(u=>(u.hunger??0)<60&&!u.standingGuard&&!u.selected&&!u.militia&&!u.target&&!u.tradeCargoPending&&!u.tradeReservation&&availableToPlanner(u)&&!onGuardDuty(g,u))
    .sort((a,b)=>Number(!!a.foodRole)-Number(!!b.foodRole)||Number(a.job==='food')-Number(b.job==='food')||a.id-b.id)[0];
   if(candidate)hands.push(candidate);
  }
  if(!hands.length)continue;
  // During famine, keep local kitchens open instead of turning off the
  // entire autonomous town planner. Do not pull workers off food to build.
  if(emergency&&g.finished(h))reviewLocalCraft(g,h,local,hands,policy,true);
  let site=!g.finished(h)&&!h.planPaused&&!h.sitePreparation?.paused&&!h.renovation?h:local.find(b=>hasConstructionWork(b)&&!b.planPaused&&!b.sitePreparation?.paused&&!b.renovation),why='';
  // One staffed project at a time is sensible; a paused, unfunded or
  // unreachable old foundation must not freeze all future development.
  const buildingCrew=residents.some(u=>u.buildOrder!==undefined||u.sitePreparationId!==undefined);
  if(site&&g.finished(h)&&!buildingCrew&&!hands.some(u=>!!g.interactionSpot(u,site!)))site=undefined;
  if(g.finished(h)&&policy?.allow.build!==false&&!site&&!buildingCrew&&(!emergency||presentAdults.length>=2)){
   const project=nextSite(g,h,local,policy,emergency);site=project?.site;why=project?.why??'';
   if(site){const name=hearthOf(g,h.id)?.name??'A town';fileReport(g,{scope,severity:'info',cause:'settlements:project',text:name+' began '+BUILDINGS[site.type].name.toLowerCase()+' · '+why,jump:site,announce:false});}
  }
  // One farm clearance can take an entire season. With an established
  // crew and a spare adult, don't trap a crowded settlement behind it.
  if(!emergency&&g.finished(h)&&policy?.allow.build!==false&&site?.type==='farm'&&buildingCrew&&presentAdults.length>=8&&hands.length&&
     !local.some(b=>b!==site&&hasConstructionWork(b))&&(hearthOf(g,h.id)?.room??Infinity)<=1){
   const project=nextSite(g,h,local,policy,false,true);
   if(project){site=project.site;why=project.why;}
  }
  const starvationSite=!!site&&subsistenceSite(g,site.type);
  if(site&&hasConstructionWork(site)&&policy?.allow.build!==false&&(!emergency||starvationSite||site===h&&!h.plannedCost)){
   const target=site,staffed=residents.filter(u=>u.buildOrder===target.id||u.node===target||u.sitePreparationId===target.id).length;
   // Keep somebody gathering in a small town.
   const limit=target.type==='townhall'?Math.min(4,Math.max(1,residents.length-1)):target.plannedCost?(residents.length>1?1+Math.floor(residents.length/20):0):Math.min(4,Math.max(1,Math.floor(residents.length/4)));
   const builders=hands.filter(u=>(!emergency||(u.hunger??0)<60)&&!!g.interactionSpot(u,target)).sort((a,b)=>distance(a,target)-distance(b,target)).slice(0,Math.max(0,limit-staffed));
   for(const u of builders)hands.splice(hands.indexOf(u),1);
   if(builders.length&&orderConstruction(g,site,builders)&&why)for(const u of builders)u.workReason=why;
  }
  if(!g.finished(h))continue;
  // A marked field is instantly ready on clear ground. A real local farmer
  // must still walk to it, sow, tend and deliver the harvest.
  for(const field of local.concat(site?.type==='farm'&&!local.includes(site)?[site]:[])){
   if(!hands.length||field.type!=='farm'||!g.finished(field)||!farmAvailable(g,field)||g.state.units.some(u=>u.hp>0&&u.node===field))continue;
   const rank=(u:Unit)=>distance(u,field)-(u.profession==='farming'?35:0);
   const u=hands.slice().sort((a,b)=>rank(a)-rank(b)).find(u=>(!emergency||(u.hunger??0)<60||calendar(g).phase===2)&&!!g.interactionSpot(u,field));if(!u)continue;
   hands.splice(hands.indexOf(u),1);if(!u.profession)u.profession='farming';g.interruptMission(u);
   u.node=field;u.order='gather';u.job='food';u.tx=field.x;u.tz=field.z;u.workReason='Working the town fields';g.invalidateRoute(u);g.workBoard.reset();
  }
  if(hands.length&&!emergency)reviewLocalCraft(g,h,local,hands,policy);
  for(const u of hands)if(u.order==='hold'&&u.workReason?.startsWith('Manual work')){u.order='idle';u.workCheckAt=0;}
 }
}

/** Use local workshops instead of asking the ruler to click every production step.
 * Never claim other hall's workers or produce goods without a paid batch. */
export function reviewLocalCraft(g:Game,h:Building,local:Building[],hands:Unit[],policy?:StewardPolicy,emergency=false){
 const t=g.tribe(0),lots=foodInventory(t),n=g.state.units.filter(u=>u.team===0&&u.hp>0&&u.homeHall===h.id&&!u.prisoner).length;
 const projects=g.state.production?.projects??[],stock=t.items??{},pop=Math.max(1,g.popNow(0));
 const warm=(stock.skinClothes??0)+(stock.leatherClothes??0)+(stock.woolCoat??0)+(stock.hideCoat??0);
 const wants:ProductionRecipe[]=[];
 // Finish edible food before starting more intermediate stock. Prefer higher
 // throughput local infrastructure; productionIssue checks real inputs/skills.
 const hasOven=local.some(b=>b.type==='oven'&&g.finished(b)),hasMill=local.some(b=>['grindingStone','windmill','watermill'].includes(b.type)&&g.finished(b));
 if((stock.flour??0)>=4)wants.push('bakeBreadBulk','bakeBreadDouble','bakeBreadOven',...(!hasOven?['bakeBread'] as const:[]));
 if(!emergency&&lots.milk>=8)wants.push('saltCheese');
 if(!emergency&&lots.fish>=8)wants.push('saltCureFish');
 if(lots.fish>=4)wants.push('cookFishBulk','cookFish','smokeFish');
 if((stock.rawMeat??0)>=4)wants.push(...(!emergency?['saltCureMeat'] as const:[]),'cookMeatBulk','cookMeat','smokeMeat');
 const futureFlour=(stock.flour??0)+projects.filter(p=>p.team===0&&p.phase!=='complete'&&p.phase!=='lost').reduce((sum,p)=>sum+(PRODUCTION_RECIPES[p.recipe].outputs.flour??0),0);
 const flourTarget=Math.max(4,g.state.buildings.filter(b=>b.team===0&&b.type==='oven'&&g.finished(b)).reduce((sum,b)=>sum+productionSlots(b)*8,0),pop);
 if(lots.grain>=4){
   if(emergency||!hasMill&&!hasOven)wants.push('cookPorridge');
   if(futureFlour<flourTarget)wants.push('grindGrainWindmill','grindGrainWatermill','grindGrainBulk','grindGrainDouble','grindGrainStation',...(!hasMill?['grindGrain'] as const:[]));
 }
 if((stock.roughGrain??0)>=4)wants.push('winnowCerealFloorBulk','winnowCerealFloorDouble','winnowCerealFloor','winnowCerealHand');
 if((stock.grainSheaves??0)>=4)wants.push('threshCerealFloorBulk','threshCerealFloorDouble','threshCerealFloor','threshCerealHand');
 if(!emergency){
  if(warm<Math.ceil(pop/8))wants.push('sewWoolCoat','sewFeltCoat','sewHideCoat','sewSkinClothes','sewHideClothes','sewLeatherClothes','feltWool','weaveWool','spinWool','washWool','twistCordage','twistCordageHand');
  if((stock.lightClothes??0)<Math.ceil(pop/8))wants.push('sewLightClothes','sewFibreClothes');
  if((stock.pottery??0)<Math.ceil(pop/3)+4)wants.push('fireClay','dryClayCovered','formClay');
  if((stock.ink??0)<(PRODUCTION_RECIPES.brewInkAtInkhouse.outputs.ink??0)&&local.some(b=>b.type==='inkhouse')&&
     !projects.some(p=>p.team===0&&PRODUCTION_RECIPES[p.recipe].outputs.ink&&p.phase!=='complete'&&p.phase!=='lost'))wants.push('brewInkAtInkhouse');
 }
 // Large towns can keep several distinct benches active, small ones one.
 const busy=projects.filter(p=>p.team===0&&p.phase!=='complete'&&p.phase!=='lost'&&local.some(b=>b.id===p.workplace));
 let remaining=Math.min(4,Math.max(1,Math.floor(n/6))-busy.length,hands.length);
 // Kitchens and mills may hold one in eight, one in six when hungry: 97 of 316 people once stood in them, loading four fish each, while the fields lay bare.
 const kitchen=(r:ProductionRecipe)=>{const q=PRODUCTION_RECIPES[r];return q.food>0||!!q.outputs.flour||/^(thresh|winnow)Cereal/.test(r);};
 let cooks=Math.max(1,Math.ceil(n/(emergency?6:8)))-busy.filter(p=>kitchen(p.recipe)).length;
 if(remaining<=0)return;
 for(const recipe of wants){
  if(kitchen(recipe)&&cooks<=0)continue;
  const r=PRODUCTION_RECIPES[recipe],cost={wood:r.wood,stone:r.stone,copper:r.copper};
  // The local queue adds at most four new batches per visit. Enlarged
  // workshops can use each free physical bench; existing paid work stays.
  const sites=local.filter(b=>g.finished(b)&&matchesWorkplace(b.type,r.workplace));
  for(const b of sites){
   while(remaining>0&&(!kitchen(recipe)||cooks>0)&&affordable(g,cost,policy)&&occupiedProductionSlots(g,b)<productionSlots(b)){
    const rank=(u:Unit)=>distance(u,b)-(u.profession==='cooking'?80:0)-Math.min(100,(u.productionSkills?.[recipe]?.successfulBatches??0)*5);
    const u=hands.slice().sort((a,c)=>rank(a)-rank(c)).slice(0,4).find(u=>!productionIssue(g,recipe,b.id,u.id));
    if(!u||!beginProduction(g,recipe,b.id,u.id))break;
    chargeBudget(g,policy,cost);hands.splice(hands.indexOf(u),1);remaining--;if(kitchen(recipe))cooks--;
   }
   if(remaining<=0)return;
  }
 }
}
