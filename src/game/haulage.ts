import {settleAtWorkface} from './workFace';
import {advanceEquipmentCraftProof,qualityForEquipment,recordEquipmentCompletion,equipmentQualityMultiplier,EQUIPMENT_CRAFT_RULES,validEquipmentCraftProof,type EquipmentCraftProof} from './equipmentCraft';
import {draftCartCapacity,recordDraftCartDelivery,DRAFT_CART_RULES,identifyHandcart} from './draftCart';
import {herdRules,isBovine} from './animalSpecies';
import {packCapacityMultiplier} from './packAnimalState';
import {SAILING_RULES,type SailRigOrder} from './sailingRules';
import {validSailRigOrder,sailRigPhysicalIssue,finishSailRig} from './boatSailing';
import{inheritedHaulageEvidence}from'./inheritedKnowledge';
import{recordWaterCargoDelivery}from'./boatPractice';
import{BOAT_CLASSES,BOAT_PRACTICE_RULES,validHullOrder,type HullOrder}from'./boatClasses';
import{carriedLoadFraction,burdenPace,equipmentLoadUnits,CARRIED_LOAD_RULES}from'./carriedLoad';
import{basketCapacityMultiplier,recordBasketDelivery}from'./fibre';
import{frameMultiplier,noteFootLoad}from'./carryGear';
import {workRuntime} from './workRuntime';
import {releaseTreeWorker} from './workAllocation';
import {availableToPlanner,hasTaskCommitment} from './workCommitments';
import {clearRouteProgress} from './routeProgress';
import {launchRiverboat,hullServicePhysicalIssue,completeHullService} from './boats';
import {craftBenchReady,craftingEffort,bestBench,craftingQueue,craftingBenches} from './crafting';
import type { Game } from './sim';
import type { Building, ResKind, Tribe, Unit } from './types';
import { GATHER } from './constants';
import { isDependent } from './settlement';
import { predisposition } from './people';
import {directedBlocker,freeForDirectedWork,directedRank} from './directedWork';
import {LORRIES,motorOf,motorRuns,roomAhead} from './lorryRules';
import {atThePump} from './lorries';
import {usesTransport,carrierOf,unitCarryPace,tripSeconds} from './forces/pace';

export const HAULAGE = {
  sled: { name: 'Carrying sled', wood: 8, stone: 1, seconds: 45, capacity: 2, loadedSpeed: .88 },
  canoe: { name: 'Dugout canoe', wood: 20, stone: 2, seconds: 75, capacity: 2, loadedSpeed: 1 },
  pack: { name: 'Pack goat', wood: 0, stone: 0, seconds: 60, capacity: 2, loadedSpeed: 1 },
  cart: { name: 'Wheeled handcart', wood: 24, stone: 4, seconds: 90, capacity: 4, loadedSpeed: .94 },
} as const;
export const WHEEL_PRACTICE = 5;
export type HaulageKind = keyof typeof HAULAGE;
export type HaulageWork = {
  kind: HaulageKind; progress: number; duration: number; workplace: number; paused?: boolean; vessel?:boolean; hullOrder?:HullOrder; sailRigOrder?:SailRigOrder; projectId?:number;craftProof?:EquipmentCraftProof;
};
/** Paid materials and progress belong to the settlement project, independently
 * of a living assignee. Unit.haulageWork remains an executor compatibility view. */
export type HaulageProject=import("./communityHandoverTypes").HandoverProvenance&{id:number;team:number;actorId:number|null;lastActorId?:number;work:HaulageWork;createdAt:number;inputHaulage?:'sled';blockedReason?:string};
export type CartUpgradeRequest={id:number;team:number;ownerId:number;workplace:number;createdAt:number;blockedReason?:string};
type ProjectState=Game['state']&{haulageProjects?:HaulageProject[];cartUpgradeRequests?:CartUpgradeRequest[]};
const maximumCartRequests=200;
type ResumeSource='automatic'|'direct';
const BLOCKED_ROUTE='Route blocked. Clear the path or choose another maker to resume.';
export const haulageRouteBlocked=(u:Unit)=>u.stuckT>8;
const reviewingCartRequests=new WeakSet<Game>();
const cartReviews=new WeakMap<Game,{state:Game['state'];next:number}>();
export const queuedCartUpgrades=(g:Game)=>(g.state as ProjectState).cartUpgradeRequests||[];
/** A request is unpaid intent. The sled stays with its real owner until work starts. */
export function cartUpgradeCandidate(g:Game,team=0,unitId?:number){
 return g.state.units.filter(u=>u.team===team&&civilian(g,u)&&u.haulage==='sled'&&!u.haulageWork&&(unitId===undefined||u.id===unitId)).sort((a,b)=>Number(b.selected)-Number(a.selected)||a.id-b.id)[0];
}
function pruneCartRequests(g:Game){const s=g.state as ProjectState;if(s.cartUpgradeRequests)s.cartUpgradeRequests=s.cartUpgradeRequests.filter(r=>g.state.units.some(u=>u.id===r.ownerId&&u.team===r.team&&u.hp>0&&u.haulage==='sled'&&!u.haulageWork));}
function queueCartUpgrade(g:Game,team:number,workplaceId?:number,unitId?:number){
 if(reviewingCartRequests.has(g))return false;
 const owner=cartUpgradeCandidate(g,team,unitId),site=workplaces(g,team,'cart',workplaceId)[0];if(!owner||!site)return false;
 const s=g.state as ProjectState,list=s.cartUpgradeRequests??=[];
 let request=list.find(r=>r.ownerId===owner.id);
 if(!request){if(list.length>=maximumCartRequests)return false;request={id:g.id(),team,ownerId:owner.id,workplace:site.id,createdAt:g.state.time};list.push(request);}else request.workplace=site.id;
 request.blockedReason='Queued upgrade — waiting for this sled owner to finish their order and unload; no materials paid';
 if(team===0)g.banner(request.blockedReason,4);return true;
}
function reviewCartUpgradeRequests(g:Game){
 pruneCartRequests(g);const list=queuedCartUpgrades(g);if(!list.length)return;
 const review=cartReviews.get(g);if(review?.state===g.state&&review.next>g.state.time)return;cartReviews.set(g,{state:g.state,next:g.state.time+1});
 for(const r of [...list]){
  const u=g.state.units.find(u=>u.id===r.ownerId)!;
  if(haulageRouteBlocked(u)){r.blockedReason='Clear the route to the crafting shelter. No materials paid.';continue;}
  if(!available(g,u)||u.jobLock){r.blockedReason='Waiting for this sled owner to finish their order and unload; no materials paid';continue;}
  const sites=workplaces(g,r.team,'cart',r.workplace),site=nearestWorkplace(g,u,sites);
  if(!site){r.blockedReason='Waiting for a reachable completed crafting shelter; no materials paid';continue;}
  if(g.tribe(r.team).wood<HAULAGE.cart.wood||g.tribe(r.team).stone<HAULAGE.cart.stone){r.blockedReason='Waiting for 24 logs and 4 stone; no materials paid';continue;}
  if(craftingQueue(g,site).length>=craftingBenches(site)){r.blockedReason='Waiting for a free crafting bench; no materials paid';continue;}
  reviewingCartRequests.add(g);
  try{if(beginHaulageWork(g,'cart',r.team,site.id,u.id)){const current=(g.state as ProjectState).cartUpgradeRequests!;current.splice(current.indexOf(r),1);}else r.blockedReason='Waiting for compatible paid work or a free bench; no materials paid';}finally{reviewingCartRequests.delete(g);}
 }
}
const projectKey=(id:number)=>`haulage:${id}`;
const projects=(g:Game)=>(g.state as ProjectState).haulageProjects??((g.state as ProjectState).haulageProjects=[]);
function registerProject(g:Game,u:HaulageUnit){
 const work=u.haulageWork;if(!work)return undefined;
 let project=projects(g).find(p=>p.id===work.projectId);
 if(!project){const id=g.id();work.projectId=id;project={id,team:u.team,actorId:u.id,lastActorId:u.id,work,createdAt:g.state.time,...(work.kind==='cart'?{inputHaulage:'sled' as const}:{})};projects(g).push(project);}
 else if(project.actorId===u.id)u.haulageWork=project.work;
 return project;
}
/** Adopt legacy jobs and relink the compatibility view after JSON save/load.
 * This does not reassign workers or discard paused compatibility views. */
