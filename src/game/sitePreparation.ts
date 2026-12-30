import {spares} from './autoWorth';
import {foodGuardActive} from './foodGuard';
import {localTownFoodEmergency,workerAuto} from './settlements/localPolicy';
import {sharedAuto,buildsAlike} from './autoScope';
import {knownTo} from './autoKnown';
import {scanNodesIn} from './resourceGrid';
import {lifeEvent} from './communities';
import {BUILDINGS} from './constants';
import {towerPlatformSpec,validTowerPlatform} from './towerPlatforms';
import {queueConstruction} from './constructionQueue';
import type {Game} from './sim';
import type {Building,ResourceNode,Cost,Unit,BldType} from './types';
import {isDependent,reserveSeconds} from './settlement';
import {hasTaskCommitment} from './workCommitments';
import {releaseConstructionWorker} from './constructionOwnership';
import {reserveTreeWorker,releaseTreeWorker} from './workAllocation';
import {buildingCost} from './construction';
import {shapeContains,type FieldShape} from './fieldShape';
import {siteReachable} from './settlements/siteReach';
import {cancelManualHall} from './settlements/manualHall';
import {reviewStuckSites} from './stuckSites';
import {clearWildPlantStanding} from './ecology';
import {leftAlone} from './strayPeople';
export const SITE_PREPARATION_RULES={version:1,footprintMarginMetres:.25,maximumLooseStoneStock:240,maximumResources:2048,maximumWorkers:4} as const;
export type PreparationKind='tree'|'stone'|'forage';
export type PreparationResource={id:number;kind:PreparationKind;x:number;z:number;maxAmt:number};
export type SitePreparation={version:1;createdAt:number;paused?:true;completedAt?:number;cancelledAt?:number;resources:PreparationResource[];site:{type:BldType;x:number;z:number;w:number;d:number;towerPlatform?:Building['towerPlatform']};quote:Cost;paid:Cost};
export type PreparedSite=Building&{sitePreparation?:SitePreparation};
export function insidePreparationFootprint(b:Pick<Building,'x'|'z'|'w'|'d'>&{shape?:FieldShape},p:{x:number;z:number}){return shapeContains(b,p.x,p.z,SITE_PREPARATION_RULES.footprintMarginMetres);}
/** This classifies observed resources only. The caller must independently keep
 * terrain, water, structures and full-footprint exploration checks in force. */
export function sitePreparationSurvey(g:Game,b:Building){
 const nodes:ResourceNode[]=[],hw=b.w/2+1,hd=b.d/2+1,known=knownTo(g,b.team??0);
 for(const list of [g.state.trees,g.state.stones,g.state.forage])scanNodesIn(list,b.x-hw,b.x+hw,b.z-hd,b.z+hd,n=>{if(n.amount>0&&insidePreparationFootprint(b,n))nodes.push(n);return false;});
 const unknown=nodes.filter(n=>!known(n.x,n.z));
 const hard=nodes.filter(n=>n.kind==='stone'&&n.maxAmt>SITE_PREPARATION_RULES.maximumLooseStoneStock);
 // a tree on the line between two plots belongs to the site that claimed it first: claimed twice, the saved game could not be opened again
 const claimed=new Set<number>();if(nodes.length)for(const o of g.state.buildings){const p=o.sitePreparation;if(p&&o!==b&&o.id!==b.id&&o.hp>0&&p.completedAt===undefined&&p.cancelledAt===undefined)for(const r of p.resources)claimed.add(r.id);}
 const clearable=nodes.filter(n=>!unknown.includes(n)&&!hard.includes(n)&&!claimed.has(n.id));
 return{clearable,hard,unknown,claimed,issue:unknown.length?'Explore the whole site first':hard.length?'A substantial stone outcrop needs a different site or deliberate excavation':nodes.length>SITE_PREPARATION_RULES.maximumResources?'This clearing exceeds the bounded site plan':null};
}
/** Fresh-site receipt. Geometry remains the placement caller’s responsibility;
 * original dimensions, quote and finite source identities survive later upgrades.
 * Unpaid housing/blueprints retain their separate material-payment executor. */
