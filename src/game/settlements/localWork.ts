import {matchesWorkplace} from '../workplaceTypes';
import type {Game} from '../sim';
import type {Unit,Building,BldType,Cost,ResKind} from '../types';
import {BUILDINGS} from '../constants';
import {buildingCost,orderConstruction} from '../construction';
import {hasConstructionWork} from '../constructionTargets';
import {availableToPlanner} from '../workCommitments';
import {calendar,farmAvailable,isDependent,reserveSeconds,sowingStillPays,foodDemandForResidents,farmHarvestEstimate} from '../settlement';
import {onGuardDuty} from '../guardDuty';
import {buildingEraIssue} from '../methodGates';
import {aisleQuote} from '../forces/buildings';
import {policyFor} from '../realm/policy';
import {capLeft} from '../realm/intents';
import type {StewardPolicy} from '../realm/schema';
import {seasonSecondsOf,yearSecondsOf} from '../calendarPacing';
import {buildingsIn,closestHall,hallsOf} from '../realm/regions';
import {hearthOf} from './hearthCap';
import {settlerCrew} from './volunteers';
import {dispatchFounders} from './foundingCard';
import {specialityFamily} from './speciality';
import {siteReachable} from './siteReach';
import {fileReport} from '../realm/reports';
import {beginProduction,productionIssue,PRODUCTION_RECIPES,type ProductionRecipe} from '../production';
import {housingAdoptionIssue,knowsHousing} from '../housing';
import {localAuto} from './localPolicy';
import {localFoodBalance} from './economy';
import {urgentFoodResponse} from '../foodGuard';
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
 const timber=s.trees.filter(n=>n.amount>0&&nearby(n)).slice(0,12);
 const rock=s.stones.filter(n=>n.amount>0&&nearby(n)).slice(0,8);
 const fish=s.fish.filter(n=>n.amount>0&&nearby(n)).slice(0,8);
 const clay=!!s.clay?.deposits.some(d=>d.remaining>0&&d.surveyedBy.includes(0)&&nearby(d));
 const meat=(t.foodLots?.meat??0)+(t.foodLots?.fish??0);
 const balance=localFoodBalance(g,h);
 const localShort=balance.hasFoodHistory&&balance.localFood<balance.demandPerMinute*.8;
 const cold=phase===3,short=reserveSeconds(g)<180||localShort,ceiling=row.housing>=row.ceiling&&row.room<=1;
 const needs:Need[]=[];
 const want=(type:BldType,score:number,why:string,anchors?:Point[],max=1)=>{
  if(count(type)>=max||buildingEraIssue(g,type)||reserveSeconds(g)<180&&score<78)return;
  needs.push({type,score,why,anchors});
 };
 if(row.housing<=n+Math.floor(n/8)){
  const advanced=n>=8&&!housingAdoptionIssue(g)&&s.units.some(u=>u.homeHall===h.id&&knowsHousing(u));
  if(advanced)want('house',row.housing<n?128:73,'Build a larger family home',undefined,count('house')+1);
  want('hut',row.housing<n?125:65,'Shelter for growing households',undefined,count('hut')+1);
 }
 const foodFirst=!family||family==='fields'||family==='wilds'||family==='hearth';
 const fields=local.filter(b=>b.type==='farm'&&b.hp>0);
 const annual=foodDemandForResidents(g,s.units.filter(u=>u.homeHall===h.id),0,0)*yearSecondsOf(g.state);
 const expected=fields.reduce((sum,b)=>sum+farmHarvestEstimate(g,b,1,1,1),0);
 if(t.cultivated?.length&&sowingStillPays(g)&&(t.seeds??0)>=4&&expected<annual*(foodFirst?1.25:.35))
  want('farm',!count('farm')||short?118:foodFirst?100:72,'Grow food for this town',undefined,count('farm')+1);
 if(!count('well')&&!count('cistern')&&!count('greatCistern'))want('well',ceiling?119:84,'A local source of drinking water');
 if(fish.length)want('dock',family==='wilds'||family==='timber'||short?109:foodFirst?96:79,'Reach the fishing grounds',[...(g.world.dockSites??[]).filter(nearby),...fish]);
 if(timber.length>=4)want('lumber',family==='timber'?114:80,'Shorter timber work beside the trees',timber);
 if(rock.length>=2)want('quarry',family==='stone'?114:74,'Work the local stone outcrop',rock);
 if(n>=3||cold||meat>0)want('hearth',cold||meat>0||family==='hearth'?112:81,'Cook meals and warm the town');
 if(n>=4)want('warehouse',ceiling?118:family==='roads'||phase===2?106:66,'Keep the harvest close and sheltered');
 if(meat>=4||fish.length&&count('dock'))want('smokehouse',family==='wilds'||phase===2?99:75,'Preserve meat and fish');
 if(count('farm')&&t.cultivated?.includes('grain')){
  if(!count('threshingFloor'))want('threshingFloor',short?122:family==='fields'||phase===2?98:73,'Thresh the local harvest');
  else if(!count('grindingStone')&&!count('watermill')&&!count('windmill'))want('grindingStone',short?116:76,'Mill harvested grain');
  else if(count('well')&&n>=6)want('oven',short?113:70,'Bake bread from local grain');
 }
 if(clay||(t.items?.clay??0)>=4){
  if(!count('potter'))want('potter',family==='crafts'?114:63,'Shape clay from a known supply');
  else if(n>=4)want('kiln',71,'Fire local pots with less fuel');
 }
 if((t.items?.rawHide??0)>=2||(t.items?.plantFibre??0)>=4)want('tailor',family==='crafts'||cold?101:68,'Make clothes from stored materials');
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
function nextSite(g:Game,h:Building,local:Building[],policy?:StewardPolicy){
 if(g.state.weather==='storm')return;
 const halls=hallsOf(g,{kind:'realm'});
 for(const {type,anchors,why} of townNeeds(g,h,local,policy)){
  const d=BUILDINGS[type],cost=buildingCost(type,g,0);
  cost.wood=(cost.wood??0)+(aisleQuote(g,type,d.w,d.d,0)?.wood??0);
  if(!affordable(g,cost,policy))continue;
  const points:Point[]=[];
  for(const a of anchors??[h])for(const radius of anchors?[0,7]:[16,24,34,46]){
   const count=radius===0?1:anchors?4:12;
   for(let i=0;i<count;i++)points.push({x:a.x+Math.cos(2*Math.PI*i/count)*radius,z:a.z+Math.sin(2*Math.PI*i/count)*radius});
  }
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

export function reviewTowns(g:Game){
 const emergency=urgentFoodResponse(g);
 for(const r of g.state.settlements?.halls??[]){
  if(!localAuto(g,r.hall))continue;
  const scope={kind:'village' as const,hallId:r.hall},policy=policyFor(g.state.realm,scope);
  const h=hallsOf(g,scope)[0];if(!h)continue;
  const residents=g.state.units.filter(u=>u.team===0&&u.hp>0&&u.homeHall===h.id);
  // Recover underpopulated chartered towns after famine or failed founding.
  // One real family group, no spawned residents or duplicated resources.
  if(!r.intent&&r.charter==='town'&&g.finished(h)&&residents.length<2&&g.popNow(0)>=20&&reserveSeconds(g)>300){
   const crew=settlerCrew(g,h);if(crew){dispatchFounders(g,h,crew.members,crew.builders);continue;}
  }
  const free=residents.filter(u=>ready(g,u)),hands=free.filter(u=>u.order!=='gather');
  // A gatherer already at the town needs no forced crew reassignment; keep
  // manual commitments and loaded shipments intact. Do not wait for an
  // idle person forever when all automatic workers are doing routine work.
  const spare=residents.filter(u=>u.team===0&&u.hp>0&&u.type==='worker'&&!isDependent(g,u)&&!u.selected&&!u.militia&&!u.prisoner&&availableToPlanner(u)&&!onGuardDuty(g,u)&&!u.target&&u.carry===0&&!Object.values(u.itemCargo||{}).some(Boolean)&&u.order==='gather'&&u.job!=='food');
  for(const u of spare)if(!hands.includes(u)&&hands.length<Math.max(1,Math.floor(residents.length/5)))hands.push(u);
  // Never strip a town of all its gatherers to start another project.
  if(!hands.length&&(free.length>1||free.length===1&&residents.length>=4&&reserveSeconds(g)>300))hands.push(free[0]);
  if(!hands.length)continue;
  if(emergency)continue;
  const local=buildingsIn(g,scope);
  let site=!g.finished(h)&&!h.planPaused&&!h.sitePreparation?.paused&&!h.renovation?h:local.find(b=>hasConstructionWork(b)&&!b.planPaused&&!b.sitePreparation?.paused&&!b.renovation),why='';
  if(g.finished(h)&&policy?.allow.build!==false&&!site&&!local.some(b=>!g.finished(b))){
   const project=nextSite(g,h,local,policy);site=project?.site;why=project?.why??'';
   if(site){const name=hearthOf(g,h.id)?.name??'A town';fileReport(g,{scope,severity:'info',cause:'settlements:project',text:name+' began '+BUILDINGS[site.type].name.toLowerCase()+' · '+why,jump:site,announce:false});}
  }
  if(site&&hasConstructionWork(site)&&policy?.allow.build!==false){
   const target=site,staffed=residents.filter(u=>u.buildOrder===target.id||u.node===target||u.sitePreparationId===target.id).length;
   // Keep somebody gathering in a small town.
   const limit=target.type==='townhall'?Math.min(4,Math.max(1,residents.length-1)):target.plannedCost?(residents.length>1?1:0):Math.min(4,Math.max(1,Math.floor(residents.length/4)));
   const builders=hands.splice(0,Math.max(0,limit-staffed));
   if(builders.length&&orderConstruction(g,site,builders)&&why)for(const u of builders)u.workReason=why;
  }
  if(!g.finished(h))continue;
  // A marked field is instantly ready on clear ground. A real local farmer
  // must still walk to it, sow, tend and deliver the harvest.
  for(const field of local.concat(site?.type==='farm'&&!local.includes(site)?[site]:[])){
   if(!hands.length||field.type!=='farm'||!g.finished(field)||!farmAvailable(g,field)||g.state.units.some(u=>u.hp>0&&u.node===field))continue;
   const i=hands.findIndex(u=>!!g.interactionSpot(u,field));if(i<0)continue;
   const [u]=hands.splice(i,1);g.interruptMission(u);
   u.node=field;u.order='gather';u.job='food';u.tx=field.x;u.tz=field.z;u.workReason='Working the town fields';g.invalidateRoute(u);g.workBoard.reset();
  }
  if(hands.length)reviewLocalCraft(g,h,local,hands,policy);
  for(const u of hands)if(u.order==='hold'&&u.workReason?.startsWith('Manual work')){u.order='idle';u.workCheckAt=0;}
 }
}

/** Use local workshops instead of asking the ruler to click every production step.
 * Never claim other hall's workers or produce goods without a paid batch. */
function reviewLocalCraft(g:Game,h:Building,local:Building[],hands:Unit[],policy?:StewardPolicy){
 const t=g.tribe(0),n=g.state.units.filter(u=>u.team===0&&u.hp>0&&u.homeHall===h.id&&!u.prisoner).length;
 const projects=g.state.production?.projects??[],stock=t.items??{},pop=Math.max(1,g.popNow(0));
 const warm=(stock.skinClothes??0)+(stock.leatherClothes??0)+(stock.woolCoat??0)+(stock.hideCoat??0);
 const wants:ProductionRecipe[]=[];
 // Finish edible food before starting more intermediate stock. Prefer higher
 // throughput local infrastructure; productionIssue checks real inputs/skills.
 if((stock.flour??0)>=4)wants.push('bakeBreadBulk','bakeBreadDouble','bakeBreadOven','bakeBread');
 if((t.foodLots?.fish??0)>=4)wants.push('cookFishBulk','cookFish','smokeFish');
 if((stock.rawMeat??0)>=4)wants.push('cookMeatBulk','cookMeat','smokeMeat');
 if((t.foodLots?.grain??0)>=4)wants.push('grindGrainWindmill','grindGrainWatermill','grindGrainBulk','grindGrainDouble','grindGrainStation','grindGrain');
 if((stock.roughGrain??0)>=4)wants.push('winnowCerealFloorBulk','winnowCerealFloorDouble','winnowCerealFloor','winnowCerealHand');
 if((stock.grainSheaves??0)>=4)wants.push('threshCerealFloorBulk','threshCerealFloorDouble','threshCerealFloor','threshCerealHand');
 if(reserveSeconds(g)>=180){
  if(warm<Math.ceil(pop/8))wants.push('sewWoolCoat','sewFeltCoat','sewHideCoat','sewSkinClothes','sewHideClothes','sewLeatherClothes','feltWool','weaveWool','spinWool','washWool','twistCordage','twistCordageHand');
  if((stock.lightClothes??0)<Math.ceil(pop/8))wants.push('sewLightClothes','sewFibreClothes');
  if((stock.pottery??0)<Math.ceil(pop/3)+4)wants.push('fireClay','dryClayCovered','formClay');
 }
 // Large towns can keep several distinct benches active, small ones one.
 const busy=projects.filter(p=>p.team===0&&p.phase!=='complete'&&p.phase!=='lost'&&local.some(b=>b.id===p.workplace));
 if(busy.length>=Math.max(1,Math.floor(n/6)))return;
 for(const recipe of wants){
  const r=PRODUCTION_RECIPES[recipe];if(!affordable(g,{wood:r.wood,stone:r.stone,copper:r.copper},policy))continue;
  const sites=local.filter(b=>g.finished(b)&&matchesWorkplace(b.type,r.workplace)&&!busy.some(p=>p.workplace===b.id));
  for(const b of sites){
   const u=hands.slice(0,4).find(u=>!productionIssue(g,recipe,b.id,u.id));
   if(!u||!beginProduction(g,recipe,b.id,u.id))continue;
   chargeBudget(g,policy,{wood:r.wood,stone:r.stone,copper:r.copper});
   hands.splice(hands.indexOf(u),1);return;
  }
 }
}