export function syncHaulageProjects(g:Game){
 pruneCartRequests(g);
 for(const u of g.state.units)if(u.haulageWork)registerProject(g,u);
 for(const p of projects(g)){
  const u=p.actorId===null?undefined:g.state.units.find(u=>u.id===p.actorId);
  if(u&&u.hp>0){u.haulageWork=p.work;}else if(p.actorId!==null)detachHaulageProject(g,u,p,'Assigned resident lost');
 }
}
function reserveProject(g:Game,p:HaulageProject,u:HaulageUnit,b:Building){
 const coordinator=workRuntime(g),id=projectKey(p.id);
 const legacyBenchUsers=craftingQueue(g,b).filter(person=>!person.haulageWork).length;
 const claims=[{key:`craft:${b.id}:bench`,amount:1,capacity:Math.max(0,craftingBenches(b)-legacyBenchUsers)}];
 if(!coordinator.job(id))coordinator.propose({id,kind:'craft:haulage',owner:p.team,actors:[u.id],target:b.id});
 const current=coordinator.job(id);
 const accepted=current?.phase==='suspended'?coordinator.resume(id,[u.id],claims):coordinator.reserve(id,claims);
 if(!accepted){p.blockedReason=coordinator.job(id)?.blockedReason?.startsWith('Insufficient capacity')?'All crafting benches at this workplace are occupied':'This resident already owns another active project';coordinator.suspend(id,p.blockedReason);return false;}
 coordinator.retarget(id,b.id);coordinator.transition(id,'traveling',p.work.progress/p.work.duration);p.blockedReason=undefined;return true;
}
function detachHaulageProject(g:Game,u:HaulageUnit|undefined,p:HaulageProject,reason:string){
 p.lastActorId=p.actorId??u?.id??p.lastActorId;p.work.paused=true;p.actorId=null;p.blockedReason=reason;
 if(u){if(p.work.kind==='cart'&&u.haulage==='sled'){p.inputHaulage='sled';u.haulage=undefined;}if(u.haulageWork?.projectId===p.id)u.haulageWork=undefined;if(u.order==='hold'){u.order='idle';u.node=null;u.workReason=reason;g.workBoard.reset();}}
 workRuntime(g).suspend(projectKey(p.id),reason);
}
/** Called before dead residents are removed; detached projects remain saveable. */
export function reconcileHaulageProjects(g:Game){
 syncHaulageProjects(g);
 for(const p of projects(g)){
  const u=p.actorId===null?undefined:g.state.units.find(u=>u.id===p.actorId);
  if(!u)continue;
  if(u.hp<=0||p.work.paused||u.order!=='hold'||!civilian(g,u)){
   const reason=p.work.paused&&haulageRouteBlocked(u)?BLOCKED_ROUTE:'Work suspended by another order';
   detachHaulageProject(g,u,p,u.hp<=0?'Assigned resident died':reason);continue;
  }
  const b=workplaces(g,p.team,p.work.kind,p.work.workplace)[0];
  if(!b){detachHaulageProject(g,u,p,'Workplace lost — choose a replacement');continue;}
  const job=workRuntime(g).activeJob(u.id);
  if(job?.id!==projectKey(p.id)){releaseTreeWorker(g,u);if(!reserveProject(g,p,u,b))detachHaulageProject(g,u,p,p.blockedReason||'Bench unavailable');}
 }
 reviewCartUpgradeRequests(g);
}
export function haulageProjectDiagnostics(g:Game){const all=projects(g);return {projects:all.length,active:all.filter(p=>p.actorId!==null&&!p.work.paused).length,suspended:all.filter(p=>p.work.paused).length,coordinator:{...workRuntime(g).metrics}};}
function completeProject(g:Game,u:HaulageUnit){const id=u.haulageWork?.projectId;if(id===undefined)return;const list=projects(g),index=list.findIndex(p=>p.id===id);if(index>=0)list.splice(index,1);const runtime=workRuntime(g);runtime.finish(projectKey(id));runtime.forget(projectKey(id));}