export function reserveSitePreparation(g:Game,b:PreparedSite,mode:'fresh'|'paid'|'unpaid'='fresh',paidCost?:Cost){
 if(b.sitePreparation)return validSitePreparation(b.sitePreparation,b);
 if(g.state.ended||!buildsAlike(g,b.team)||b.hp<=0||g.state.buildings.includes(b)||(mode==='fresh'&&b.plannedCost)||b.expansion||(b.renovation&&b.renovation.mode!=='new')||(b.crop?.planted||0)>0)return false;
 const survey=sitePreparationSurvey(g,b);if(survey.issue||!survey.clearable.length)return false;
 const cost=paidCost??(mode==='unpaid'?{}:buildingCost(b.type,g,b.team,{w:b.w,d:b.d,...(b.shape?{shape:b.shape}:{})}));if(mode==='fresh'&&!g.canAfford(b.team,cost))return false;
 const resources=survey.clearable.map(n=>({id:n.id,kind:n.kind as PreparationKind,x:n.x,z:n.z,maxAmt:n.maxAmt}));
 const receipt:SitePreparation={version:1,createdAt:g.state.time,resources,site:{type:b.type,x:b.x,z:b.z,w:b.w,d:b.d,...(b.towerPlatform?{towerPlatform:{...b.towerPlatform}}:{})},quote:{...cost},paid:{...cost}};if(!validSitePreparation(receipt,b))return false;
 if(mode==='fresh')g.spend(b.team,cost);b.sitePreparation=receipt;b.build=0;b.hp=Math.max(16,Math.floor(b.maxHp*.14));return true;
}
export function sitePreparationStatus(g:Game,b:PreparedSite){
 const p=b.sitePreparation;if(!p)return{phase:'none' as const,remaining:[] as ResourceNode[],issue:null as string|null};
 if(p.completedAt!==undefined)return{phase:'complete' as const,remaining:[] as ResourceNode[],issue:null};
 if(p.cancelledAt!==undefined)return{phase:'cancelled' as const,remaining:[] as ResourceNode[],issue:null};
 // PERF1: only the recorded ids are indexed (same last-wins rule), instead of a Map of every tree, stone and plant
 const wanted=new Set<number>();for(const ref of p.resources)wanted.add(ref.id);
 const nodes=new Map<number,ResourceNode>();for(const list of [g.state.trees,g.state.stones,g.state.forage])for(const n of list)if(wanted.has(n.id))nodes.set(n.id,n);let missing=false;
 const remaining=p.resources.flatMap(ref=>{const n=nodes.get(ref.id);if(!n||n.kind!==ref.kind||n.x!==ref.x||n.z!==ref.z||n.maxAmt!==ref.maxAmt){missing=true;return [];}return n.amount>0?[n]:[];});
 if(p.paused||b.planPaused)return{phase:'paused' as const,remaining,issue:'Site preparation paused'};
 if(missing)return{phase:'blocked' as const,remaining,issue:'A recorded clearing source changed or is missing'};
 if(remaining.length)return{phase:'clearing' as const,remaining,issue:null};
 // Do not raise a solid unfinished building around its last loaded cutter.
 const occupied=b.type!=='farm'&&g.state.units.some(u=>u.hp>0&&insidePreparationFootprint({x:b.x,z:b.z,w:b.w+u.r*2,d:b.d+u.r*2},u));
 return{phase:occupied?'waiting-for-exit' as const:'ready' as const,remaining,issue:occupied?'Clear people from the prepared footprint':null};
}
/** Strict saved receipt shape, usable by the canonical payload validator. */
export function validSitePreparation(value:unknown,b:Building):value is SitePreparation{
 if(!value||typeof value!=='object')return false;const p=value as SitePreparation;
 if(Object.keys(p).some(k=>!['version','createdAt','paused','completedAt','cancelledAt','resources','site','quote','paid'].includes(k))||p.version!==1||!Number.isFinite(p.createdAt)||p.createdAt<0||p.paused!==undefined&&p.paused!==true||!Array.isArray(p.resources)||!p.resources.length||p.resources.length>SITE_PREPARATION_RULES.maximumResources)return false;
 if(p.completedAt!==undefined&&(!Number.isFinite(p.completedAt)||p.completedAt<p.createdAt)||p.cancelledAt!==undefined&&(!Number.isFinite(p.cancelledAt)||p.cancelledAt<p.createdAt)||p.completedAt!==undefined&&p.cancelledAt!==undefined)return false;
 if(!p.site||typeof p.site!=='object'||Object.keys(p.site).some(k=>!['type','x','z','w','d','towerPlatform'].includes(k))||!Object.hasOwn(BUILDINGS,p.site.type)||![p.site.x,p.site.z,p.site.w,p.site.d].every(Number.isFinite)||p.site.w<=0||p.site.d<=0||p.site.w>256||p.site.d>256)return false;
 if(p.site.towerPlatform!==undefined&&(p.site.type!=='watchtower'||!validTowerPlatform(p.site.towerPlatform)))return false;
 const original={...b,...p.site};
 const ids=new Set<number>();for(const r of p.resources){if(!r||Object.keys(r).some(k=>!['id','kind','x','z','maxAmt'].includes(k))||!Number.isSafeInteger(r.id)||r.id<1||ids.has(r.id)||!['tree','stone','forage'].includes(r.kind)||![r.x,r.z,r.maxAmt].every(Number.isFinite)||r.maxAmt<=0||!insidePreparationFootprint(original,r)||r.kind==='stone'&&r.maxAmt>SITE_PREPARATION_RULES.maximumLooseStoneStock)return false;ids.add(r.id);}
 if(!p.quote||typeof p.quote!=='object'||Array.isArray(p.quote)||Object.keys(p.quote).some(k=>!['food','wood','stone','copper','iron','seeds'].includes(k))||!Object.values(p.quote).every(n=>Number.isFinite(n)&&n>=0&&n<=1e12))return false;
 if(!p.paid||typeof p.paid!=='object'||Array.isArray(p.paid)||Object.keys(p.paid).some(k=>!['food','wood','stone','copper','iron','seeds'].includes(k)))return false;
 if(!Object.values(p.paid).every(n=>Number.isFinite(n)&&n>=0&&n<=1e12))return false;
 const keys=['food','wood','stone','copper','iron','seeds'] as const;
 if(p.cancelledAt!==undefined&&keys.some(k=>(p.paid[k]||0)>0))return false;
 if(keys.some(k=>(p.quote[k]||0)>0)){
  const quote=buildingCost(original.type,undefined,b.team,{w:original.w,d:original.d,...(original.shape?{shape:original.shape}:{})});
  if(original.type==='watchtower')Object.assign(quote,towerPlatformSpec(original.towerPlatform).cost);
  // A graded-slope site adds its levelling goods to the same bill at placement.
  if(b.site){quote.wood=(quote.wood||0)+(b.site.wood||0);quote.stone=(quote.stone||0)+(b.site.stone||0);}
  if(original.type==='townhall'){
   // Only the hall itself rises in 20-log steps. Levelling wood is a separate
   // charge already included in the paid receipt, just like foundation stone.
   const wood=p.quote.wood||0,base=wood-(b.site?.wood||0);
   if(base<40||base>1120||base%20!==0)return false;
   quote.wood=wood;
  }
  if(keys.some(k=>(p.quote[k]||0)!==(quote[k]||0)))return false;
 }
 if(keys.some(k=>(p.paid[k]||0)>0)&&keys.some(k=>(p.paid[k]||0)!==(p.quote[k]||0)))return false;
 return true;
}

