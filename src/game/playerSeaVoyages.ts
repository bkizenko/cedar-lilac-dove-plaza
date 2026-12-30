import type {Game} from './sim';
import type {GameState,Unit} from './types';
import {beginRiverboat,boardRiverboat,boatCrew,recallRiverboat,riverboatWaterPoint,landRiverboat,commandRiverboat,riverboatDestination} from './boats';
import {beginBoatExploration} from './boatExploration';
import {FOOD_PER_PERSON_SECOND} from './settlement';
import {catchFish,forageRoll} from './wildForage';
import {lifeEvent} from './communities';
import {receiveFood} from './pantry';
import {resumeHaulageProject} from './haulage';
import {dispatchAbstractExploration,landExpeditionMuster,explorationResidentIssue,exploredColonySite,answerExplorerColony,explorationParties,type ExplorationOrder} from './explorationParties';
import {supplyDrops,supplyApproach,supplyReached} from './campAnchor';

export type PlayerSeaVoyage={id:number;members:number[];food:number;dock?:number;boat?:number;phase:'preparing'|'sailing'|'returning';status:string;review:number;fishAt:number;landfalls?:{x:number;z:number}[];landOrder?:ExplorationOrder;landMuster?:{x:number;z:number};siteProposal?:{x:number;z:number;reason:string;shoreX:number;shoreZ:number};siteReview?:number;colonyApproved?:boolean};
export const playerSeaVoyages=(g:Game)=>g.state.playerSeaVoyages??[];
export const reservedVoyager=(g:Game,id:number)=>playerSeaVoyages(g).some(p=>p.members.includes(id));
export const voyageFeeding=(g:Game,u:Unit)=>u.boat?.phase==='aboard'&&playerSeaVoyages(g).some(p=>p.boat===u.boat?.id&&p.members.includes(u.id));
const preparing='Preparing expedition';
const returned='Home after the recall horn — awaiting orders';
export const needsJourneyPreparation=(u:Unit)=>!!(u.haulage||u.carry>0||(u.waterWork?.liters||0)>0);
export function requestPlayerSeaVoyage(g:Game,o:ExplorationOrder){
 const ids=[...new Set(o.members)],crew=ids.map(id=>g.state.units.find(u=>u.id===id)!);
 if(crew.some(u=>!u||explorationResidentIssue(g,u)))return {accepted:false,reason:'Crew unavailable.'};
 for(const u of crew){
  g.interruptMission(u);u.order='hold';u.stationOnArrival=true;u.node=null;u.target=null;u.workReason=preparing;
  if(needsJourneyPreparation(u)){u.recalled=true;u.order='return';}
 }
 g.spend(0,{food:o.provisions});
 if(o.mode==='land'&&o.weapon&&o.weapons)g.tribe(0)[o.weapon]-=o.weapons;
 const waitingForDock=o.mode==='sea'&&!g.state.buildings.some(b=>b.team===0&&b.type==='dock'&&b.hp>0&&g.finished(b));
 const p:PlayerSeaVoyage={id:g.id(),members:ids,food:o.provisions,phase:'preparing',status:waitingForDock?'Waiting for a reachable dock':'Preparing crew',review:0,fishAt:0,...(o.mode==='land'?{landOrder:o}:{})};
 (g.state.playerSeaVoyages??=[]).push(p);return {accepted:true,reason:waitingForDock?'Crew and food reserved. A reachable dock is needed before departure.':'Expedition ordered.',id:p.id};
}
function finish(g:Game,p:PlayerSeaVoyage,crew:Unit[],refund:boolean){
 if(refund&&p.food>0)receiveFood(g,0,p.food);
 if(refund&&p.landOrder?.weapon&&p.landOrder.weapons)g.tribe(0)[p.landOrder.weapon]+=p.landOrder.weapons;
 for(const u of crew)if(!u.boat&&(u.workReason?.startsWith('Sea voyage')||u.workReason==='Preparing a sea voyage'||u.workReason===preparing||u.workReason===returned)){if(u.recalled){u.stationOnArrival=false;}else{u.order='idle';u.stationOnArrival=undefined;u.workReason='Back to village work';}}
 g.state.playerSeaVoyages=playerSeaVoyages(g).filter(v=>v!==p);
}
/** Transfer personal equipment only at an actual depot and to a nearby adult. */
function returnTransport(g:Game,u:Unit){
 if(!u.haulage)return true;
 if(u.packAnimal||u.draftCart)return false;
 const drop=supplyDrops(g,u.team).find(h=>{const spot=supplyApproach(g,u,h);return spot&&supplyReached(g,u,h,spot);});
 if(!drop){u.recalled=true;u.stationOnArrival=true;u.order='return';return false;}
 const receiver=g.state.units.find(v=>v!==u&&v.team===u.team&&!v.haulage&&!reservedVoyager(g,v.id)&&!explorationResidentIssue(g,v)&&!needsJourneyPreparation(v)&&Math.hypot(v.x-u.x,v.z-u.z)<=4&&g.canStep(u,v.x,v.z));
 if(!receiver)return false;
 receiver.haulage=u.haulage;if(u.motor!==undefined){receiver.motor=u.motor;delete u.motor;}if(u.cartIdentity){receiver.cartIdentity=u.cartIdentity;delete u.cartIdentity;}delete u.haulage;return true;
}
export function recallPlayerSeaVoyage(g:Game,id:number){
 const p=playerSeaVoyages(g).find(v=>v.id===id);if(!p)return false;
 if(p.phase==='preparing'&&!g.state.units.some(u=>p.members.includes(u.id)&&u.boat)){finish(g,p,g.state.units.filter(u=>p.members.includes(u.id)),true);return true;}
 delete p.colonyApproved;delete p.siteProposal;p.phase='returning';p.status='Returning to the dock';p.review=0;
 if(p.boat!==undefined)recallRiverboat(g,p.boat);return true;
}
export function answerSeaColony(g:Game,id:number,accept:boolean){
 const p=playerSeaVoyages(g).find(p=>p.id===id&&p.phase==='sailing'&&p.siteProposal&&!p.colonyApproved);
 if(!p?.siteProposal)return{accepted:false,reason:'Proposal unavailable'};
 if(!accept){delete p.siteProposal;p.siteReview=g.state.time+600;return{accepted:true,reason:'Keep exploring'};}
 const dest=p.siteProposal;
 const b=g.state.boats?.find(b=>b.id===p.boat&&b.hp>0);
 const water=b&&riverboatDestination(g,b,dest.shoreX,dest.shoreZ);
 if(!b||!water||Math.hypot(water.x-dest.shoreX,water.z-dest.shoreZ)>10||!commandRiverboat(g,b.id,water.x,water.z)){return{accepted:false,reason:'No safe landing route'};}
 p.colonyApproved=true;p.review=0;return{accepted:true,reason:'Landing at new town site'};
}
export function tickPlayerSeaVoyages(g:Game,dt:number){
 for(const p of playerSeaVoyages(g)){
  const crew=g.state.units.filter(u=>u.team===0&&u.hp>0&&p.members.includes(u.id));
  if(!crew.length){finish(g,p,[],false);continue;}
  const boat=g.state.boats?.find(b=>b.id===p.boat&&b.hp>0&&b.team===0);
  const aboard=crew.filter(u=>u.boat?.phase==='aboard'&&u.boat.id===boat?.id);
  if(aboard.length){
   const need=aboard.length*FOOD_PER_PERSON_SECOND*dt,eaten=Math.min(need,p.food);p.food-=eaten;
   const deficit=1-eaten/Math.max(need,.000001);
   for(const u of aboard){const h=u.hunger||0;u.hunger=Math.max(0,Math.min(1200,h+dt*(deficit-3*(1-deficit))));u.hp=Math.max(0,u.hp-Math.max(0,Math.max(0,u.hunger-60)-Math.max(0,h-60))*u.maxHp/160);}
  }
  if(g.state.time<p.review)continue;p.review=g.state.time+5;
  if(boat&&aboard.length&&g.state.time>=p.fishAt){p.fishAt=g.state.time+14;const roll=forageRoll(g,0x5fa1,p.id,Math.floor(g.state.time/14));p.food+=catchFish(g,boat,Math.max(0,Math.min(aboard.length*24,120)-p.food),aboard.length,roll);}
  if(p.phase==='returning'){
   if(!boat||!crew.some(u=>u.boat)){finish(g,p,crew,!!boat);continue;}
   if(!boat.exploration&&boat.captain!==undefined)recallRiverboat(g,boat.id);continue;
  }
  if(p.phase==='sailing'){
   if(p.colonyApproved&&p.siteProposal&&boat){
    const site=p.siteProposal,shore={x:site.shoreX,z:site.shoreZ};
    if(aboard.length&&Math.hypot(boat.x-shore.x,boat.z-shore.z)<=10){landRiverboat(g,boat.id,shore);p.status='Landing';continue;}
    if(!crew.some(u=>u.boat)){
     // Turn living, disembarked sailors into the actual founding expedition, not a duplicate population.
     const result=dispatchAbstractExploration(g,{mode:'land',members:crew.map(u=>u.id),provisions:p.food,goal:site},true,shore);
     if(result.accepted){g.state.playerSeaVoyages=playerSeaVoyages(g).filter(v=>v!==p);const land=explorationParties(g).find(q=>q.id===result.id);if(land){land.siteProposal={x:site.x,z:site.z,reason:site.reason};answerExplorerColony(g,land.id,true);}}
     continue;
    }
    p.status='Sailing to landing shore';continue;
   }
   if(!boat||!crew.some(u=>u.boat)){finish(g,p,crew,false);continue;}
   if(boat.exploration?.returning){p.phase='returning';p.status='Returning to dock';boat.exploration.landOnReturn=true;continue;}
   if(!boat.exploration){p.status='Survey paused · select the boat or recall';continue;}
   if(boat&&(!p.landfalls||p.landfalls.length<16)){
    const home=g.campOf(0);
    for(let i=0;i<12;i++){const a=i*Math.PI/6,x=boat.x+Math.cos(a)*25,z=boat.z+Math.sin(a)*25;
     if(!g.withinWorld(x,z,8)||!g.exploredAt(x,z)||!g.walkable(x,z)||g.height(x,z)<g.waterAt(x,z)+.3||Math.hypot(x-home.x,z-home.z)<80||(p.landfalls??[]).some(l=>Math.hypot(l.x-x,l.z-z)<130)||g.workBoard.connected(g,home.x,home.z,x,z))continue;
     (p.landfalls??=[]).push({x,z});lifeEvent(g,0,'Our sea explorers have sighted a new landmass.',x,z);break;
    }
   }
   if(g.state.settlements&&!p.siteProposal&&g.state.time>=(p.siteReview??0)&&crew.length>=2){
    p.siteReview=g.state.time+90;let shore:{x:number;z:number}|undefined;
    for(let r=4;r<=10&&!shore;r+=2)for(let i=0;i<12;i++){const a=i*Math.PI/6,x=boat.x+r*Math.cos(a),z=boat.z+r*Math.sin(a);if(g.exploredAt(x,z)&&g.walkable(x,z)&&g.height(x,z)>g.waterAt(x,z)+.3){shore={x,z};break;}}
    if(shore){const site=exploredColonySite(g,shore);if(site){p.siteProposal={...site,shoreX:shore.x,shoreZ:shore.z};lifeEvent(g,0,'Sea explorers request permission to found a town.',site.x,site.z);}}
   }
   p.status=p.food<crew.length*3?'Low food · fishing':'Exploring';continue;
  }
  // An explicit order supersedes a waiting voyage; do not steal the person back.
  p.members=p.members.filter(id=>crew.some(u=>u.id===id&&(u.boat||u.haulageWork||u.workReason?.startsWith('Sea voyage')||u.workReason==='Preparing a sea voyage'||u.workReason===preparing||u.recalled||u.workReason===returned||u.order==='hold'&&u.workReason==='At your destination — waiting for orders')));
  if(!p.members.length){finish(g,p,[],true);continue;}
  const ready=crew.filter(u=>p.members.includes(u.id));
  if(ready.length<2&&!ready.some(u=>u.boat)){finish(g,p,ready,true);continue;}
  const waiting=ready.filter(u=>!u.boat&&(u.recalled||u.emergency||u.carry>0||(u.waterWork?.liters||0)>0||!returnTransport(g,u)));
  if(waiting.length){p.status=waiting.some(u=>u.haulage)?'Returning transport':'Delivering supplies';continue;}
  if(p.landOrder){
   if(ready.length<2){finish(g,p,ready,true);continue;}
   const o={...p.landOrder,members:ready.map(u=>u.id),provisions:p.food};
   const muster=p.landMuster??landExpeditionMuster(g,o,ready);
   if(!muster||!g.walkable(muster.x,muster.z)){delete p.landMuster;p.status='Needs reachable expedition assembly point';continue;}
   p.landMuster=muster;
   let assembled=true;
   for(const u of ready)if(Math.hypot(u.x-muster.x,u.z-muster.z)>6){assembled=false;if(u.order!=='move'||Math.hypot(u.tx-muster.x,u.tz-muster.z)>2){u.order='move';u.stationOnArrival=true;u.tx=muster.x;u.tz=muster.z;u.node=null;u.target=null;g.invalidateRoute(u);}u.workReason=preparing;}
   if(!assembled){p.status='Walking to expedition assembly point';continue;}
   if(o.weapons&&o.weapons>ready.length){g.tribe(0)[o.weapon!]+=o.weapons-ready.length;o.weapons=ready.length;p.landOrder.weapons=ready.length;}
   const result=dispatchAbstractExploration(g,o,true,muster,muster);
   if(result.accepted)g.state.playerSeaVoyages=playerSeaVoyages(g).filter(v=>v!==p);
   else {delete p.landMuster;p.status=result.reason;}
   continue;
  }
  let dock=g.state.buildings.find(b=>b.id===p.dock&&b.team===0&&b.hp>0&&b.type==='dock');
  if(!dock){
   dock=g.state.buildings.filter(b=>b.team===0&&b.hp>0&&b.type==='dock'&&riverboatWaterPoint(g,b.x,b.z)&&ready.some(u=>g.interactionSpot(u,b))).sort((a,b)=>Math.hypot(a.x-ready[0].x,a.z-ready[0].z)-Math.hypot(b.x-ready[0].x,b.z-ready[0].z))[0];
   if(!dock){const sites=(g.world.dockSites||[]).filter(s=>g.exploredAt(s.x,s.z)&&!g.placementIssue('dock',s.x,s.z,0)&&ready.some(u=>g.workBoard.connected(g,u.x,u.z,s.x,s.z))).sort((a,b)=>Math.hypot(a.x-ready[0].x,a.z-ready[0].z)-Math.hypot(b.x-ready[0].x,b.z-ready[0].z));const s=sites[0];if(s&&g.placeBuilding('dock',s.x,s.z,0)){dock=g.state.buildings.find(b=>b.team===0&&b.type==='dock'&&Math.hypot(b.x-s.x,b.z-s.z)<2);}}
   if(!dock){p.status='Needs reachable dock';p.review=g.state.time+25;continue;}p.dock=dock.id;
  }
  if(!g.finished(dock)){p.status='Building the departure dock';continue;}
  const hull=boat??g.state.boats?.find(b=>b.team===0&&b.hp>0&&b.dock===dock!.id&&b.capacity>=ready.length&&!boatCrew(g,b.id).length&&!playerSeaVoyages(g).some(v=>v!==p&&v.boat===b.id)&&Math.hypot(b.x-dock!.x,b.z-dock!.z)<24);
  if(!hull){
   p.status='Building boat';
   const pending=g.state.haulageProjects?.find(q=>q.team===0&&q.work.workplace===dock!.id&&q.work.vessel&&!q.work.sailRigOrder&&(!q.work.hullOrder||q.work.hullOrder.mode==='build'));
   if(pending?.work.paused)resumeHaulageProject(g,pending.id,undefined,dock.id,'automatic');
   else if(!pending&&!g.state.units.some(u=>u.team===0&&u.haulageWork?.vessel&&u.haulageWork.workplace===dock!.id))beginRiverboat(g,dock.id);
   p.review=g.state.time+20;continue;
  }
  p.boat=hull.id;p.status='Boarding';
  for(const u of ready){if(u.boat||u.haulage||u.carry||u.emergency)continue;
   if(Math.hypot(u.x-hull.x,u.z-hull.z)<=24){boardRiverboat(g,hull.id,[u]);continue;}
   const spot=g.interactionSpot(u,dock);if(spot&&u.order!=='move'){u.order='move';u.stationOnArrival=true;u.tx=spot.x;u.tz=spot.z;g.invalidateRoute(u);}u.workReason='Sea voyage · walking to the dock';
  }
  if(ready.length&&ready.every(u=>u.boat?.id===hull.id&&u.boat.phase==='aboard')){
   const issue=beginBoatExploration(g,hull.id,true);
   if(issue){p.status=issue;continue;}p.phase='sailing';p.status='Exploring';
  }
 }
}
export function validPlayerSeaVoyages(s:GameState){
 const v=s.playerSeaVoyages;if(v===undefined)return true;
 return Array.isArray(v)&&v.length<=s.nextId&&v.every(p=>p&&Number.isSafeInteger(p.id)&&Array.isArray(p.members)&&p.members.length<=(p.landOrder?6:5)&&p.members.every(Number.isSafeInteger)&&Number.isFinite(p.food)&&p.food>=0&&p.food<=(p.landOrder?144:120)&&['preparing','sailing','returning'].includes(p.phase)&&(p.siteReview===undefined||Number.isFinite(p.siteReview))&&(p.colonyApproved===undefined||typeof p.colonyApproved==='boolean')&&(p.siteProposal===undefined||p.siteProposal&&[p.siteProposal.x,p.siteProposal.z,p.siteProposal.shoreX,p.siteProposal.shoreZ].every(Number.isFinite)&&typeof p.siteProposal.reason==='string'&&p.siteProposal.reason.length<150)&&typeof p.status==='string'&&p.status.length<250&&Number.isFinite(p.review)&&Number.isFinite(p.fishAt)&&(p.landfalls===undefined||Array.isArray(p.landfalls)&&p.landfalls.length<=16&&p.landfalls.every(l=>l&&Number.isFinite(l.x)&&Number.isFinite(l.z)))&&(p.landOrder===undefined||p.phase==='preparing'&&p.landOrder.mode==='land'&&Array.isArray(p.landOrder.members)&&p.landOrder.members.every(Number.isSafeInteger)&&Number.isFinite(p.landOrder.provisions)&&(p.landOrder.weapon===undefined||['spears','bows','blades'].includes(p.landOrder.weapon!)&&Number.isSafeInteger(p.landOrder.weapons)&&p.landOrder.weapons!>=1&&p.landOrder.weapons!<=6))&&(p.landMuster===undefined||p.landOrder!==undefined&&p.landMuster&&Number.isFinite(p.landMuster.x)&&Number.isFinite(p.landMuster.z))&&(p.dock===undefined||Number.isSafeInteger(p.dock))&&(p.boat===undefined||Number.isSafeInteger(p.boat)));
}