// Optional fields preserve pre-transport saves. Exporting this shape also keeps
// save validation and the integration contract in one place.
export type HaulageUnit = Unit & {
  haulage?: HaulageKind;
  haulageWork?: HaulageWork;
  captive?: unknown;
  guardPost?: number;
};
export type HaulageTribe = Tribe & { haulagePractice?: number };

function civilian(g: Game, u: HaulageUnit) {
  return u.hp > 0 && u.type === 'worker' && !u.militia && !isDependent(g, u) &&
    !u.captive && u.guardPost === undefined;
}

function available(g: Game, u: HaulageUnit) {
  return civilian(g, u) && u.carry === 0 && !Object.values(u.itemCargo||{}).some(n=>(n||0)>0) && !hasTaskCommitment(u,'haulageWork') &&
    u.drill === undefined && !u.expedition && !u.envoy && !u.scout && !u.visit &&
    !u.emergency && !u.foundingJourney && !u.recalled && !u.buildOrder && !u.tributeJourney && !u.resting && !u.shelterId &&
    ['idle', 'gather', 'hold'].includes(u.order);
}

/** Player (team 0) orders override workload; everyone else keeps the idle-only rule. */
function takeable(g: Game, u: HaulageUnit) {
  return u.team === 0 ? !directedBlocker(g, u) && !u.captive && u.guardPost === undefined : available(g, u);
}

function workplaces(g: Game, team: number, kind: HaulageKind, id?: number) {
  return g.state.buildings.filter(b => b.team === team && g.finished(b) &&
    (id === undefined || b.id === id) &&
    (kind==='canoe'?b.type==='dock':b.type === 'workshop' || kind === 'sled' && b.type === 'townhall'));
}

function nearestWorkplace(g: Game, u: Unit, candidates: Building[]) {
  return bestBench(g,u,candidates)!;
}

export function haulageRequirement(g: Game, kind: HaulageKind, team = 0): string | null {
  if(kind==='pack')return 'Tame a discovered wild goat at a hearth; pack animals cannot be crafted.';
  if(kind==='canoe')return workplaces(g,team,kind).length?null:'Finish a fishing dock to carve a dugout canoe';
  if (kind !== 'cart') return null;
  const inherited=inheritedHaulageEvidence(g.state,team),practice = Math.max((g.tribe(team) as HaulageTribe).haulagePractice || 0,inherited.sledDeliveries,inherited.cartMethod?WHEEL_PRACTICE:0);
  if (practice < WHEEL_PRACTICE)
    return `First deliver ${WHEEL_PRACTICE} goods using sleds (${Math.floor(practice)} delivered). Hauling experience prepares wheel-and-axle trials.`;
  if (!workplaces(g, team, kind).length) return 'Finish a crafting shelter to shape wheels and fit an axle';
  return null;
}