/** STAB3 (BT11b-9): where a person would stand to work source `n`, or null. `nearestWalk` runs `canStep`, which refuses a destination more than 2.55 m above or below the walker's CURRENT height, so from 15 m away a
 * tree on a lower ledge read as 6 m from any usable ground and every adult but the one standing at its own height was refused: four people parked "Waiting for a reachable clearing source" (filling the four
 * clearing places) and two builders waited on a farm site for 430+ s with one 35-log tree left. Shared-routes worlds ask from the source's own ground instead; the walk grid still has to connect them. */
export function clearingApproach(g:Game,u:Unit,n:ResourceNode){
 const range=n.kind==='tree'||n.kind==='stone'?3.2:1.22;
 let at=g.nearestWalk(u,n.x,n.z);
 if((!at||Math.hypot(at.x-n.x,at.z-n.z)>range)&&g.state.worldOptions?.flowFieldVersion===1)at=g.nearestWalk({...u,x:n.x,z:n.z,y:g.travelHeight(n.x,n.z)},n.x,n.z);
 if(!at||Math.hypot(at.x-n.x,at.z-n.z)>range||!g.workBoard.connected(g,u.x,u.z,at.x,at.z))return null;
 return at;
}
export type PreparationWorker=Unit&{sitePreparationId?:number};
/** START1 (BT12-1): in a real new game with 5 people, one site could take 4 of them (and a 5th waited as its builder) while the larder fell from 147 to 54 and nobody gathered food:
 * the village starved to defeat by t~900. Shared-routes worlds only: how many people one clearing may hold at once. Never more than 40% of the adults (at least one), one while the ready
 * food is under 240 s, nobody while it is under 90 s (the site waits; the board sends those hands to food). Default worlds keep the fixed maximum. */
