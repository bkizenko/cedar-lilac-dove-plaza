import {matchesWorkplace} from './workplaceTypes';
// WOOL1 (BT18 / COLD3: cold hit 40-70% of the village every winter): hides come ~1 per 100 s and only skin clothes exist in Auto, so warm cloth has to come from fibre.
// The sheep chain existed in code (pen, bait taming, keeper, shearing, wash, felt, sew) but nothing in Auto ever started it. This runs a minimal version of it:
//  1. a pen is laid out beside the hearths once wild sheep are known within reach (autoGrowth asks via woolBuildWanted; penSpot picks ground with real pasture);
//  2. a hand walks toward the nearest known wild sheep until it is seen, then the ordinary paid bait capture (beginHerdTaming) leads it to the pen; the handler stays on as keeper;
//  3. the pen is topped up toward its capacity (lambs are born in the pen); the keeper hauls water, bedding and winter feed through the ordinary husbandry executor;
//  4. when every sheep with fleece carries 2.5+ units a free hand shears (assignHusbandry 'shear'): the clip is carried to the stores;
//  5. a fibre workshop is laid out; raw fleece is washed, then worked into felt; cordage is twisted from bast fibre a hand gathers (surveyFibre / beginFibreGather);
//  6. the existing tailor (autoClothing SEW_TIERS: sewFeltCoat) sews the felt coats and the existing dressing and upgrade rules put them on people.
// Nothing is invented: every step is an existing command or recipe with its real cost. If no wild sheep are known and reachable, the chain never starts (nothing stalls).
// Team 0, Auto work on, shared-routes (flowFieldVersion 1) worlds with survival only; default and hash worlds are untouched. No saved state: the scouting walks are a WeakMap.
import type {Game} from './sim';
import {knownTo} from './autoKnown';
import type {Unit,Building,Critter,BldType} from './types';
import {isDependent,reserveSeconds,calendar,stoneReach,STONE_SUPPLY_RULES} from './settlement';
import {beginHerdTaming,assignHusbandry,penPlacesOccupied,penPlacesReserved,penAnimals,HERD} from './husbandry';
import {surveyPenPasture} from './penPasture';
import {domesticationReady} from './domestication';
import {beginProduction,productionIssue} from './production';
import {surveyFibre,beginFibreGather,fibreReport,FIBRE_RULES} from './fibre';
import {supplyDrops,supplyApproach,atSupplyDrop} from './campAnchor';
import {availableToPlanner,hasTaskCommitment} from './workCommitments';
import {herdMaturity} from './animalSpecies';
import {woolRuntime,woolAutoOn} from './woolProtect';
import {SHEEP_RULES} from './sheep';
import {insidePen} from './penGeometry';

export const WOOL_RULES={reviewSeconds:5,/** the village is big enough to spare a keeper */minPop:20,/** the pen and workshop are only laid out when nothing else is under construction, with a good larder and spare beds (a pen site held one of the two open-site slots for ~800 s and stalled housing and fields: pop 40 against 55) */minReserve2:450,spareBeds:2,/** ready-food reserve (seconds of eating) below which no optional wool work starts */minReserve:300,
 /** wild sheep farther than this from the camp are not chased */range:380,/** sheep this close to the camp are known to the people who live there even where the ground was never walked */nearRange:160,/** sheep kept in the pen: its capacity, up to this */herdTarget:8,minPenCapacity:4,penRings:[30,40,52,64] as readonly number[],penSides:[14,10] as readonly number[],keepersMax:1,/** sheep kept in the pen: breeding does the rest */seedPair:2,
 /** a hand walks toward a sheep for at most this long before it gives up and the next review picks again */scoutSeconds:260,scoutCooldown:120,sightMetres:14,
 /** shearing waits until no sheep with fleece carries less than this */shearAt:2,
 /** felt kept in stock at most (two per coat), cordage kept at least (one per coat) */feltCap:12,cordageFloor:2,fibreGatherFloor:4} as const;
/** WOOL2: the sheep chain starved on stone (the fibre workshop costs 2, hearths and ovens more; Auto villages sat at 0-4) and its shearer was sometimes a drafted spearman, who never runs the husbandry executor
 * (the clip sat unshorn at 4 units for 1000+ s). `stone`: from spring to autumn, while a pen stands and stone is under `reserve` (`reserveNoShop` while no fibre workshop stands), one free hand is sent to the nearest outcrop;
 * it waits for the food guards (ready reserve >= minReserve) so no hand leaves food in a thin larder. `shearer`: assignHusbandry only gets a worker, never a militia spearman. Default and hash worlds: woolAutoOn already excludes them. */