/** Reserve materials once. The selected civilian must walk to a real workplace. */
export function beginHaulageWork(g: Game, kind: HaulageKind, team = 0, workplaceId?: number, unitId?: number, hullOrder?:HullOrder,sailRigOrder?:SailRigOrder) {
  const original=HAULAGE[kind],profile=hullOrder?BOAT_CLASSES[hullOrder.class]:null,spec=sailRigOrder?{...original,name:'Mast and sail rig',wood:sailRigOrder.paid.wood,stone:0,seconds:SAILING_RULES.workSeconds}:hullOrder?{...original,wood:hullOrder.paid.wood,stone:hullOrder.paid.stone,seconds:hullOrder.mode==='service'?BOAT_PRACTICE_RULES.serviceWorkSeconds:profile!.seconds}:original, t = g.tribe(team) as HaulageTribe;
  const reject = (reason: string) => {
    if (team === 0&&!g.quiet&&!reviewingCartRequests.has(g)) { g.banner(reason, 4); g.onSfx('invalid'); }
    return false;
  };
  if (!spec || !t) return false;
  if(hullOrder&&(!validHullOrder({vessel:true,duration:spec.seconds,hullOrder})||kind!=='canoe'||(t.items?.cordage??0)<hullOrder.paid.cordage))return reject('The hull needs its exact paid inputs, dock and recorded practice');
  if(sailRigOrder&&(!validSailRigOrder({kind,vessel:true,duration:spec.seconds,sailRigOrder})||(t.items?.cloth||0)<sailRigOrder.paid.cloth||(t.items?.cordage||0)<sailRigOrder.paid.cordage))return reject('Needs the exact paid mast, cloth and rigging');
  const issue = haulageRequirement(g, kind, team);
  if (issue) return reject(issue);
  const sites = workplaces(g, team, kind, workplaceId);
  if (!sites.length) return reject(kind === 'cart' ? 'Make handcarts at a completed crafting shelter' : 'Make sleds at a hearth or completed crafting shelter');
  syncHaulageProjects(g);
  if(kind==='cart'&&!reviewingCartRequests.has(g)&&queuedCartUpgrades(g).some(r=>r.team===team&&(unitId===undefined||r.ownerId===unitId)))return queueCartUpgrade(g,team,workplaceId,unitId);
  const pending=projects(g).filter(p=>p.team===team&&p.work.kind===kind&&p.work.paused&&(sailRigOrder?p.work.sailRigOrder?.boatId===sailRigOrder.boatId:hullOrder?p.work.hullOrder?.class===hullOrder.class&&p.work.hullOrder.mode===hullOrder.mode&&p.work.hullOrder.boatId===hullOrder.boatId:!p.work.vessel));
  for(const p of pending)if(resumeHaulageProject(g,p.id,unitId,workplaceId))return true;
  if(pending.length)return kind==='cart'&&queueCartUpgrade(g,team,workplaceId,unitId)||reject(pending[0].blockedReason||'Paid transport work is waiting for an available adult and bench');
  const candidates = (g.state.units as HaulageUnit[]).filter(u => u.team === team &&
    (unitId === undefined || u.id === unitId) && (!sailRigOrder||unitId!==undefined||!u.jobLock||u.foodRole===true) && takeable(g, u) && !u.haulageWork && !u.farmToolWork &&
    (kind === 'cart' ? u.haulage === 'sled' : !u.haulage))
    .sort((a, b) => team === 0 ? directedRank(a, sites[0]) - directedRank(b, sites[0]) : Number(b.selected) - Number(a.selected));
  const u = candidates.find(p => nearestWorkplace(g, p, sites));
  if (!u) {
    if (kind !== 'cart') return reject('No adult can start this job. Free a worker and check the route to the workplace.');
    const underway=projects(g).find(p=>p.team===team&&p.work.kind==='cart'&&!p.work.paused&&p.actorId!==null&&(unitId===undefined||p.actorId===unitId));
    if(underway){
      const maker=g.state.units.find(person=>person.id===underway.actorId),reason=underway.blockedReason||maker?.workReason;
      if(team===0)g.banner(`Handcart work already assigned · ${Math.floor(underway.work.progress/underway.work.duration*100)}%${reason?` · ${reason}`:''}. No new materials charged.`,5);
      return true;
    }
    if (!(g.state.units as HaulageUnit[]).some(worker => civilian(g,worker) && worker.team===team && worker.haulage==='sled'))
      return reject('Make a sled first. A handcart upgrades a sled carrier’s equipment.');
    if(queueCartUpgrade(g,team,workplaceId,unitId))return true;
    if(queuedCartUpgrades(g).length>=maximumCartRequests)return reject('The upgrade queue is full. Let an existing request start before adding another.');
    return reject(candidates.length
      ? 'A sled carrier is free, but cannot reach this shelter. Clear a route or use another shelter.'
      : 'All sled carriers are busy or loaded. Finish a delivery or free a sled carrier, then retry.');
  }
  if (t.wood < spec.wood || t.stone < spec.stone) return reject(`Need ${spec.wood} logs and ${spec.stone} stone`);
  const b = nearestWorkplace(g, u, sites)!;
  if (team === 0 && !freeForDirectedWork(g, u)) return reject('That person cannot leave their current duty');
  u.haulageWork = { kind, progress: 0, duration: spec.seconds * (b.type === 'townhall' ? 2 : 1), workplace: b.id,...(sailRigOrder?{vessel:true,sailRigOrder}:hullOrder?{vessel:true,hullOrder}:{}) };
  const project=registerProject(g,u)!;releaseTreeWorker(g,u);
  if(!reserveProject(g,project,u,b)){const list=projects(g);list.splice(list.indexOf(project),1);workRuntime(g).finish(projectKey(project.id),true);workRuntime(g).forget(projectKey(project.id));u.haulageWork=undefined;return kind==='cart'&&queueCartUpgrade(g,team,workplaceId,unitId)||reject(project.blockedReason||'No free crafting bench');}
  t.wood -= spec.wood;t.stone -= spec.stone;if(sailRigOrder){(t.items??={}).cloth=(t.items?.cloth||0)-sailRigOrder.paid.cloth;t.items.cordage=(t.items.cordage||0)-sailRigOrder.paid.cordage;}if(hullOrder)(t.items??={}).cordage=(t.items?.cordage??0)-hullOrder.paid.cordage;
  u.order = 'hold'; u.node = null; u.target = null; u.trade = null; u.searchJob = undefined;
  u.workReason = `Making ${spec.name.toLowerCase()} — walking to the workplace`;
  g.workBoard.reset();
  if (team === 0) g.banner(`${spec.name}: materials reserved; one adult leaves other work to build it`, 4);
  return true;
}

/** Explicit movement, recall and combat pause work without erasing paid materials. */
export function pauseHaulageWork(u: HaulageUnit,g?:Game) {
 if(!u.haulageWork)return;
 u.haulageWork.paused=true;
 if(g){const p=registerProject(g,u);if(p)detachHaulageProject(g,u,p,'Explicit order suspended transport work');}
}

/** Background reviews pass just the resident. Choosing a workplace or
 * pressing Resume in the ledger is a direct request to try the route again. */