export const PREPARATION_CREW_RULES={share:.4,thinReserveSeconds:240,emptyReserveSeconds:90} as const;
export function preparationCrewCap(g:Game,team:number,type?:BldType):number{
 if(g.state.worldOptions?.flowFieldVersion!==1)return SITE_PREPARATION_RULES.maximumWorkers;
 const reserve=reserveSeconds(g,team);let adults=0;for(const u of g.state.units)if(u.team===team&&u.hp>0&&u.type==='worker'&&!u.militia&&!u.prisoner&&!isDependent(g,u))adults++;
 // A new field is the way out of hunger, not a luxury: a fifth of the grown people of a village of five or more keep clearing it, whatever is in store.
 const field=type==='farm'&&adults>=5?Math.min(3,Math.max(1,Math.floor(adults*.2))):0;
 if(reserve<PREPARATION_CREW_RULES.thinReserveSeconds&&sharedAuto(g,team)&&spares(g,team,2,40))return Math.max(Math.min(2,Math.max(1,Math.floor(adults*.2))),field);
 if(reserve<PREPARATION_CREW_RULES.emptyReserveSeconds)return field;if(reserve<PREPARATION_CREW_RULES.thinReserveSeconds)return Math.max(1,field);
 return Math.min(SITE_PREPARATION_RULES.maximumWorkers,Math.max(1,Math.floor(adults*PREPARATION_CREW_RULES.share)));
}
// Only valid while assigning one site's candidates synchronously. A later
// site (or a forced review at the same time) must see every changed order.
type ClearingPass={
 remaining:ResourceNode[];
 slots:number;
 gatherers:Map<Unit['node'],number>;
};
/** Temporary saved actor intent uses the ordinary finite resource executor. */
export function assignSitePreparation(g:Game,u:PreparationWorker,b:PreparedSite){
 return assignClearer(g,u,b);
}
function assignClearer(g:Game,u:PreparationWorker,b:PreparedSite,pass?:ClearingPass){
 if(!b.sitePreparation||b.sitePreparation.paused||b.hp<=0||u.team!==b.team||u.hp<=0||u.type!=='worker'||isDependent(g,u)||u.militia||u.prisoner||u.emergency||u.recalled||u.resting||u.shelterId||u.scout||u.expedition||u.envoy||u.visit||u.foundingJourney||u.tributeJourney||u.trade||u.drill!=null||u.stationOnArrival||u.sitePreparationId!==undefined&&u.sitePreparationId!==b.id||u.buildOrder!==undefined&&u.buildOrder!==b.id||hasTaskCommitment(u,'sitePreparationId'))return false;
 const loaded=u.carry>0||Object.values(u.itemCargo||{}).some(n=>(n||0)>0);
 if(loaded){if(u.sitePreparationId!==b.id)return false;u.order='return';u.node=null;u.workReason='Delivering materials from the prepared site';return true;}
 let remaining=pass?.remaining;
 if(!remaining){
  const status=sitePreparationStatus(g,b);if(status.phase!=='clearing')return false;
  remaining=status.remaining;
 }
 if(u.sitePreparationId===b.id&&u.order==='gather'&&u.node&&remaining.some(n=>n===u.node))return true;
 if(pass){
  if(pass.slots<=0&&u.sitePreparationId!==b.id)return false;
 }else{
  const owners=g.state.units.filter(other=>other.hp>0&&other.sitePreparationId===b.id);
  if(!owners.includes(u)&&owners.length>=preparationCrewCap(g,b.team,b.type))return false;
 }
 const prior=u.order==='gather'?u.node:null;
 for(const n of [...remaining].sort((a,c)=>Math.hypot(a.x-u.x,a.z-u.z)-Math.hypot(c.x-u.x,c.z-u.z))){
  const peers=pass?(pass.gatherers.get(n)??0)-Number(prior===n):
   g.state.units.filter(other=>other!==u&&other.hp>0&&other.order==='gather'&&other.node===n).length;
  if(peers>=2||leftAlone(g,u,n.id))continue;
  const at=clearingApproach(g,u,n);if(!at)continue;
  releaseConstructionWorker(g,u);if(n.kind==='tree'&&!reserveTreeWorker(g,n,u))continue;
  // Only a successful reservation changes who occupies a slot.
  if(pass){
   if(u.sitePreparationId!==b.id)pass.slots--;
   if(prior)pass.gatherers.set(prior,(pass.gatherers.get(prior)??0)-1);
   pass.gatherers.set(n,peers+1);
  }
  u.sitePreparationId=b.id;u.buildOrder=undefined;u.order='gather';u.node=n;u.target=null;u.job=n.kind==='tree'?'wood':n.kind==='stone'?'stone':'food';u.jobLock=false;u.huntOnly=false;u.tx=at.x;u.tz=at.z;u.workReason='Clearing the reserved site before construction or planting';return true;
 }
 return false;
}
export function releaseSitePreparationWorker(g:Game,u:PreparationWorker){releaseTreeWorker(g,u);u.sitePreparationId=undefined;u.node=null;if(u.carry>0||Object.values(u.itemCargo||{}).some(n=>(n||0)>0)){u.order='return';u.node=null;}else if(['gather','build','hold'].includes(u.order)){
 // AUTO6: a hand armed while it held a clearing post (type no longer worker) is never picked up by the work board; 'idle' left it standing for thousands of seconds with 'Leaving the cleared footprint' on its card
 if(u.militia&&g.state.autoWorkEnabled===true&&g.state.worldOptions?.flowFieldVersion===1){u.order='hold';u.workReason='Armed civilian — ready to defend or raid';}else u.order=g.state.autoWorkEnabled===false?'hold':'idle';}}

export function pendingSitePreparation(b:Building){return !!b.sitePreparation&&b.sitePreparation.completedAt===undefined&&b.sitePreparation.cancelledAt===undefined;}
/** A site whose ground has waited this long to be cleared, or an outpost far off, is no reason to lay out nothing else; past a handful they count again. */
export const HELD_UP={seconds:240,most:5} as const;
export function sitesInHand(g:Game,open:readonly Building[]):number{
 let held=0;for(const b of open)if(b.type==='cornerstone'||pendingSitePreparation(b)&&g.state.time-b.sitePreparation!.createdAt>HELD_UP.seconds)held++;
 return open.length-Math.min(held,HELD_UP.most);
}
function canPrepare(g:Game,u:Unit,b:Building){
 if(b.settlerOrigin!==undefined&&u.homeHall!==b.id&&!u.constructionQueue?.sites.includes(b.id))return false;
 return u.team===b.team&&u.hp>0&&u.type==='worker'&&!isDependent(g,u)&&!u.prisoner&&!u.militia&&!u.emergency&&!u.recalled&&!u.resting&&!u.shelterId&&!u.jobLock&&!u.buildOrder&&(!u.constructionQueue||!u.constructionQueue.paused&&u.constructionQueue.sites.includes(b.id))&&!u.stationOnArrival&&!u.scout&&!u.expedition&&!u.envoy&&!u.visit&&!u.trade&&!u.foundingJourney&&!u.tributeJourney&&u.drill==null&&u.escortId===undefined&&!hasTaskCommitment(u)&&u.carry===0&&!Object.values(u.itemCargo||{}).some(n=>n>0)&&['idle','hold','gather'].includes(u.order);}