export const WOOL2_RULES={stone:true,shearer:true,reserve:6,reserveNoShop:8,miners:1,minReserve:300,cooldown:90};
/** WOOL3: the chain was starved of hands, not of sheep (seed 2 at t6900: 15 sheep, 60 units of fleece unshorn, raw wool 0, bast 4 and cordage 0 for 1500 s, one shearer and one craft step per review, and only an idle hand ever walked to the stores).
 * `speed`: up to `shearers` shearers at once (one when fewer than `shearTwo` sheep are ripe), up to `steps` recipes per review on different workplaces (cordage first when felt waits for it), and a hand at a gather
 * job may be walked to the stores for wool work once the larder holds `pullReserve` seconds (above the 300 s start guard). `societies`: rival societies with a herd shear it, wash it and felt it as society-level stock (rivalWool.ts).
 * Shared-routes worlds only; every guard of WOOL_RULES.minReserve still applies. */
export const WOOL3_RULES={speed:true,societies:true,shearers:3,shearTwo:4,steps:2,pullReserve:450,secondShopStock:16};
/** WOOL4: after WOOL3 raw wool still piled up (24 at t5600 with felt and coat stock 0): one fibre workshop does one recipe at a time (wash 35 s, felt 80 s, plus the carrying legs), and the second workshop was never laid out because
 * the village almost always has an open building site (`busy` returned before the wool check). `shops`: with raw+clean wool at `stock[n-1]` a workshop number n+1 (up to `maxShops`) is laid out although up to `sites` other sites are open.
 * `parallel`: wash and felt steps repeat (one per free workshop and free hand, at most `steps` per review). Shared-routes worlds only, on top of WOOL3 speed. */
export const WOOL4_RULES={shops:true,parallel:true,maxShops:3,/** wool waiting that one shelter (two work places, about 70 fleeces washed in half a year) and then two cannot get through */stock:[40,110] as readonly number[],sites:2,steps:4};
/** WOOL5: after WOOL4 the limits were cordage and the herd. `fibre`: bast is gathered up to `fibreFloor` (was 4, so fibre sat at 0 while felt waited), by up to `fibreHands` hands at once while felt waits for cordage.
 * `herd`: once the first pen is full (within `fullSlack` of its capacity), the larder is rich, the fibre workshop stands, at least `minWild` wild sheep are in reach and wool is short (felt under `feltBelow`), a second pen (up to `maxPens`) is laid out and seeded like the first.
 * Shared-routes worlds only (woolAutoOn). Rival societies are unchanged: their herd size is a profile of rivalHerding (goats and sheep), not just a number. */