export function resumeHaulageWork(g:Game,u:HaulageUnit,workplaceId?:number,source:ResumeSource=workplaceId===undefined?'automatic':'direct'){
 const owned=registerProject(g,u);
 if(owned)return resumeHaulageProject(g,owned.id,u.id,workplaceId,source);
 syncHaulageProjects(g);
 const former=projects(g).filter(p=>p.team===u.team&&p.actorId===null&&p.work.paused&&p.lastActorId===u.id);
 const matching=workplaceId===undefined?former:former.filter(p=>p.work.workplace===workplaceId);
 const candidates=matching.length?matching:former;
 if(candidates.length!==1){for(const p of candidates)p.blockedReason='Select the saved project explicitly — this resident has more than one suspended project';return false;}
 return resumeHaulageProject(g,candidates[0].id,u.id,workplaceId,source);
}
/** Explicitly resume paid work on a replacement adult; inputs are never charged again. */
export function resumeHaulageProject(g:Game,id:number,unitId?:number,workplaceId?:number,source:ResumeSource='direct'){
 syncHaulageProjects(g);
 const p=projects(g).find(p=>p.id===id);if(!p)return false;
 const previous=p.actorId===null?undefined:g.state.units.find(u=>u.id===p.actorId);
 if(previous&&!p.work.paused&&previous.hp>0){p.blockedReason='This project already has an active worker';return false;}
 if(previous)detachHaulageProject(g,previous,p,'Reassigning suspended transport project');
 const sites=workplaces(g,p.team,p.work.kind,workplaceId).filter(b=>(p.work.hullOrder?.mode!=='service'||!hullServicePhysicalIssue(g,p.work.hullOrder.boatId!,b,p.team))&&(!p.work.sailRigOrder||!sailRigPhysicalIssue(g,p.work.sailRigOrder.boatId,b,p.team)));
 if(!sites.length){p.work.paused=true;p.blockedReason='Complete a compatible workplace before resuming this project';return false;}
 // Only a player order can retry a blocked route or redirect a busy maker.
 // Automatic reviews leave the paid project open for another free adult.
 const directed=p.team===0&&source==='direct';
 let blockedRoute=false;
 const canResume=(u:Unit)=>{
  if(!takeable(g,u)||u.haulageWork)return false;
  if(directed)return true;
  if(haulageRouteBlocked(u)){blockedRoute=true;return false;}
  return p.team!==0||availableToPlanner(u);
 };
 const candidates=g.state.units.filter(u=>u.team===p.team&&(unitId===undefined||u.id===unitId)&&!u.haulage&&
  (p.work.kind!=='cart'||p.inputHaulage==='sled')&&canResume(u)).sort((a,b)=>p.team===0?directedRank(a,sites[0])-directedRank(b,sites[0])||a.id-b.id:Number(b.selected)-Number(a.selected)||a.id-b.id);
 let reachable=false,benchReason:string|undefined;
 for(const u of candidates){
  const b=nearestWorkplace(g,u,sites);if(!b)continue;
  reachable=true;
  if(directed&&!available(g,u)&&!freeForDirectedWork(g,u))continue;
  releaseTreeWorker(g,u);
  if(!reserveProject(g,p,u,b)){benchReason=p.blockedReason;continue;}
  if(directed){g.invalidateRoute(u);clearRouteProgress(u);}
  const fraction=p.work.progress/p.work.duration;
  p.work.duration=p.work.sailRigOrder?SAILING_RULES.workSeconds:p.work.hullOrder?(p.work.hullOrder.mode==='service'?BOAT_PRACTICE_RULES.serviceWorkSeconds:BOAT_CLASSES[p.work.hullOrder.class].seconds):p.work.vessel?150:HAULAGE[p.work.kind].seconds*(b.type==='townhall'?2:1);p.work.progress=fraction*p.work.duration;
  p.work.workplace=b.id;p.work.paused=false;p.actorId=u.id;p.lastActorId=u.id;u.haulageWork=p.work;
  u.order='hold';u.node=null;u.target=null;u.trade=null;u.searchJob=undefined;
  u.workReason=`Resuming ${p.work.vessel?'riverboat':HAULAGE[p.work.kind].name.toLowerCase()}`;g.workBoard.reset();return true;
 }
 if(!candidates.length&&blockedRoute){
  p.work.paused=true;p.blockedReason=BLOCKED_ROUTE;
  return false;
 }
 p.work.paused=true;p.blockedReason=!candidates.length?(p.team===0?'Nobody can take this project right now (carrying goods, away, or already on another paid project); deliver goods first':'Choose an available adult with empty hands and no other project'):!reachable?'No reachable completed workplace for this project':benchReason||'No free crafting bench';return false;
}

export function haulageWorkAI(g: Game, u: HaulageUnit, dt: number) {
  const job = u.haulageWork;
  if (!job || job.paused || !civilian(g, u) || u.order !== 'hold') return false;
  const project=registerProject(g,u)!;const coordinator=workRuntime(g);
  if(coordinator.activeJob(u.id)?.id!==projectKey(project.id)){const site=workplaces(g,u.team,job.kind,job.workplace)[0];releaseTreeWorker(g,u);if(!site||!reserveProject(g,project,u,site)){job.paused=true;u.workReason=project.blockedReason||'Transport work waiting for a bench';return true;}}
  if (g.state.weather === 'storm' || g.clockState().period === 'Night' && !g.state.nightWork) return false;
  const b = workplaces(g, u.team, job.kind, job.workplace)[0];
  if(job.sailRigOrder&&(!b||sailRigPhysicalIssue(g,job.sailRigOrder.boatId,b,u.team))){const reason=b?sailRigPhysicalIssue(g,job.sailRigOrder.boatId,b,u.team):'Rigging dock missing';pauseHaulageWork(u,g);u.workReason=reason||'Sail fitting paused';return true;}
  if(job.hullOrder?.mode==='service'&&(!b||hullServicePhysicalIssue(g,job.hullOrder.boatId!,b,u.team))){const reason=b?hullServicePhysicalIssue(g,job.hullOrder.boatId!,b,u.team):'Service dock missing';pauseHaulageWork(u,g);u.workReason=reason||'Owned hull unavailable at this dock';return true;}
  const spot = b && g.interactionSpot(u, b);
  if (!b || !spot) {
    job.paused = true; u.order = 'idle';
    u.workReason = 'Transport work paused — choose a reachable replacement workplace';
    g.workBoard.reset();
    return true;
  }
  if (haulageRouteBlocked(u)) {
    job.paused = true; u.order = 'idle'; u.node = null;
    u.workReason = 'Transport work paused — cannot reach the crafting bench';
    g.workBoard.reset();
    return true;
  }
  if (!craftBenchReady(g,u,b)) return true;
  coordinator.transition(projectKey(project.id),'working',job.progress/job.duration);
  if (!g.buildingWorkReached(u, b)) {
    u.tx = spot.x; u.tz = spot.z; g.steer(u, dt);
    u.workReason = `Walking to make ${job.sailRigOrder?'sail rig':job.vessel?'riverboat':HAULAGE[job.kind].name.toLowerCase()}`;
    return true;
  }
  settleAtWorkface(g,u,b,dt);
  const before=job.progress;
  job.progress = Math.min(job.duration, job.progress + craftingEffort(u,dt,b) * predisposition(u).strength);
  if(job.kind==='cart')advanceEquipmentCraftProof(job,u,b,job.progress-before);
  u.stride += Math.max(0, dt) * 5; u.facing = Math.atan2(b.x - u.x, b.z - u.z);
  u.workReason = `Making ${job.sailRigOrder?'sail rig':job.vessel?'riverboat':HAULAGE[job.kind].name.toLowerCase()} · ${Math.floor(100 * job.progress / job.duration)}%`;
  if (job.progress >= job.duration) {
    if(job.sailRigOrder){if(!finishSailRig(g,b,job.sailRigOrder)){u.workReason='Waiting for the same hull at its rigging dock';return true;}completeProject(g,u);u.haulageWork=undefined;u.order='idle';g.workBoard.reset();g.banner('Sail rig fitted to the same hull — board, raise sail and demonstrate a cargo return',5);return true;}
    if(job.vessel){if(!(job.hullOrder?.mode==='service'?completeHullService(g,b,job.hullOrder):launchRiverboat(g,b,job.hullOrder?.class))){u.workReason='Riverboat ready — waiting for clear launch water';return true;}completeProject(g,u);u.haulageWork=undefined;u.order='idle';g.workBoard.reset();if(u.team===0)g.banner('Riverboat launched. Select residents and board from this dock.',5);return true;}
    completeProject(g,u);u.haulage = job.kind;
    if(job.kind==='cart'){const quality=qualityForEquipment(g,u,b,'cart',job.craftProof);identifyHandcart(g,u,quality);recordEquipmentCompletion(g,u,b,'cart',job.craftProof);}
    u.haulageWork = undefined; u.order = 'idle';
    u.workReason = `${HAULAGE[job.kind].name} ready — carrying capacity ×${HAULAGE[job.kind].capacity}`;
    g.workBoard.reset();
    if (u.team === 0&&!g.state.autoWorkEnabled) { g.banner(u.workReason, 4); g.onSfx('place'); }
  }
  return true;
}