function leaveFootprint(g:Game,u:Unit,b:Building,dt:number){if(!insidePreparationFootprint({x:b.x,z:b.z,w:b.w+u.r*2,d:b.d+u.r*2},u))return false;const exits=Array.from({length:32},(_,i)=>{const a=i*Math.PI/16,sx=Math.sin(a),sz=Math.cos(a),r=Math.min((b.w/2+u.r+1.5)/(Math.abs(sx)||1e-6),(b.d/2+u.r+1.5)/(Math.abs(sz)||1e-6));return{x:b.x+sx*r,z:b.z+sz*r};}).filter(p=>g.walkable(p.x,p.z)&&g.workBoard.connected(g,u.x,u.z,p.x,p.z)).sort((a,c)=>Math.hypot(a.x-u.x,a.z-u.z)-Math.hypot(c.x-u.x,c.z-u.z));const exit=exits[0];if(exit){u.tx=exit.x;u.tz=exit.z;g.steer(u,dt);}u.workReason=exit?'Leaving the cleared footprint before construction':'No clear exit from the prepared site';return true;}
/** On ground far from any store the logs and stones cleared for a building are stacked beside it, not carried all the way home. The stack belongs to the village like any other. */
const STACK_FROM=60;
function stackBesideSite(g:Game,u:Unit,b:Building){
 const k=u.carryType;if(!(u.carry>0)||k!=='wood'&&k!=='stone'||Object.values(u.itemCargo||{}).some(n=>(n||0)>0)||Math.hypot(u.x-b.x,u.z-b.z)>STACK_FROM/2)return false;
 if(g.state.buildings.some(s=>s.team===u.team&&s.hp>0&&g.finished(s)&&['townhall','warehouse','lumber'].includes(s.type)&&Math.hypot(s.x-b.x,s.z-b.z)<STACK_FROM))return false;
 const t=g.tribe(u.team);t[k]=(t[k]||0)+u.carry;u.carry=0;u.carryType=null;return true;
}
/** Explicit preparation owns no second resource executor or cargo inventory. */
export function sitePreparationAI(g:Game,u:Unit,dt:number){if(u.sitePreparationId===undefined)return false;const b=g.state.buildings.find(b=>b.id===u.sitePreparationId&&b.team===u.team&&b.hp>0);if(b&&stackBesideSite(g,u,b))u.order='idle';if(!b||!pendingSitePreparation(b)){releaseSitePreparationWorker(g,u);return false;}const status=sitePreparationStatus(g,b);if(u.carry>0||Object.values(u.itemCargo||{}).some(n=>n>0)){u.order='return';u.node=null;g.workerAI(u,dt);return true;}if(status.phase==='paused'||status.phase==='blocked'){u.order='hold';u.node=null;u.workReason=status.issue||'Site clearing blocked';return true;}if(status.phase==='waiting-for-exit'||status.phase==='ready'){if(leaveFootprint(g,u,b,dt))return true;u.order='hold';u.node=null;return true;}if(assignSitePreparation(g,u,b)){g.workerAI(u,dt);return true;}
 // STAB3: a person with nothing to clear gives up the clearing place (four such people filled the four places and nobody who could reach the last tree was let in); shared-routes worlds only
 if(g.state.worldOptions?.flowFieldVersion===1&&u.sitePreparationId===b.id&&!u.buildOrder){releaseSitePreparationWorker(g,u);u.workReason='No clearing source to work just now';return false;}
 u.order='hold';u.node=null;u.workReason='Waiting for a reachable clearing source';return true;}