export const WOOL5_RULES={fibre:true,herd:true,fibreFloor:8,fibreHands:2,maxPens:2,fullSlack:2,minWild:2,feltBelow:8,/** `craft`: wash/felt/twist steps (one at a time) start from this ready-food reserve (seconds) instead of minReserve: the trip is a few minutes of one hand, and the wool chain sat idle for ~600 s at reserve 150-300 with 21 raw wool unwashed while winter cold hit */craft:true,craftReserve:150};
export{woolRuntime};
const R=WOOL_RULES;
const active=woolAutoOn;
const items_=(g:Game,team=0)=>(g.tribe(team).items||{}) as Record<string,number>;
const mine=(g:Game,type:string,team=0)=>g.state.buildings.filter(b=>b.team===team&&matchesWorkplace(b.type,type)&&b.hp>0);
const done=(g:Game,type:string,team=0)=>mine(g,type,team).filter(b=>g.finished(b));
const hearthFinished=(g:Game,team=0)=>done(g,'hearth',team).length>0;
/** Wild sheep the village has seen the ground of, reachable on foot from the camp and not too far. Pure read. */
export const reachableSheep=(g:Game,from?:{x:number;z:number},team=0)=>reachableStock(g,'sheep',from,team);
type SmallStock='sheep'|'goat';
function reachableStock(g:Game,species:SmallStock,from?:{x:number;z:number},team=0):Critter[]{
 const camp=from??g.campOf(team);if(!camp)return[];const known=knownTo(g,team);
 return g.state.wildlife.filter(a=>a.species===species&&a.hp>0&&domesticationReady(g,a)&&(known(a.x,a.z)||Math.hypot(a.x-camp.x,a.z-camp.z)<=R.nearRange)&&Math.hypot(a.x-camp.x,a.z-camp.z)<=R.range&&g.workBoard.connected(g,camp.x,camp.z,a.x,a.z));
}
export const sheepInPen=(g:Game,pen:Building)=>(g.state.livestock||[]).filter(a=>a.species==='sheep'&&a.pen===pen.id&&a.hp>0).length;
const wildPair=(animals:Critter[])=>animals.some(a=>a.id%2===0)&&animals.some(a=>a.id%2===1);
const woolPens=(g:Game,team=0)=>done(g,'pen',team);
/** Auto growth asks for a pen when wild sheep are in reach and none stands, and for a fibre workshop once a pen holds sheep (or fleece is waiting). Pure read. */
export function woolBuildWanted(g:Game,team=0):BldType|null{
 if(!active(g)||g.popNow(team)<R.minPop||!hearthFinished(g,team))return null;
 const open=g.state.buildings.filter(b=>b.team===team&&b.hp>0&&b.type!=='farm'&&!g.finished(b)).length;
 // WOOL4: a further workshop may start beside a couple of open sites when wool is piling up
 if(open>0){
  if(!(WOOL4_RULES.shops&&WOOL3_RULES.speed&&open<=WOOL4_RULES.sites))return null;
  const shops=mine(g,'fibreWorkshop',team);
  if(!shops.length||shops.length>=WOOL4_RULES.maxShops||shops.some(b=>!g.finished(b))||mine(g,'pen',team).some(b=>!g.finished(b)))return null;
  const need=WOOL4_RULES.stock[shops.length-1]??1e9;
  return ((items_(g,team).rawWool||0)+(items_(g,team).cleanWool||0))>=need&&reserveSeconds(g,team)>=R.minReserve2&&g.popCap(team)-g.popNow(team)>=R.spareBeds?'fibreWorkshop':null;
 }
 const rich=reserveSeconds(g,team)>=R.minReserve2&&g.popCap(team)-g.popNow(team)>=R.spareBeds;
 if(team!==0)return !mine(g,'fibreWorkshop',team).length&&rich&&(items_(g,team).rawWool||0)>=4?'fibreWorkshop':null;
 const pens=mine(g,'pen',team);
 if(!pens.length){if(!rich)return null;return reachableSheep(g,undefined,team).length||wildPair(reachableStock(g,'goat',undefined,team))?'pen':null;}
 // Once wool production is established, a second pasture can supply milk even when felt is plentiful.
 if(WOOL5_RULES.herd&&rich&&pens.length===1&&g.finished(pens[0])&&done(g,'fibreWorkshop',team).length&&
    sheepInPen(g,pens[0])>=R.seedPair&&wildPair(reachableStock(g,'goat',undefined,team)))return 'pen';
 if(WOOL5_RULES.herd&&pens.length>0&&pens.length<WOOL5_RULES.maxPens&&rich&&pens.every(p=>g.finished(p)&&sheepInPen(g,p)+WOOL5_RULES.fullSlack>=surveyPenPasture(g,p).eligibleCapacity)&&done(g,'fibreWorkshop',team).length>0&&(items_(g,team).felt||0)<WOOL5_RULES.feltBelow&&reachableSheep(g,undefined,team).length>=WOOL5_RULES.minWild)return 'pen';
 if(WOOL4_RULES.shops&&WOOL3_RULES.speed){const n=mine(g,'fibreWorkshop',team).length;
  if(n>=1&&n<WOOL4_RULES.maxShops&&done(g,'fibreWorkshop',team).length===n&&((items_(g,team).rawWool||0)+(items_(g,team).cleanWool||0))>=(WOOL4_RULES.stock[n-1]??1e9)&&reserveSeconds(g,team)>=R.minReserve2)return 'fibreWorkshop';
 }else if(WOOL3_RULES.speed&&mine(g,'fibreWorkshop',team).length===1&&done(g,'fibreWorkshop',team).length===1&&((items_(g,team).rawWool||0)+(items_(g,team).cleanWool||0))>=WOOL3_RULES.secondShopStock&&reserveSeconds(g,team)>=R.minReserve2)return 'fibreWorkshop';
 if(!mine(g,'fibreWorkshop',team).length&&reserveSeconds(g,team)>=R.minReserve&&(woolPens(g,team).some(p=>sheepInPen(g,p)>0)||(items_(g,team).rawWool||0)>0))return 'fibreWorkshop';
 return null;
}
/** A pen plan near the hearths with real pasture: the biggest of a few sizes (a larger pen holds more breeding sheep; fence wood grows slowly with the size) whose open spot has usable ground for at least minPenCapacity. Null when none. */
export function penPlan(g:Game,hall:{x:number;z:number}):{x:number;z:number;w:number;d:number}|null{
 const ok=(x:number,z:number,side:number,need:number)=>surveyPenPasture(g,{id:-1,x,z,w:side,d:side} as unknown as Building).eligibleCapacity>=need&&g.placementIssue('pen',x,z,0,{w:side,d:side})===null&&g.workBoard.connected(g,hall.x,hall.z,x,z);
 for(const side of R.penSides){
  const need=side>=14?R.herdTarget:R.minPenCapacity;
  // a ring walk round the hearths (the default open-spot ring is too small for a big pen); first fit wins
  for(const r of R.penRings)for(let k=0;k<12;k++){
   const ang=k/12*Math.PI*2+r*.37,x=Math.round((hall.x+Math.cos(ang)*r)/2)*2,z=Math.round((hall.z+Math.sin(ang)*r)/2)*2;
   if(ok(x,z,side,need))return{x,z,w:side,d:side};
  }
 }
 const spot=g.findOpenSpot(hall.x,hall.z,'pen',0);
 return spot&&ok(spot.x,spot.z,10,R.minPenCapacity)?{x:spot.x,z:spot.z,w:10,d:10}:null;
}
export type Clock={review:number;scouts:Map<number,{sheep:number;until:number}>;cool:Map<number,number>;walked:Map<number,number>};
const clocks=new WeakMap<Game['state'],Map<number,Clock>>();
export const clockOf=(g:Game,team=0)=>{let m=clocks.get(g.state);if(!m)clocks.set(g.state,m=new Map());let c=m.get(team);if(!c){c={review:-Infinity,scouts:new Map(),cool:new Map(),walked:new Map()};m.set(team,c);}return c;};
/** An adult who can be sent on a wool errand without pulling someone off a paid job; idle first, then food gatherers. */
export const freeHand=(g:Game,u:Unit,team=0)=>u.team===team&&u.hp>0&&u.type==='worker'&&!u.militia&&!isDependent(g,u)&&u.enslavedFrom===undefined&&!u.haulage&&availableToPlanner(u);
const rank=(u:Unit)=>u.order==='gather'?1:0;
function tame(g:Game,c:Clock,team=0){
 // Finish one breeding pair per pasture. Never fill a horse pen or override a manual search.
 const pens=woolPens(g,team);
 const hasSheep=pens.some(p=>sheepInPen(g,p)>=2);
 const hasGoats=pens.some(p=>penAnimals(g,p.id).some(a=>a.species==='goat'));
 let pen:Building|undefined,species:SmallStock='sheep',neededSex:string|undefined;
 for(const p of WOOL5_RULES.herd?pens:pens.slice(0,1)){
  if(p.keeperPaused||p.goatSearch||p.penPolicy==='keep'||penPlacesReserved(g,p.id))continue;
  const herd=penAnimals(g,p.id),kind=herd[0]?.species;
  if(kind&&kind!=='goat'&&kind!=='sheep'||herd.some(a=>a.species!==kind))continue;
  if(penPlacesOccupied(g,p.id)+(kind?1:2)>surveyPenPasture(g,p).eligibleCapacity)continue;
  if(herd.some(a=>a.sex!==herd[0].sex))continue;
  neededSex=kind?(herd[0].sex==='female'?'male':'female'):undefined;
  species=kind??((hasSheep&&!hasGoats||!wildPair(reachableSheep(g,p,team)))&&wildPair(reachableStock(g,'goat',p,team))?'goat':'sheep');
  if(!reachableStock(g,species,p,team).some(a=>!neededSex||(a.id%2?'female':'male')===neededSex))continue;
  pen=p;break;
 }
 if(!pen){c.scouts.clear();return;}
 const wanted=(a:Critter)=>a.species===species&&(!neededSex||(a.id%2?'female':'male')===neededSex);
 const calm=calendar(g).phase!==3;
 // a scout that now sees its sheep starts the paid capture
 for(const [id,s] of [...c.scouts]){
  const u=g.state.units.find(x=>x.id===id&&x.hp>0),a=g.state.wildlife.find(w=>w.id===s.sheep&&w.hp>0);
  if(!u||!a||!wanted(a)||g.state.time>s.until||u.tamingWork){c.scouts.delete(id);if(u&&!u.tamingWork&&g.state.time>s.until)c.cool.set(id,g.state.time+R.scoutCooldown);continue;}
  // Drop a stale search as soon as its scout receives another assignment.
  if(u.jobLock||u.stationOnArrival||u.buildOrder!==undefined||u.constructionQueue||u.carry>0||u.emergency||u.recalled||hasTaskCommitment(u)||
     (u.order!=='move'&&u.order!=='idle')||Object.values(u.itemCargo||{}).some(n=>n>0)){c.scouts.delete(id);continue;}
  if(g.visibleAt(a.x,a.z)&&Math.hypot(u.x-a.x,u.z-a.z)<=R.sightMetres*2){
   u.order='hold';
   if(beginHerdTaming(g,pen.id,u.id,species,false,a.id)){c.scouts.delete(id);continue;}
   c.scouts.delete(id);c.cool.set(id,g.state.time+R.scoutCooldown);u.order='idle';continue;
  }
  if(u.order!=='move'||Math.hypot(u.tx-a.x,u.tz-a.z)>R.sightMetres){u.order='move';u.tx=a.x;u.tz=a.z;u.target=null;u.node=null;g.invalidateRoute(u);}
 }
 if(!calm||c.scouts.size||g.state.units.some(u=>u.hp>0&&u.tamingWork?.pen===pen.id))return;
 const surveyCap=surveyPenPasture(g,pen).eligibleCapacity;
 if(penPlacesOccupied(g,pen.id)+penPlacesReserved(g,pen.id)+1>surveyCap)return;
 if(reserveSeconds(g,team)<R.minReserve||g.tribe(team).food<HERD.tamingFood*3||g.popNow(team)<R.minPop)return;
 // new lambs fill the pen once a pair lives there; capture only while the herd cannot breed by itself
 const sheep=reachableStock(g,species,pen,team).filter(a=>wanted(a)&&!g.state.units.some(u=>u.hp>0&&u.tamingWork?.animal===a.id)&&g.workBoard.connected(g,a.x,a.z,pen.x,pen.z)).sort((a,b)=>Math.hypot(a.x-pen.x,a.z-pen.z)-Math.hypot(b.x-pen.x,b.z-pen.z));
 for(const a of sheep){
  const hands=g.state.units.filter(u=>freeHand(g,u,team)&&(c.cool.get(u.id)??-Infinity)<=g.state.time&&g.workBoard.connected(g,u.x,u.z,a.x,a.z)).sort((x,y)=>rank(x)-rank(y)||Math.hypot(x.x-a.x,x.z-a.z)-Math.hypot(y.x-a.x,y.z-a.z));
  const u=hands[0];if(!u)return;
  if(g.visibleAt(a.x,a.z)){u.order='hold';if(beginHerdTaming(g,pen.id,u.id,species,false,a.id))return;u.order='idle';continue;}
  g.interruptMission(u);u.order='move';u.tx=a.x;u.tz=a.z;u.target=null;u.node=null;u.workReason='Walking toward wild '+species+' to bring them home';g.invalidateRoute(u);
  c.scouts.set(u.id,{sheep:a.id,until:g.state.time+R.scoutSeconds});return;
 }
}
/** The herd always has a keeper once it has sheep: the capture handler usually becomes it; this replaces one that died or was reassigned. */
function keep(g:Game,team=0){
 for(const pen of woolPens(g,team)){
  if(pen.keeperPaused||pen.penPolicy)continue;
  if(!penAnimals(g,pen.id).some(a=>a.species==='sheep'||a.species==='goat'))continue;
  if(g.state.units.some(u=>u.hp>0&&u.tamingWork?.pen===pen.id))continue;
  if(reserveSeconds(g,team)<R.minReserve/2)continue;
  const have=g.state.units.filter(u=>u.hp>0&&u.team===team&&u.husbandryWork?.pen===pen.id&&u.husbandryWork.action==='care').length;
  if(have<R.keepersMax)assignWorker(g,pen.id,'care');
 }
}
function assignWorker(g:Game,penId:number,action:'care'|'shear'){
 return assignHusbandry(g,penId,action,undefined,u=>availableToPlanner(u,'husbandryWork'));
}
/** WOOL2: a hand sent to mine a little stone for the workshop and hearths. */
function stoneSupply(g:Game,c:Clock,team=0){
 if(!WOOL2_RULES.stone||calendar(g).phase===3||!woolPens(g,team).length)return;
 const t=g.tribe(team),need=mine(g,'fibreWorkshop',team).length?WOOL2_RULES.reserve:WOOL2_RULES.reserveNoShop;
 if((t.stone||0)>=need||reserveSeconds(g,team)<Math.max(R.minReserve,WOOL2_RULES.minReserve))return;
 if(g.state.units.filter(u=>u.hp>0&&u.team===team&&u.order==='gather'&&u.job==='stone').length>=WOOL2_RULES.miners)return;
 const node=stoneReach(g,STONE_SUPPLY_RULES.anchorRange,undefined,undefined,team);if(!node)return;
 const u=g.state.units.filter(u=>freeHand(g,u,team)&&(c.cool.get(u.id)??-Infinity)<=g.state.time&&g.workBoard.connected(g,u.x,u.z,node.node.x,node.node.z)).sort((a,b)=>rank(a)-rank(b)||Math.hypot(a.x-node.node.x,a.z-node.node.z)-Math.hypot(b.x-node.node.x,b.z-node.node.z))[0];
 if(!u)return;
 g.interruptMission(u);u.order='gather';u.job='stone';u.jobLock=false;u.huntOnly=false;u.node=node.node;u.target=null;u.gatherT=0;u.workReason='Mining a little stone for the workshop and hearths';
 c.cool.set(u.id,g.state.time+WOOL2_RULES.cooldown);g.workBoard.reset();
}
function shear(g:Game,team=0){
 for(const pen of woolPens(g,team)){
  if(pen.keeperPaused||pen.penPolicy==='keep')continue;
  if(WOOL2_RULES.shearer)for(const u of g.state.units)if(u.hp>0&&u.team===team&&u.husbandryWork?.pen===pen.id&&u.husbandryWork.action==='shear'&&u.type!=='worker'){u.husbandryWork=undefined;u.order='idle';}
  // WOOL3: a shear job whose unit was put back on a gather or idle order never runs (the executor needs 'hold') and, counted as working, kept every other shearer away: clear it and free the sheep
  if(WOOL3_RULES.speed)for(const u of g.state.units)if(u.hp>0&&u.team===team&&u.husbandryWork?.pen===pen.id&&u.husbandryWork.action==='shear'&&u.husbandryWork.progress===0&&['gather','idle'].includes(u.order)){u.husbandryWork=undefined;u.order='idle';}
  const working=g.state.units.filter(u=>u.hp>0&&u.husbandryWork?.pen===pen.id&&u.husbandryWork.action==='shear'&&(!WOOL3_RULES.speed||!u.husbandryWork.paused)).length;
  if(working>0&&!WOOL3_RULES.speed)continue;
  const ripe=penAnimals(g,pen.id).filter(a=>a.species==='sheep'&&a.fleece&&g.state.time-a.born>=herdMaturity('sheep',g.state)&&a.fleece.units>=R.shearAt&&insidePen(pen,a.x,a.z)&&!g.state.units.some(u=>u.hp>0&&u.husbandryWork?.animal===a.id)).sort((a,b)=>b.fleece!.units-a.fleece!.units);
  const cap=!WOOL3_RULES.speed?1:ripe.length+working>=WOOL3_RULES.shearTwo?WOOL3_RULES.shearers:1;
  if(!ripe.length||working>=cap||reserveSeconds(g,team)<R.minReserve)continue;
  if(!assignWorker(g,pen.id,'shear'))continue;
  // the executor takes the first sheep with a unit of fleece; point the first job at the ripest one (later ones keep the unreserved sheep the executor chose)
  if(working===0){const u=g.state.units.find(u=>u.hp>0&&u.husbandryWork?.pen===pen.id&&u.husbandryWork.action==='shear'&&u.husbandryWork.phase==='pen'&&u.husbandryWork.progress===0);
   if(u)u.husbandryWork!.animal=ripe[0].id;}
 }
}
export const atStores=(g:Game,u:Unit,team=0)=>atSupplyDrop(g,u,team);
export function walkToStores(g:Game,u:Unit,c:Clock,team=0):boolean{
 if((c.walked.get(u.id)??-Infinity)>g.state.time)return false;
 const d=supplyDrops(g,team).map(d=>({d,p:supplyApproach(g,u,d)})).filter(x=>!!x.p).sort((a,b)=>Math.hypot(a.p!.x-u.x,a.p!.z-u.z)-Math.hypot(b.p!.x-u.x,b.p!.z-u.z))[0];
 if(!d||Math.hypot(d.p!.x-u.x,d.p!.z-u.z)>260)return false;
 g.interruptMission(u);u.order='move';u.tx=d.p!.x;u.tz=d.p!.z;u.target=null;u.node=null;u.workReason='Walking to the stores for wool work';g.invalidateRoute(u);c.walked.set(u.id,g.state.time+90);return true;
}
export const busyAt=(g:Game,b:Building,team=0)=>(g.state.production?.projects||[]).some(p=>p.team===team&&p.workplace===b.id&&!['complete','lost'].includes(p.phase));
type Step={recipe:'washWool'|'feltWool'|'twistCordageHand';site:'fibreWorkshop'|'hearth'};
/** Every wool recipe the stock allows, in priority order. Pure read. */
export function woolSteps(g:Game,team=0):Step[]{
 const i=items_(g,team),out:Step[]=[];
 const cord=(i.plantFibre||0)>=4&&(i.cordage||0)<R.cordageFloor+Math.ceil((i.felt||0)/2)&&done(g,'hearth',team).length>0;
 // WOOL3: felt waits at the tailor for one cordage: twist it first
 if(WOOL3_RULES.speed&&cord&&(i.felt||0)>=2&&(i.cordage||0)<1)out.push({recipe:'twistCordageHand',site:'hearth'});
 const shops=done(g,'fibreWorkshop',team).length,par=WOOL4_RULES.parallel&&WOOL3_RULES.speed;
 const rep=(n:number,s:Step):Step[]=>Array.from({length:par?Math.max(1,Math.min(shops,n)):1},()=>s);
 const wash:Step[]=(i.rawWool||0)>=4&&shops?rep(Math.floor((i.rawWool||0)/4),{recipe:'washWool',site:'fibreWorkshop'}):[];
 const felt:Step[]=(i.cleanWool||0)>=4&&(i.felt||0)<R.feltCap&&shops?rep(Math.min(Math.floor((i.cleanWool||0)/4),Math.ceil((R.feltCap-(i.felt||0))/2)),{recipe:'feltWool',site:'fibreWorkshop'}):[];
 // WOOL3: with one workplace per recipe, washing first starved felting (clean wool 22, felt 0): felt first while there is clean wool for it
 out.push(...(WOOL3_RULES.speed?[...felt,...wash]:[...wash,...felt]));
 if(cord&&!out.some(s=>s.recipe==='twistCordageHand'))out.push({recipe:'twistCordageHand',site:'hearth'});
 return out;
}
/** The next wool recipe the stock allows and its workplace type, or null. Pure read. */
export function woolStep(g:Game,team=0):Step|null{
 const i=items_(g,team);
 if((i.rawWool||0)>=4&&done(g,'fibreWorkshop',team).length)return{recipe:'washWool',site:'fibreWorkshop'};
 if((i.cleanWool||0)>=4&&(i.felt||0)<R.feltCap&&done(g,'fibreWorkshop',team).length)return{recipe:'feltWool',site:'fibreWorkshop'};
 if((i.plantFibre||0)>=4&&(i.cordage||0)<R.cordageFloor+Math.ceil((i.felt||0)/2)&&done(g,'hearth',team).length)return{recipe:'twistCordageHand',site:'hearth'};
 return null;
}
function craft(g:Game,c:Clock,team=0){
 const res=reserveSeconds(g,team),thin=WOOL5_RULES.craft&&res<R.minReserve;
 if(res<(WOOL5_RULES.craft?WOOL5_RULES.craftReserve:R.minReserve))return;
 const steps=WOOL3_RULES.speed?woolSteps(g,team):(()=>{const s=woolStep(g,team);return s?[s]:[];})();
 let started=0;
 for(const step of steps){
  if(thin&&started>=1)break;
  if(started>=(WOOL3_RULES.speed?(WOOL4_RULES.parallel?WOOL4_RULES.steps:WOOL3_RULES.steps):1))break;
  const b=done(g,step.site,team).find(b=>!busyAt(g,b,team));if(!b)continue;
  const hands=g.state.units.filter(u=>freeHand(g,u,team)&&u.order!=='gather'&&!u.productionProjectId);
  const here=hands.filter(u=>atStores(g,u,team)).sort((a,b2)=>Math.hypot(a.x-b.x,a.z-b.z)-Math.hypot(b2.x-b.x,b2.z-b.z));
  let ok=false;
  for(const u of here){if(productionIssue(g,step.recipe,b.id,u.id))continue;if(beginProduction(g,step.recipe,b.id,u.id)){ok=true;break;}}
  if(ok){started++;continue;}
  if(here.length)continue;
  const idle=hands.find(u=>u.order==='idle'&&!atStores(g,u,team));if(idle){walkToStores(g,idle,c,team);continue;}
  // WOOL3: nobody idle: a gatherer is walked in, only from a healthy larder
  if(WOOL3_RULES.speed&&reserveSeconds(g,team)>=WOOL3_RULES.pullReserve){
   const gh=g.state.units.filter(u=>freeHand(g,u,team)&&u.order==='gather'&&!atStores(g,u,team)).sort((a,b2)=>Math.hypot(a.x-b.x,a.z-b.z)-Math.hypot(b2.x-b.x,b2.z-b.z))[0];
   if(gh)walkToStores(g,gh,c,team);
  }
 }
}
/** Cordage for the coats: once felt is coming (clean wool, felt or a pen with sheep) and the stores run short of cordage and bast, one hand inspects trees and gathers a batch. */
/** How many hands should be gathering bast now (0 = none). Pure read. */
export function fibreHandsWanted(g:Game,team=0):number{
 const i=items_(g,team),floor=WOOL5_RULES.fibre?WOOL5_RULES.fibreFloor:R.fibreGatherFloor;if((i.plantFibre||0)>=floor||(i.cordage||0)>=R.cordageFloor+Math.ceil((i.felt||0)/2))return 0;
 if(!((i.felt||0)>0||(i.cleanWool||0)>0||(i.rawWool||0)>0||woolPens(g,team).some(p=>sheepInPen(g,p)>0)))return 0;
 return WOOL5_RULES.fibre&&(i.felt||0)>=2&&(i.plantFibre||0)<4?WOOL5_RULES.fibreHands:1;
}
function fibre(g:Game,c:Clock,team=0){
 const want=fibreHandsWanted(g,team);if(!want)return;
 if(reserveSeconds(g,team)<R.minReserve||g.state.units.filter(u=>u.hp>0&&u.team===team&&u.fibreWork).length>=want)return;
 const u=g.state.units.filter(u=>freeHand(g,u,team)&&(c.cool.get(u.id)??-Infinity)<=g.state.time).sort((a,b)=>rank(a)-rank(b))[0];if(!u)return;
 const ready=()=>fibreReport(g,team).patches.filter(p=>p.sourceAlive&&p.remaining>=FIBRE_RULES.batch&&!g.state.units.some(o=>o!==u&&o.hp>0&&o.fibreWork?.patchId===p.id)).sort((a,b)=>Math.hypot(a.x-u.x,a.z-u.z)-Math.hypot(b.x-u.x,b.z-u.z))[0];
 let p=ready();if(!p){surveyFibre(g,u.id,team!==0,team,knownTo(g,team));p=ready();}
 if(!p){c.cool.set(u.id,g.state.time+R.scoutCooldown*3);return;}
 if(!beginFibreGather(g,u.id,p.id,team))c.cool.set(u.id,g.state.time+R.scoutCooldown);
}
/** Once per second from the main step; reviews every few seconds. */
export function tickAutoWool(g:Game,team=0){
 if(!active(g))return false;
 const c=clockOf(g,team);if(g.state.time<c.review)return false;c.review=g.state.time+R.reviewSeconds;
 if(!woolRuntime.work)return true;
 // another people counts its flock by head (rivalHerding.ts) and shears it into the same raw wool (rivalWool.ts); washing, felting and twisting are this same work
 if(team!==0){if(mine(g,'fibreWorkshop',team).length){craft(g,c,team);fibre(g,c,team);}return true;}
 if(!woolPens(g,team).length)return true;
 tame(g,c,team);keep(g,team);shear(g,team);craft(g,c,team);fibre(g,c,team);stoneSupply(g,c,team);
 return true;
}
export const WOOL_SHEARING=SHEEP_RULES.shearSeconds;