/** Borrowing a caravan weapon does not leave the resident’s transport behind. (usesTransport now lives in forces/pace.ts.) */

/** One real transport belongs to one civilian; no village-wide passive bonus. */
function loadCapacityMultiplier(u:HaulageUnit,kind:ResKind,maximum=false){return Math.max(basketCapacityMultiplier(u,kind),frameMultiplier(u))*(u.boat?.phase==='aboard'?5:usesTransport(u)&&u.haulage?(u.haulage==='pack'?(draftCartCapacity(u,maximum)??(maximum?herdRules(u.packAnimal?.species??'goat').packMultiplier:packCapacityMultiplier(u))):HAULAGE[u.haulage].capacity*(motorOf(u)?LORRIES.load:1)*(u.haulage==='cart'?equipmentQualityMultiplier(u.cartIdentity?.quality,EQUIPMENT_CRAFT_RULES.cartCapacityBonus):1)):1);}
/** maximum is for validating already held loads, never for assigning new cargo. */
export function carryingCapacity(u: HaulageUnit, kind: ResKind, maximum=false) {
  return GATHER[kind].carry*Math.max(0,loadCapacityMultiplier(u,kind,maximum)-equipmentLoadUnits(u)/CARRIED_LOAD_RULES.itemBatchUnits);
}

function haulLoadParts(u:HaulageUnit){
  const capacity=loadCapacityMultiplier(u,u.carryType||'wood');
  const fraction=carriedLoadFraction(u,capacity);
  const animalPace=u.boat?.phase!=='aboard'&&usesTransport(u)&&u.haulage==='pack'&&(isBovine(u.packAnimal?.species)||u.draftCart)&&u.packAnimal&&u.packAnimal.hp>0?Math.min(1,herdRules(u.packAnimal?.species).speed/Math.max(.1,u.speed||2.7)):1;
  return{fraction,animalPace};
}
export function loadedHaulSpeed(u: HaulageUnit) {
  const{fraction,animalPace}=haulLoadParts(u);
  if(motorRuns(u))return LORRIES.pace*(roomAhead.get(u)??1);
  return animalPace*burdenPace(fraction)*(usesTransport(u)&&fraction>0&&u.haulage?(u.draftCart?.version===1?DRAFT_CART_RULES.loadedSpeed:HAULAGE[u.haulage].loadedSpeed):1);
}
/** F4 (forces layer on): replaces loadedHaulSpeed(u) * pathPace(...) in sim.ts travelSpeed with carryPace's load and surface terms
 *  (the grade term is per step, walkSlope.stepPace). A walker: carryPace alone (its load term is burdenPace). A sled, pack animal or
 *  cart: the hauler's own burden (as today) times the carrier's carryPace, whose load term at a full load equals the HAULAGE /
 *  DRAFT_CART_RULES loadedSpeed. Canoes and boats keep today's factors (sim.ts keeps pathPace for them). */
export function forcesHaulPace(g:Game,u:HaulageUnit){
  const carrier=carrierOf(u);if(!carrier)return loadedHaulSpeed(u);
  const{fraction,animalPace}=haulLoadParts(u);
  // whoever drives bears nothing
  if(motorRuns(u))return LORRIES.pace*(roomAhead.get(u)??1)*unitCarryPace(g,u,carrier,fraction);
  return carrier==='person'?animalPace*unitCarryPace(g,u,carrier,fraction):animalPace*burdenPace(fraction)*unitCarryPace(g,u,carrier,fraction);
}