/** START1: when the food reserve falls or the crew cap shrinks, clearers beyond the cap (those furthest from the site first, loaded ones never) go back to the work board. */
function trimPreparationCrews(g:Game){
 const by=new Map<number,PreparationWorker[]>();
 for(const u of g.state.units){const id=(u as PreparationWorker).sitePreparationId;if(id===undefined||u.hp<=0)continue;const l=by.get(id)||[];l.push(u);by.set(id,l);}
 for(const [id,list] of by){const b=g.state.buildings.find(x=>x.id===id);if(!b||b.hp<=0)continue;const cap=preparationCrewCap(g,b.team,b.type);if(list.length<=cap)continue;
  const movable=list.filter(u=>u.carry===0&&!Object.values(u.itemCargo||{}).some(n=>(n||0)>0)).sort((a,c)=>Math.hypot(c.x-b.x,c.z-b.z)-Math.hypot(a.x-b.x,a.z-b.z));
  for(const u of movable.slice(0,list.length-cap)){releaseSitePreparationWorker(g,u);g.workBoard.reset();}}
}
const preparationClocks=new WeakMap<Game,{state:Game['state'];next:number}>();
// Auto can recruit a returning defender between the food review and the
// first bite gathered. Check the current job, since the cached crew may
// still exclude that person. Preserve a deliberate queue for this site.
function gatheringNeededFood(g:Game,u:Unit){
 if(u.order!=='gather'||u.job!=='food'||u.constructionQueue||g.state.worldOptions?.flowFieldVersion!==1)return false;
 if(u.team===0){
  if(!workerAuto(g,u.homeHall))return false;
  return localTownFoodEmergency(g,u.homeHall)??foodGuardActive(g);
 }
 return sharedAuto(g,u.team)&&foodGuardActive(g,u.team);
}
function recruitClearers(g:Game,b:Building,remaining:ResourceNode[]){
 // Stall recovery may have exhausted some sources since the status check.
 const live=remaining.filter(n=>n.amount>0);
 if(!live.length)return;
 const pass:ClearingPass={remaining:live,slots:preparationCrewCap(g,b.team,b.type),gatherers:new Map()};
 for(const u of g.state.units){
  if(u.hp<=0)continue;
  if(u.sitePreparationId===b.id)pass.slots--;
  if(u.order==='gather'&&u.node)pass.gatherers.set(u.node,(pass.gatherers.get(u.node)??0)+1);
 }
 // Existing clearers already have a task commitment. They keep working
 // through sitePreparationAI even when no new workers may join.
 if(pass.slots<=0)return;
 const candidates=g.state.units.filter(u=>canPrepare(g,u,b))
  .sort((a,c)=>Math.hypot(a.x-b.x,a.z-b.z)-Math.hypot(c.x-b.x,c.z-b.z));
 for(const u of candidates){
  if(gatheringNeededFood(g,u)||!assignClearer(g,u,b,pass))continue;
  queueConstruction(g,b,[u]);
  if(pass.slots<=0)break;
 }
}
/** With tractors in the shed nobody grubs out a field by hand for a year: while somebody works on the ground, one of them pulls trees and stones and hauls them to the stores. */
export const GROUND_MACHINES={/** measures of timber or stone a second */pull:1.1,/** motor fuel for each */fuel:.008} as const;
function pullWithTractor(g:Game,b:Building,remaining:ResourceNode[],free:Map<number,number>,dt:number){
 const t=g.tribe(b.team),it=t?.items as Record<string,number|undefined>|undefined;if(!it||dt<=0)return;const left=free.get(b.team)??Math.floor(it.tractor??0);if(left<1||(it.motorFuel??0)<.2){free.set(b.team,left);return;}
 if(!g.state.units.some(u=>u.sitePreparationId===b.id&&u.hp>0&&Math.hypot(u.x-b.x,u.z-b.z)<Math.max(b.w,b.d)/2+14))return;free.set(b.team,left-1);
 let can=GROUND_MACHINES.pull*dt;for(const n of [...remaining].sort((x,y)=>x.amount-y.amount||x.id-y.id)){if(can<=0)break;if(!(n.amount>0))continue;if(n.kind==='forage'){can-=1.5;clearWildPlantStanding(g,n);g.state.walkDirty=true;continue;}const got=Math.min(n.amount,can);can-=got;n.amount=n.amount-got<.05?0:n.amount-got;it.motorFuel=Math.max(0,(it.motorFuel??0)-got*GROUND_MACHINES.fuel);
  if(n.kind==='tree')t.wood+=got;else if(n.kind==='stone')t.stone+=got;if(n.amount===0)g.state.walkDirty=true;}
}
export function reviewSitePreparations(g:Game,force=false){
 const clock=preparationClocks.get(g);
 if(!force&&clock?.state===g.state&&clock.next>g.state.time)return;
 preparationClocks.set(g,{state:g.state,next:g.state.time+1});
 giveUpStalledFoundings(g);reviewStuckSites(g);
 if(g.state.worldOptions?.flowFieldVersion===1)trimPreparationCrews(g);
 for(const u of g.state.units)if(u.sitePreparationId!==undefined&&(u.hp<=0||!g.state.buildings.some(b=>b.id===u.sitePreparationId&&b.team===u.team&&b.hp>0&&pendingSitePreparation(b))))releaseSitePreparationWorker(g,u);
 // a kitchen first, then ground with a tree or two left on it, then the wide fields: one tree must not hold up an oven for a season
 const free=new Map<number,number>(),dt=clock&&clock.state===g.state?Math.max(0,Math.min(3,g.state.time-clock.next+1)):0;
 const waiting=g.state.buildings.filter(b=>b.hp>0&&pendingSitePreparation(b)).map((b,i)=>{const status=sitePreparationStatus(g,b);return{b,status,i,turn:b.type==='hearth'||b.type==='oven'?0:status.remaining.length<=2?1:2};}).sort((a,c)=>a.turn-c.turn||a.i-c.i);
 for(const {b,status} of waiting){
  if(!pendingSitePreparation(b)||b.hp<=0)continue;
  if(status.phase==='clearing'){
   if(g.state.worldOptions?.flowFieldVersion===1&&(reviewClearingStall(g,b,status.remaining)||reviewFieldSite(g,b)))continue;
   recruitClearers(g,b,status.remaining);pullWithTractor(g,b,status.remaining,free,dt);
  }else if(status.phase==='ready'){
   b.sitePreparation!.completedAt=g.state.time;
   if(b.type==='farm'){b.build=1;b.hp=b.maxHp;}
   for(const u of g.state.units)if(u.sitePreparationId===b.id)releaseSitePreparationWorker(g,u);
   g.state.walkDirty=true;g.workBoard.reset();
  }else if(status.phase==='waiting-for-exit'){
   for(const u of g.state.units)if(insidePreparationFootprint(b,u)&&canPrepare(g,u,b))u.sitePreparationId=b.id;
  }
 }
}
/** STAB2 / BT8-1: a site whose remaining clearing sources nobody can reach (a berry bush on an unwalkable tile, a tree walled in by water) kept its hut
 * "Waiting for a reachable clearing source" for 1150 s. Reads only the world: after UNREACHABLE_SECONDS with no progress, a remaining source that none of the
 * society's people near the site can walk to is treated as cleared (its stock set to nothing); a site that still makes no progress after STALL_CANCEL_SECONDS is
 * cancelled and refunded so Auto work can place it elsewhere. A source that is merely busy (a peer is on it, a cutter holds the tree) is never judged. */
export const CLEARING_STALL_RULES={unreachableSeconds:90,cancelSeconds:600} as const;
const clearingStalls=new WeakMap<Game['state'],Map<number,{sig:string;since:number}>>();
function reviewClearingStall(g:Game,b:Building,remaining:ResourceNode[]):boolean{
 let m=clearingStalls.get(g.state);if(!m){m=new Map();clearingStalls.set(g.state,m);}
 const now=g.state.time,sig=remaining.map(n=>`${n.id}:${Math.round(n.amount*4)}`).join(',');
 const e=m.get(b.id);if(!e||e.sig!==sig){m.set(b.id,{sig,since:now});return false;}
 const idle=now-e.since;if(idle<CLEARING_STALL_RULES.unreachableSeconds)return false;
 const probes=g.state.units.filter(u=>u.team===b.team&&u.hp>0&&u.type==='worker'&&!isDependent(g,u)&&!u.prisoner&&!u.boat).sort((a,c)=>Math.hypot(a.x-b.x,a.z-b.z)-Math.hypot(c.x-b.x,c.z-b.z)).slice(0,6);
 if(!probes.length)return false;
 let cleared=0;
 for(const n of remaining){
  const reachable=probes.some(u=>!!clearingApproach(g,u,n));
  if(!reachable){clearWildPlantStanding(g,n);cleared++;}
 }
 if(cleared){m.delete(b.id);for(const u of g.state.units)if(u.sitePreparationId===b.id&&u.node&&'amount' in u.node&&u.node.amount<=0)u.node=null;g.workBoard.reset();return false;}
 if(idle>=CLEARING_STALL_RULES.cancelSeconds&&(b.team!==0||b.type!=='townhall'&&b.type!=='farm')&&cancelSitePreparation(g,b)){m.delete(b.id);if(b.team===0)g.banner('A building site could not be cleared and its cost was returned',6);return true;}
 return false;
}
/** BT13-1: in a real new game (seed 178642132, Auto on) three Auto-laid fields stood at build 0 for 2000+ s, 35-38 m from the hearth as the crow flies but behind water or a ridge: the clearing crews
 * walked 150 m round and never got through (night camp, rest and shelter pulled them off), the planner still counted the unbuilt fields as yield and laid no others, and the village starved at 37 people.
 * Shared-routes Auto worlds only. A pending Auto field whose walking route from the nearest hearth is far longer than the straight line (the siteReach rule) is given up. A walkable field
 * can wait for next season. Only abandoned sites return seed and mark their spot for the planner to avoid. Reads state + a runtime-only note: nothing saved. */
export const FIELD_SITE_RULES={checkSeconds:30,minAgeSeconds:150,maxAgeSeconds:1200,liveSeconds:600,avoidMetres:14} as const;
const fieldChecks=new WeakMap<Game['state'],Map<number,number>>();
const abandonedFields=new WeakMap<Game['state'],{x:number;z:number}[]>();
export const abandonedFieldSpots=(g:Game)=>abandonedFields.get(g.state)??[];
export const autoFieldRules=(g:Game)=>g.state.worldOptions?.flowFieldVersion===1&&g.state.autoWorkEnabled===true;
function reviewFieldSite(g:Game,b:Building):boolean{
 if(b.type!=='farm'||!sharedAuto(g,b.team)||!b.sitePreparation)return false;
 const now=g.state.time,age=now-b.sitePreparation.createdAt;if(age<FIELD_SITE_RULES.minAgeSeconds)return false;
 let m=fieldChecks.get(g.state);if(!m){m=new Map();fieldChecks.set(g.state,m);}
 const due=m.get(b.id);if(due!==undefined&&due>now&&due<=now+FIELD_SITE_RULES.checkSeconds)return false;m.set(b.id,now+FIELD_SITE_RULES.checkSeconds);
 let home:Building|null=null,hd=Infinity;for(const o of g.state.buildings){if(o.team!==b.team||o.hp<=0||o.type!=='townhall'&&o.type!=='hearth'||!g.finished(o))continue;const d=Math.hypot(o.x-b.x,o.z-b.z);if(d<hd){hd=d;home=o;}}
 const from:{x:number;z:number}=home??g.campOf(b.team);if(!from)return false;
 // Boris 12-23: a field nobody had time for waits for next year; only one that cannot be walked to is given back.
 if(siteReachable(g,from,b))return false;
 if(!cancelSitePreparation(g,b))return false;
 let list=abandonedFields.get(g.state);if(!list){list=[];abandonedFields.set(g.state,list);}list.push({x:b.x,z:b.z});if(list.length>24)list.shift();
 m.delete(b.id);if(b.team===0)g.banner('Nobody can walk to one of the new fields, so its seed was returned',6);return true;
}
/** Stall rescue (AUTO2): a founding hall (one with a settlements record) still clearing its site this long after it was paid is given up:
 * cancelSitePreparation refunds the bill, its people go home to the capital, the hall record falls away at the next settlements review.
 * Reads state only (createdAt), so a loaded save behaves like a continuous run. Same value as settlements/siteReach SITE_REACH_RULES.stallSeconds. */