/** Call exactly once on an actual store delivery, immediately before clearing cargo. */
export function recordHaulDelivery(g: Game, u: HaulageUnit) {
  recordWaterCargoDelivery(g,u);noteFootLoad(g,u);
  recordDraftCartDelivery(g,u);
  atThePump(g,u);
  if(u.carryType==='food'&&u.carry>0)recordBasketDelivery(g,u,'food',u.carry);
  if (u.haulage !== 'sled' || !usesTransport(u) || !u.carryType || u.carry <= 0) return;
  const t = g.tribe(u.team) as HaulageTribe, previous = t.haulagePractice || 0;
  t.haulagePractice = Math.min(WHEEL_PRACTICE, previous + u.carry);
  if (u.team === 0 && previous < WHEEL_PRACTICE && t.haulagePractice >= WHEEL_PRACTICE)
    g.banner('Sled hauling is established. A sled carrier can now try making a wheeled handcart at a crafting shelter.', 5);
}

const record = (v: unknown): v is Record<string, unknown> => !!v && typeof v === 'object' && !Array.isArray(v);
const finite = (v: unknown): v is number => typeof v === 'number' && Number.isFinite(v);

export function validHaulageUnit(v: unknown) {
  if (!record(v)) return false;
  if (v.haulage !== undefined && !['sled','cart','canoe','pack'].includes(String(v.haulage))) return false;
  if (v.haulageWork === undefined) return true;
  const w = v.haulageWork;
  if (!record(w) || w.kind !== 'sled' && w.kind !== 'cart' && w.kind !== 'canoe') return false;
  if(w.vessel!==undefined&&(typeof w.vessel!=='boolean'||w.kind!=='canoe'))return false;
  if(!validHullOrder(w)||!validSailRigOrder(w))return false;
  const durations = w.sailRigOrder?[SAILING_RULES.workSeconds]:w.hullOrder?[((w.hullOrder as HullOrder).mode==='service'?BOAT_PRACTICE_RULES.serviceWorkSeconds:BOAT_CLASSES[(w.hullOrder as HullOrder).class].seconds)]:w.vessel?[150]:w.kind === 'sled' ? [HAULAGE.sled.seconds, HAULAGE.sled.seconds * 2] : [w.kind==='canoe'?HAULAGE.canoe.seconds:HAULAGE.cart.seconds];
  if (!finite(w.duration) || !durations.includes(w.duration) ||
    !finite(w.progress) || w.progress < 0 || w.progress > w.duration ||
    !Number.isSafeInteger(w.workplace) || Number(w.workplace) < 1 ||
    w.paused !== undefined && typeof w.paused !== 'boolean') return false;
  if(w.projectId!==undefined&&(!Number.isSafeInteger(w.projectId)||Number(w.projectId)<1))return false;
  if(!validEquipmentCraftProof(w.craftProof,w.progress,w.duration)||w.kind!=='cart'&&w.craftProof!==undefined)return false;
  return w.kind === 'cart' ? v.haulage === 'sled'||w.projectId!==undefined&&v.haulage===undefined : v.haulage === undefined;
}

export function validHaulageTribe(v: unknown) {
  return record(v) && (v.haulagePractice === undefined ||
    finite(v.haulagePractice) && v.haulagePractice >= 0 && v.haulagePractice <= WHEEL_PRACTICE);
}

/** Share idle land transport only through a physical handoff at a settlement.
 * Boats and bonded animals stay with their handlers; direct orders remain owned. */
export function shareLocalTransport(g:Game){
 if(g.clockState().period==='Night'||g.state.weather==='storm')return 0;
 const safe=(u:HaulageUnit)=>civilian(g,u)&&available(g,u)&&!u.haulageWork&&!u.jobLock&&!u.buildOrder&&!u.selected&&!u.resting&&!u.shelterId&&!u.tributeJourney;
 const donors=g.state.units.filter(u=>u.order==='idle'&&(u.haulage==='sled'||u.haulage==='cart')&&safe(u));
 if(!donors.length)return 0;
 const recipients=g.state.units.filter(u=>!u.haulage&&u.order==='gather'&&u.node&&
  Math.hypot(u.node.x-u.x,u.node.z-u.z)>12&&safe(u));
 let shared=0;
 for(const donor of donors){
  const depot=g.state.buildings.find(b=>b.team===donor.team&&g.finished(b)&&['townhall','warehouse','cornerstone'].includes(b.type)&&g.buildingWorkReached(donor,b));
  if(!depot)continue;
  const near=(u:HaulageUnit)=>!u.haulage&&u.team===donor.team&&Math.hypot(u.x-donor.x,u.z-donor.z)<=2.4&&g.canStep(donor,u.x,u.z);
  const receiver=g.state.forces?bestTransportReceiver(g,donor,recipients.filter(near)):recipients.find(near); // F4: the job the carrier is fastest on
  if(!receiver)continue;
  receiver.haulage=donor.haulage;if(donor.motor!==undefined){receiver.motor=donor.motor;delete donor.motor;}if(donor.cartIdentity){receiver.cartIdentity=donor.cartIdentity;delete donor.cartIdentity;}donor.haulage=undefined;shared++;
  donor.workReason='Shared transport with a nearby carrier';
  receiver.workReason=`Borrowed ${HAULAGE[receiver.haulage!].name.toLowerCase()} for this journey`;
 }
 return shared;
}

/** F4: goods moved per second with the carrier over goods per second on foot, for this gatherer's round trip (out empty, back
 *  laden) on the straight line to its node. Above 1 the transport pays; 0 when wheels cannot take that line. */
export function transportGain(g:Game,kind:'sled'|'cart',u:HaulageUnit){
  const n=u.node;if(!n)return 0;const carrier=kind==='cart'?'handcart':'sled';
  const foot=tripSeconds(g,'person',u.x,u.z,n.x,n.z,0)+tripSeconds(g,'person',n.x,n.z,u.x,u.z,1);
  const ride=tripSeconds(g,carrier,u.x,u.z,n.x,n.z,0)+tripSeconds(g,carrier,n.x,n.z,u.x,u.z,1)/burdenPace(1); // the hauler's own burden, as forcesHaulPace
  if(!Number.isFinite(ride)||ride<=0)return 0;
  return HAULAGE[kind].capacity/ride/(1/Math.max(1e-6,foot));
}
/** F4: among nearby gatherers, the one whose job gains most from this donor's sled or cart; none when every job is faster on foot. */
function bestTransportReceiver(g:Game,donor:HaulageUnit,near:HaulageUnit[]){
  const k=donor.haulage;if(k!=='sled'&&k!=='cart')return near[0];
  let best:HaulageUnit|undefined,gain=1;for(const u of near){const v=transportGain(g,k,u);if(v>gain){gain=v;best=u;}}
  if(!best&&near.length)donor.workReason='Kept transport: those jobs are faster on foot';
  return best;
}