export const FOUNDING_STALL_SECONDS=1500;
function giveUpStalledFoundings(g:Game){
 const st=g.state.settlements;if(!st)return;
 for(const b of g.state.buildings){
  // Manual Build sites keep their chosen position until the player cancels.
  if(b.settlerOrigin!==undefined)continue;
  if(b.type!=='townhall'||b.team!==0||b.hp<=0||!pendingSitePreparation(b)||g.state.time-b.sitePreparation!.createdAt<FOUNDING_STALL_SECONDS)continue;
  const rec=st.halls.find(h=>h.hall===b.id);if(!rec||rec.foundedAt===undefined)continue;
  if(!cancelSitePreparation(g,b))continue;
  const home=st.capital>=0?st.capital:undefined;for(const u of g.state.units)if(u.team===0&&u.homeHall===b.id)u.homeHall=home;
  lifeEvent(g,0,'New hall cancelled · The clearing stalled. The families returned home and the building cost was refunded.',b.x,b.z);
 }
}
export function cancelSitePreparation(g:Game,b:Building){if(!pendingSitePreparation(b))return false;const p=b.sitePreparation!;for(const k of ['food','wood','stone','copper','iron','seeds'] as const)g.tribe(b.team)[k]=(g.tribe(b.team)[k]||0)+(p.paid[k]||0);p.paid={};p.cancelledAt=g.state.time;for(const u of g.state.units)if(u.sitePreparationId===b.id)releaseSitePreparationWorker(g,u);cancelManualHall(g,b);b.hp=0;g.state.walkDirty=true;g.workBoard.reset();return true;}
export function validSitePreparationState(s:import('./types').GameState){const nodes=new Map([...s.trees,...s.stones,...s.forage].map(n=>[n.id,n])),reserved=new Set<number>();for(const b of s.buildings){const p=b.sitePreparation;if(!p)continue;if(!validSitePreparation(p,b)||p.createdAt>s.time||p.completedAt!==undefined&&p.completedAt>s.time||p.cancelledAt!==undefined&&p.cancelledAt>s.time||p.cancelledAt!==undefined&&b.hp>0||p.completedAt===undefined&&b.build>0||p.completedAt===undefined&&((b.crop?.planted||0)>0||b.renovation?.paid))return false;for(const ref of p.resources){const n=nodes.get(ref.id);if(!n||n.kind!==ref.kind||n.x!==ref.x||n.z!==ref.z||n.maxAmt!==ref.maxAmt||ref.id>=s.nextId)return false;if(b.hp>0){if(reserved.has(ref.id)||p.completedAt!==undefined&&n.amount>0)return false;reserved.add(ref.id);}}}for(const u of s.units){if(u.sitePreparationId===undefined)continue;if(!Number.isSafeInteger(u.sitePreparationId)||!s.buildings.some(b=>b.id===u.sitePreparationId&&b.team===u.team&&b.hp>0&&pendingSitePreparation(b))||hasTaskCommitment(u,'sitePreparationId'))return false;}return true;}

export function setSitePreparationPaused(g:Game,b:Building,paused:boolean){if(!pendingSitePreparation(b))return false;if(paused){b.sitePreparation!.paused=true;for(const u of g.state.units)if(u.sitePreparationId===b.id)releaseSitePreparationWorker(g,u);}else delete b.sitePreparation!.paused;preparationClocks.delete(g);return true;}
export function reconcileSitePreparationWorkers(g:Game){for(const u of g.state.units){if(u.sitePreparationId!==undefined&&u.team!==0)u.constructionQueue=undefined;if(u.sitePreparationId!==undefined&&(u.hp<=0||!g.state.buildings.some(b=>b.id===u.sitePreparationId&&b.team===u.team&&b.hp>0&&pendingSitePreparation(b))))releaseSitePreparationWorker(g,u);}}
const regrowthIndexes=new WeakMap<Game,{state:Game['state'];time:number;buildings:Building[];count:number;cells:Map<string,Building[]>}>();
/** Plain rectangle test for an animal pen's fenced ground (a metre of margin for trunks and bushes). */
export const insidePenGround=(b:Pick<Building,'x'|'z'|'w'|'d'>,n:{x:number;z:number},margin=1)=>Math.abs(n.x-b.x)<=b.w/2+margin&&Math.abs(n.z-b.z)<=b.d/2+margin;
export function siteBlocksRegrowth(g:Game,n:ResourceNode){if(n.kind!=='tree'&&n.kind!=='forage')return false;let index=regrowthIndexes.get(g);if(!index||index.state!==g.state||index.time!==g.state.time||index.buildings!==g.state.buildings||index.count!==g.state.buildings.length){const cells=new Map<string,Building[]>();for(const b of g.state.buildings){if(b.hp<=0||b.type!=='pen'&&(!b.sitePreparation||b.sitePreparation.cancelledAt!==undefined))continue;for(let z=Math.floor((b.z-b.d/2-1.25)/32);z<=Math.floor((b.z+b.d/2+1.25)/32);z++)for(let x=Math.floor((b.x-b.w/2-1.25)/32);x<=Math.floor((b.x+b.w/2+1.25)/32);x++){const key=`${x}:${z}`,list=cells.get(key)||[];list.push(b);cells.set(key,list);}}index={state:g.state,time:g.state.time,buildings:g.state.buildings,count:g.state.buildings.length,cells};regrowthIndexes.set(g,index);}return index.cells.get(`${Math.floor(n.x/32)}:${Math.floor(n.z/32)}`)?.some(b=>b.hp>0&&(b.type==='pen'?insidePenGround(b,n):insidePreparationFootprint(b,n)))??false;}