/** Validate project/actor cross references before relinking untrusted saved JSON. */
export function validHaulageProjects(state:unknown){
 if(!record(state))return false;
 const requestIds=new Set<number>(),requestOwners=new Set<number>();
 if(state.cartUpgradeRequests!==undefined){
  if(!Array.isArray(state.cartUpgradeRequests)||state.cartUpgradeRequests.length>maximumCartRequests||!Array.isArray(state.units)||!Array.isArray(state.tribes)||!Number.isSafeInteger(state.nextId))return false;
  for(const r of state.cartUpgradeRequests){
   if(!record(r)||Object.keys(r).some(k=>!['id','team','ownerId','workplace','createdAt','blockedReason'].includes(k))||!Number.isSafeInteger(r.id)||Number(r.id)<1||Number(r.id)>=Number(state.nextId)||requestIds.has(Number(r.id))||!Number.isInteger(r.team)||Number(r.team)<0||Number(r.team)>=state.tribes.length||!Number.isSafeInteger(r.ownerId)||requestOwners.has(Number(r.ownerId))||!Number.isSafeInteger(r.workplace)||Number(r.workplace)<1||Number(r.workplace)>=Number(state.nextId)||!finite(r.createdAt)||r.createdAt<0||!finite(state.time)||r.createdAt>state.time||r.blockedReason!==undefined&&(typeof r.blockedReason!=='string'||r.blockedReason.length>500))return false;
   const owner=state.units.find(u=>record(u)&&u.id===r.ownerId);
   if(!record(owner)||owner.team!==r.team||!finite(owner.hp)||owner.hp<=0||owner.haulage!=='sled'||owner.haulageWork!==undefined)return false;
   for(const key of ['units','buildings','trees','stones','forage','fish','copper','iron','critters','boats'])if(Array.isArray(state[key])&&(state[key] as unknown[]).some(v=>record(v)&&v.id===r.id))return false;
   requestIds.add(Number(r.id));requestOwners.add(Number(r.ownerId));
  }
 }
 if(state.haulageProjects===undefined)return Array.isArray(state.units)&&state.units.every(u=>!record(u)||!record(u.haulageWork)||u.haulageWork.projectId===undefined);
 if(!Array.isArray(state.haulageProjects)||state.haulageProjects.length>10000||!Array.isArray(state.units)||!Array.isArray(state.tribes))return false;
 const ids=new Set<number>(),actors=new Set<number>();
 const entityIds=new Set<number>();
 for(const key of ['units','buildings','trees','stones','forage','fish','copper','iron','critters','boats']){const list=state[key];if(Array.isArray(list))for(const entity of list)if(record(entity)&&Number.isSafeInteger(entity.id))entityIds.add(Number(entity.id));}
 for(const value of state.haulageProjects){
  if(!record(value)||!Number.isSafeInteger(value.id)||Number(value.id)<1||!Number.isSafeInteger(state.nextId)||Number(value.id)>=Number(state.nextId)||entityIds.has(Number(value.id))||requestIds.has(Number(value.id))||ids.has(Number(value.id))||!Number.isInteger(value.team)||Number(value.team)<0||Number(value.team)>=state.tribes.length||!finite(value.createdAt)||value.createdAt<0||finite(state.time)&&value.createdAt>state.time||!record(value.work)||value.work.projectId!==value.id)return false;
  ids.add(Number(value.id));
  if(value.lastActorId!==undefined&&(!Number.isSafeInteger(value.lastActorId)||Number(value.lastActorId)<1||Number(value.lastActorId)>=Number(state.nextId)))return false;
  if(value.inputHaulage!==undefined&&value.inputHaulage!=='sled'||value.work.kind==='cart'&&value.inputHaulage!=='sled'||value.work.kind!=='cart'&&value.inputHaulage!==undefined||value.blockedReason!==undefined&&(typeof value.blockedReason!=='string'||value.blockedReason.length>500))return false;
  if(!validHaulageUnit({haulageWork:value.work,...(value.work.kind==='cart'?{haulage:'sled'}:{})}))return false;
  if(value.actorId===null){if(value.work.paused!==true)return false;}
  else{
   if(!Number.isSafeInteger(value.actorId)||Number(value.actorId)<1||actors.has(Number(value.actorId)))return false;
   actors.add(Number(value.actorId));
   const actor=state.units.find(u=>record(u)&&u.id===value.actorId);
   if(!record(actor)||actor.team!==value.team||!finite(actor.hp)||actor.hp<=0||!record(actor.haulageWork)||actor.haulageWork.projectId!==value.id)return false;
   // JSON duplicates object values: require the serialized facade to agree exactly.
   for(const key of ['kind','progress','duration','workplace','paused','vessel','projectId'])if(actor.haulageWork[key]!==value.work[key])return false;
   if(JSON.stringify(actor.haulageWork.hullOrder)!==JSON.stringify(value.work.hullOrder)||JSON.stringify(actor.haulageWork.sailRigOrder)!==JSON.stringify(value.work.sailRigOrder))return false;
   if(value.work.kind==='cart'&&actor.haulage!==undefined&&actor.haulage!=='sled')return false;
  }
 }
 for(const actor of state.units)if(record(actor)&&record(actor.haulageWork)&&actor.haulageWork.projectId!==undefined){const work=actor.haulageWork;const p=state.haulageProjects.find(p=>record(p)&&p.id===work.projectId);if(!record(p)||p.actorId!==actor.id)return false;}
 return true;
}
