import {reached} from './reached';
import {releaseTreeWorker} from './workAllocation';
import {onGuardDuty} from './guardDuty';
import {personName} from './people';
import {peekWorkRuntime} from './workRuntime';
import{handedOver}from'./communityHandoverValidation';
import type{Game}from'./sim';import type{GameState,Unit}from'./types';import{hasTaskCommitment}from'./workCommitments';import{isDependent,calendar}from'./settlement';import{supplyDrops,supplyApproach,supplyReached}from'./campAnchor';
import{deliverProductionCargo}from'./production';
export const POTTERY_RULES={version:1,surveyRadius:36,depositCapacityMin:80,depositCapacityMax:160,clayBatch:4,digSeconds:24,maximumDeposits:128,drySeconds:90,wetDamageSeconds:180,jarLiters:32,jarTrips:10}as const;
export type ClayDeposit={id:number;x:number;z:number;sourceX:number;sourceZ:number;initial:number;remaining:number;surveyedBy:number[];retryAt?:number};
export type ClayWork={depositId:number;phase:'outbound'|'digging'|'returning';progress:number;loaded:number;paused?:boolean};
export type ClayState={version:1;deposits:ClayDeposit[];metrics:{extracted:number;delivered:number;lost:number;vesselsEquipped:number;vesselsBroken:number}};
export type PotteryOrigin={version:1;team:number;site:number;style:string};
/** Bulk pottery gains identity at its paid handoff to one resident; legacy jars stay valid without an id. */
export type WaterVessel={version:1;id?:number;tripsRemaining:number;origin?:PotteryOrigin};
const hash=(x:number,z:number,seed:number)=>{let h=Math.imul(Math.round(x)^seed,374761393)^Math.imul(Math.round(z),668265263);h=Math.imul(h^(h>>>13),1274126177);return(h^(h>>>16))>>>0;};
const clayState=(g:Game):ClayState=>g.state.clay??={version:1,deposits:[],metrics:{extracted:0,delivered:0,lost:0,vesselsEquipped:0,vesselsBroken:0}};
export function potteryOrigin(g:Game,team:number,site:number,batches=0):PotteryOrigin{const styles=['incised chevrons','cord impressions','finger bands','combed waves','crosshatching','plain burnished','reed marks','spiral bands'];return{version:1,team,site,style:`Village ${team+1} · ${styles[hash(team,site,g.state.seed)%styles.length]}${batches>=8?" · masterwork":batches>=3?" · fine":""}`};}
/** Why this person cannot take a clay job right now, in plain words, or null when they can. */
export function clayWorkerBlocker(g:Game,u:Unit|undefined,team:number,explicit=team===0):string|null{
 if(!u)return 'Select one of your adults first, then choose a clay bank';
 if(u.hp<=0||u.team!==team||u.type!=='worker')return 'Choose a living worker of yours';
 if(isDependent(g,u))return 'Children and elders cannot dig clay: choose a healthy adult';
 if(u.militia)return 'Militia are on call: choose a worker';
 if(u.prisoner)return 'A prisoner cannot dig clay';
 if(u.emergency)return 'This person is answering an emergency';
 if(u.expedition||u.visit||u.trade||u.escortId||u.envoy||u.recalled||u.foundingJourney||u.tributeJourney)return 'This person is away on a journey or mission';
 if(u.buildOrder!==undefined||u.constructionQueue?.sites.length)return 'This person is building';
 if(hasTaskCommitment(u,'clayWork')||u.housingCargo||u.tradeReservation||u.tradeCargoPending||u.wildWorkId!==undefined)return 'This person already has a task or a load to deliver';
 if(onGuardDuty(g,u)||u.scout||u.drill!=null||u.enslavedFrom!==undefined)return 'This person is on duty';
 if(!explicit&&(u.jobLock&&!u.foodRole||u.huntOnly||u.resting||u.target||!['idle','hold','gather'].includes(u.order)))return 'This person has another order';
 if(u.carry||u.scoutProvisions||Object.values(u.seedSamples??{}).some(Boolean))return 'This person is delivering goods';
 if(Object.values(u.itemCargo||{}).some(Boolean)&&!(u.clayWork?.phase==='returning'&&(u.itemCargo?.clay||0)===u.clayWork.loaded))return 'This person is carrying something: let them put it down first';
 if(['occupy','capture'].includes(u.conflictIntent||'')||['attack','attackmove'].includes(u.order))return 'This person is fighting';
 return null;
}
export const clayWorkerAvailableForTeam=(g:Game,u:Unit,team:number)=>clayWorkerBlocker(g,u,team)===null;
export const clayWorkerAvailable=(g:Game,u:Unit)=>clayWorkerAvailableForTeam(g,u,0);
/** Surveyed alluvial potential is a game rule, not a geological claim. No resource
 * or worldgen node is added; only real nearby freshwater banks can be tested. */
export function surveyClay(g:Game,unitId:number,inReach?:(point:{x:number;z:number})=>boolean){return surveyClayForTeam(g,0,unitId,inReach);}
/** Internal owner-specific survey: foreign familiarity must be supplied explicitly. */
export function surveyClayForTeam(g:Game,team:number,unitId:number,inReach?:(point:{x:number;z:number})=>boolean){const u=g.state.units.find(u=>u.id===unitId&&u.team===team&&u.hp>0&&!isDependent(g,u)&&!u.prisoner);if(!u||team!==0&&!inReach)return false;const s=clayState(g);let found=0;
 const sources:{x:number;z:number}[]=[];for(const river of g.world.rivers)for(let i=1;i<river.pts.length;i++){const a=river.pts[i-1],b=river.pts[i],steps=Math.max(1,Math.ceil(Math.hypot(b.x-a.x,b.z-a.z)/8));for(let j=0;j<steps;j++)sources.push({x:a.x+(b.x-a.x)*j/steps,z:a.z+(b.z-a.z)*j/steps});}for(const body of g.world.waterBodies||[])if(body.kind==='lake'&&body.shoreline)for(let i=0;i<body.shoreline.length;i+=Math.max(1,Math.floor(body.shoreline.length/16))){const p=body.shoreline[i];sources.push({x:body.x+(p.x-body.x)*.95,z:body.z+(p.z-body.z)*.95});}
 for(const p of sources){if(inReach&&!inReach(p))continue;if(Math.hypot(p.x-u.x,p.z-u.z)>POTTERY_RULES.surveyRadius+8||g.height(p.x,p.z)>g.waterAt(p.x,p.z)+.25)continue;
 for(let k=0;k<24;k++){const angle=k*Math.PI/6,radius=k<12?8:16,x=Math.round((p.x+Math.cos(angle)*radius)/4)*4,z=Math.round((p.z+Math.sin(angle)*radius)/4)*4;if(Math.hypot(x-u.x,z-u.z)>POTTERY_RULES.surveyRadius||!(team===0?g.exploredAt(x,z):!!inReach?.({x,z}))||!g.walkable(x,z)||!g.workBoard.connected(g,u.x,u.z,x,z))continue;
 const h=g.height(x,z),water=g.waterAt(x,z);if(h<water+.2||h>g.waterAt(p.x,p.z)+2.5||Math.abs(g.height(x+2,z)-h)>1||Math.abs(g.height(x,z+2)-h)>1||hash(x,z,g.state.seed)%4!==0)continue;
 const nearby=s.deposits.find(d=>Math.hypot(d.x-x,d.z-z)<10);if(nearby){if(!nearby.surveyedBy.includes(u.team))nearby.surveyedBy.push(u.team);continue;}if(s.deposits.length>=POTTERY_RULES.maximumDeposits)break;
 const capacity=POTTERY_RULES.depositCapacityMin+hash(x,z,g.state.seed)%(POTTERY_RULES.depositCapacityMax-POTTERY_RULES.depositCapacityMin+1);s.deposits.push({id:g.state.nextId++,x,z,sourceX:p.x,sourceZ:p.z,initial:capacity,remaining:capacity,surveyedBy:[u.team]});found++;if(found>=4)break;
 }if(found>=4)break;}if(team===0)g.banner(found?`Survey found ${found} finite alluvial clay bank${found===1?'':'s'}`:'No new exposed clay found: survey a known, reachable, low freshwater riverbank',5);return found>0;}
/** Frozen ground cannot be dug: winter, or a hard frost in any season. */
export const CLAY_FROZEN_REASON='The ground is frozen — clay cannot be dug in winter. Wait for spring.';
export function clayGroundFrozen(g:Game){return (g.state.worldOptions?.region??g.state.worldOptions?.preset)!=='desert'&&(calendar(g).name==='Winter'||g.state.weather==='frost');}
export function clayIssue(g:Game,unitId:number,depositId:number){return clayIssueForTeam(g,0,unitId,depositId);}
export function clayIssueForTeam(g:Game,team:number,unitId:number,depositId:number){if(clayGroundFrozen(g)&&!g.state.units.find(u=>u.id===unitId)?.clayWork?.loaded)return CLAY_FROZEN_REASON;const u=g.state.units.find(u=>u.id===unitId),d=g.state.clay?.deposits.find(d=>d.id===depositId);{const why=clayWorkerBlocker(g,u,team);if(why)return why;}if(!u)return'Select one of your adults first';if(!d||!d.surveyedBy.includes(u.team))return'Survey this freshwater bank in person first';if(u.clayWork&&u.clayWork.depositId!==depositId)return'Resume or finish the existing clay load first';if(u.clayWork&&!u.clayWork.paused)return 'This person is already working at this bank';if(u.clayWork?.phase==='returning')return null;if(d.remaining<POTTERY_RULES.clayBatch)return'This finite clay bank is exhausted';if(g.state.units.some(v=>v.id!==u.id&&v.hp>0&&v.clayWork?.depositId===d.id))return'The bank already has a digger or reserved clay task';if(!g.walkable(d.x,d.z)||!g.workBoard.connected(g,u.x,u.z,d.x,d.z))return'No reachable dry route to the surveyed clay bank';return null;}
export function beginClayGather(g:Game,unitId:number,depositId:number){return beginClayGatherForTeam(g,0,unitId,depositId);}
export function beginClayGatherForTeam(g:Game,team:number,unitId:number,depositId:number){const issue=clayIssueForTeam(g,team,unitId,depositId);if(issue){if(team===0)g.banner(issue,4);return false;}const u=g.state.units.find(u=>u.id===unitId)!;if(team!==0)releaseTreeWorker(g,u);g.interruptMission(u);if(team===0)delete g.state.clay!.deposits.find(d=>d.id===depositId)!.retryAt;u.clayWork??={depositId,phase:'outbound',progress:0,loaded:0};u.clayWork.paused=false;u.order='hold';u.node=null;u.target=null;g.invalidateRoute(u);return true;}
type ClayPlan={deposit?:ClayDeposit;person?:Unit;action?:string;issue:string|null};
const metres=(u:Unit,d:ClayDeposit)=>Math.hypot(u.x-d.x,u.z-d.z);
/** Preserve paid orders, manual assignments and cargo. A named resident can
 * resume their own packet. A general order may borrow a routine gatherer. */
export function planClay(g:Game,banks:readonly ClayDeposit[]=g.state.clay?.deposits??[],batch=false):ClayPlan{
 const known=banks.filter(d=>d.surveyedBy.includes(0));
 if(!known.length)return {issue:'Survey a low freshwater bank first.'};
 const active=g.state.units.find(u=>u.team===0&&u.hp>0&&u.clayWork&&known.some(d=>d.id===u.clayWork!.depositId));
 if(active?.clayWork){
  const w=active.clayWork,deposit=known.find(d=>d.id===w.depositId)!;
  if(w.paused){
   const issue=clayIssue(g,active.id,deposit.id);
   return {deposit,person:active,action:issue?undefined:'Resume clay',issue};
  }
  const status=w.phase==='returning'?active.workReason?.startsWith('No reachable')?active.workReason:'bringing '+w.loaded+' clay home':
   w.phase==='digging'?'digging clay · '+Math.floor(w.progress/POTTERY_RULES.digSeconds*100)+'%':'walking to the bank';
  return {issue:personName(active)+' · '+status};
 }
 const queued=known.find(d=>d.retryAt!==undefined);
 if(queued)return {issue:clayGroundFrozen(g)?CLAY_FROZEN_REASON:'Clay queued. The next available worker will go.'};
 const full=known.filter(d=>d.remaining>=POTTERY_RULES.clayBatch);
 if(!full.length)return {issue:'Clay bank exhausted. Survey another freshwater bank.'};
 if(clayGroundFrozen(g))return {issue:CLAY_FROZEN_REASON};
 const candidates=g.state.units.filter(u=>{
  if(u.team!==0||u.clayWork||batch&&u.foodRole||clayWorkerBlocker(g,u,0,false))return false;
  const job=peekWorkRuntime(g)?.activeJob(u.id);
  return !job||job.kind==='gather:wood';
 });
 const rank=(u:Unit)=>u.foodRole?2:u.order==='gather'?1:0;
 // Prefer an idle worker, then ordinary gathering, then a broad Food role.
 const byDistance=(d:ClayDeposit)=>(a:Unit,b:Unit)=>rank(a)-rank(b)||metres(a,d)-metres(b,d)||a.id-b.id;
 let reason:string|null=null;
 for(const deposit of full){
  if(!g.walkable(deposit.x,deposit.z)){reason='No dry route to this bank.';continue;}
  if(g.state.units.some(u=>u.hp>0&&u.clayWork?.depositId===deposit.id)){reason='This bank already has a digger.';continue;}
  for(const person of candidates.sort(byDistance(deposit))){
   const issue=clayIssue(g,person.id,deposit.id);
   if(issue){reason=issue;continue;}
   return {deposit,person,action:'Dig clay',issue:null};
  }
  if(!candidates.length&&!batch&&g.state.units.some(u=>u.team===0&&u.hp>0&&u.type==='worker'&&!u.jobLock&&!u.militia&&!u.prisoner&&!isDependent(g,u)&&!onGuardDuty(g,u)&&g.workBoard.connected(g,u.x,u.z,deposit.x,deposit.z))){
   return {deposit,action:'Queue clay',issue:'Everyone is busy. A worker will go when available.'};
  }
 }
 return {issue:reason??'No available adult. Current assignments are protected.'};
}

export function requestClay(g:Game,depositId:number){
 const plan=planClay(g,g.state.clay?.deposits.filter(d=>d.id===depositId)??[]);
 if(!plan.action||!plan.deposit)return {accepted:false,reason:plan.issue??'This bank is unavailable.'};
 if(!plan.person){
  plan.deposit.retryAt=g.state.time+1;
  return {accepted:true,reason:'Clay queued. A worker will go when available.'};
 }
 const accepted=beginClayGather(g,plan.person.id,depositId);
 return {accepted,reason:accepted?personName(plan.person)+' will bring home '+POTTERY_RULES.clayBatch+' clay.':g.state.banner||'The bank is no longer available.'};
}
export function clayAI(g:Game,u:Unit,dt:number){const w=u.clayWork;if(!w||w.paused)return false;const s=clayState(g),d=s.deposits.find(d=>d.id===w.depositId);u.order='hold';if(w.phase!=='returning'&&clayGroundFrozen(g)){u.workReason=CLAY_FROZEN_REASON;w.paused=true;u.order='idle';return false;}if(w.phase==='returning'){const drops=supplyDrops(g,u.team).map(drop=>({drop,p:supplyApproach(g,u,drop)})).filter(v=>v.p).sort((a,b)=>Math.hypot(a.drop.x-u.x,a.drop.z-u.z)-Math.hypot(b.drop.x-u.x,b.drop.z-u.z)),dest=drops[0];if(!dest?.p){u.workReason='No reachable cache for the carried clay';return true;}u.tx=dest.p.x;u.tz=dest.p.z;u.workReason=`Carrying ${w.loaded} actual clay to storage`;if(!supplyReached(g,u,dest.drop,dest.p))g.steer(u,dt);else if(deliverProductionCargo(g,u)){s.metrics.delivered+=w.loaded;u.clayWork=undefined;u.workReason='Clay delivered';}return true;}
 if(!d||d.remaining<POTTERY_RULES.clayBatch){u.workReason='Surveyed clay bank exhausted or unavailable';w.paused=true;return true;}u.tx=d.x;u.tz=d.z;if(w.phase==='outbound'){const near=reached(u,d,1.8,g.state.time);if(near==='blocked'){u.workReason='No way to the clay bank';w.paused=true;u.order='idle';return false;}if(near==='going'){u.workReason='Walking to the surveyed clay bank';g.steer(u,dt);return true;}}w.phase='digging';w.progress=Math.min(POTTERY_RULES.digSeconds,w.progress+dt);u.workReason=`Digging finite clay · ${Math.floor(w.progress/POTTERY_RULES.digSeconds*100)}%`;if(w.progress>=POTTERY_RULES.digSeconds){d.remaining-=POTTERY_RULES.clayBatch;w.loaded=POTTERY_RULES.clayBatch;s.metrics.extracted+=w.loaded;u.itemCargo={clay:w.loaded};w.phase='returning';g.invalidateRoute(u);}return true;}
export function tickClay(g:Game){const s=g.state.clay;if(!s)return;trimOrigins(g.state.tribes);
 // A waiting request holds neither stock nor a person. Revalidate the chosen
 // bank once per game second, including after loading a saved village.
 const due=s.deposits.find(d=>d.retryAt!==undefined&&d.retryAt<=g.state.time);
 if(due){
  delete due.retryAt;
  if(clayGroundFrozen(g))due.retryAt=g.state.time+1;
  else requestClay(g,due.id);
 }
 for(const u of g.state.units){if(u.hp<=0&&u.waterVessel){s.metrics.vesselsBroken++;u.waterVessel=undefined;}if(u.hp<=0&&u.clayWork){s.metrics.lost+=u.clayWork.loaded;u.clayWork=undefined;}}}
export function equipWaterVessel(g:Game,id:number){const u=g.state.units.find(u=>u.id===id&&u.team===0&&u.hp>0&&!u.prisoner);if(!u||!supplyDrops(g,0).some(d=>{const p=supplyApproach(g,u,d);return p&&supplyReached(g,u,d,p);})){g.banner('Bring this resident to the cache to collect a fired water vessel',4);return false;}const t=g.tribe(0);if(u.waterVessel){g.banner('This resident already owns a serviceable water vessel',4);return false;}if((t.items?.pottery||0)<1){g.banner('Fire and deliver a pottery vessel first',4);return false;}t.items!.pottery!--;const origin=t.potteryOrigins?.find(o=>o.count>0);if(origin)origin.count--;u.waterVessel={version:1,id:g.id(),tripsRemaining:POTTERY_RULES.jarTrips+(origin?.origin.style.endsWith("masterwork")?5:origin?.origin.style.endsWith("fine")?2:0),...(origin?{origin:origin.origin}:{})};clayState(g).metrics.vesselsEquipped++;return true;}
export function waterVesselCapacity(u:Unit,base:number){return u.waterVessel?POTTERY_RULES.jarLiters:base;}
export function wearWaterVessel(g:Game,u:Unit){if(!u.waterVessel)return;if(--u.waterVessel.tripsRemaining<=0){u.waterVessel=undefined;clayState(g).metrics.vesselsBroken++;}}
export function validPotteryOrigin(v:unknown):v is PotteryOrigin{const o=v as PotteryOrigin;return!!o&&o.version===1&&Number.isSafeInteger(o.team)&&o.team>=0&&o.team<32&&Number.isSafeInteger(o.site)&&o.site>0&&typeof o.style==='string'&&o.style.length>0&&o.style.length<120;}
/** An identified jar has exactly one unit holder. Reference IDs (origin sites,
 * captains, project actors) are not assets, and wild-craft uses its own local id namespace. */
function validWaterVesselIds(s:GameState){
 const jars=s.units.filter(u=>u.waterVessel?.id!==undefined);
 if(!jars.length)return true;
 const ids=new Set<number>();
 for(const u of jars){const id=u.waterVessel!.id!;if(!Number.isSafeInteger(id)||id<=0||id>=s.nextId||ids.has(id))return false;ids.add(id);}
 const collections=[s.units,s.buildings,s.trees,s.stones,s.forage,s.fish,s.copper,s.iron,s.wildlife,
  s.livestock||[],s.boats||[],s.production?.projects||[],s.clay?.deposits||[],s.fibre?.patches||[],
  s.armor?.assets||[],s.methodRecords?.records||[],s.siegeRams?.assets||[],s.farmToolCargo?.tools||[],
  s.droppedWeaponCargo||[],s.droppedCargo?.parcels||[],s.haulageProjects||[],s.cartUpgradeRequests||[]];
 for(const collection of collections)for(const asset of collection)if(ids.has(asset.id))return false;
 for(const u of s.units)for(const asset of [u.packAnimal,u.cartIdentity,u.draftCart])if(asset&&ids.has(asset.id))return false;
 for(const loose of s.looseDraftCarts||[])if(ids.has(loose.cart.id))return false;
 return true;
}
/** Pots leave the stores by many doors (fountains, trades, breakage). Where they were made is only a note about pots still held: it never outlives them, and never stops a village being saved. */
export function trimOrigins(tribes:readonly (Record<string,any>|null|undefined)[]){
 for(const t of tribes)if(t)for(const[note,item]of[['potteryOrigins','pottery'],['basketOrigins','basket']]as const){const l=t[note];if(!Array.isArray(l))continue;
  let over=l.reduce((n:number,o:any)=>n+(Number(o?.count)||0),0)-Math.max(0,Math.floor(Number(t.items?.[item])||0));
  for(let i=l.length-1;i>=0&&over>0;i--){const take=Math.min(over,Number(l[i]?.count)||0);l[i].count-=take;over-=take;}}
}
export function validClayState(s:GameState){if(!validWaterVesselIds(s))return false;const v=s.clay;const number=(n:unknown,max=1e9)=>typeof n==='number'&&Number.isFinite(n)&&n>=0&&n<=max;if(v&&(v.version!==1||!Array.isArray(v.deposits)||v.deposits.length>POTTERY_RULES.maximumDeposits||!v.metrics||!['extracted','delivered','lost','vesselsEquipped','vesselsBroken'].every(k=>number(v.metrics[k as keyof typeof v.metrics]))))return false;const ids=new Set<number>();for(const d of v?.deposits||[]){if(d.retryAt!==undefined&&(!number(d.retryAt)||d.retryAt>s.time+2||(!Array.isArray(d.surveyedBy)||!d.surveyedBy.includes(0)))||!Number.isSafeInteger(d.id)||d.id<=0||d.id>=s.nextId||ids.has(d.id)||![d.x,d.z,d.sourceX,d.sourceZ].every(n=>Number.isFinite(n)&&Math.abs(n)<=2048)||!Number.isSafeInteger(d.initial)||d.initial<POTTERY_RULES.depositCapacityMin||d.initial>POTTERY_RULES.depositCapacityMax||!Number.isSafeInteger(d.remaining)||!number(d.remaining,d.initial)||!Array.isArray(d.surveyedBy)||d.surveyedBy.length>32||d.surveyedBy.some(t=>!s.tribes[t]))return false;ids.add(d.id);}const reserved=new Set<number>();for(const u of s.units){const w=u.clayWork;if(w){if(!v||!ids.has(w.depositId)||!v.deposits.find(d=>d.id===w.depositId)!.surveyedBy.includes(u.team)&&!handedOver(s,u,'residentIds')||reserved.has(w.depositId)||!['outbound','digging','returning'].includes(w.phase)||!number(w.progress,POTTERY_RULES.digSeconds)||!number(w.loaded,POTTERY_RULES.clayBatch)||w.paused!==undefined&&typeof w.paused!=='boolean'||(w.phase==='returning'?w.loaded!==POTTERY_RULES.clayBatch||(u.itemCargo?.clay||0)!==w.loaded:w.loaded!==0))return false;reserved.add(w.depositId);}if(u.waterVessel&&(u.waterVessel.version!==1||!Number.isInteger(u.waterVessel.tripsRemaining)||u.waterVessel.tripsRemaining<1||u.waterVessel.tripsRemaining>POTTERY_RULES.jarTrips+(u.waterVessel.origin?.style.endsWith("masterwork")?5:u.waterVessel.origin?.style.endsWith("fine")?2:0)||u.waterVessel.origin!==undefined&&!validPotteryOrigin(u.waterVessel.origin)))return false;}
 for(const t of s.tribes)if(t.potteryOrigins!==undefined&&(!Array.isArray(t.potteryOrigins)||t.potteryOrigins.length>4096||t.potteryOrigins.some(o=>!validPotteryOrigin(o.origin)||!Number.isSafeInteger(o.count)||!number(o.count,1e12))||t.potteryOrigins.reduce((n,o)=>n+o.count,0)>(t.items?.pottery||0)))return false;return true;}

import{dryingConditions,type DryingExposure}from'./foodPreservation';import type{Building}from'./types';
export function advanceClayDrying(g:Game,b:Building,e:DryingExposure,dt:number,required:number){const c=dryingConditions(g,b),wet=c.wet&&b.type!=='potter';e.elapsedSeconds+=dt;e.temperatureCelsius=c.temperature;e.humidity=c.humidity;e.lastRate=wet||c.frozen?0:c.rate||(b.type==='potter'&&!c.frozen ? .25 : 0);if(wet){e.wetSeconds+=dt;e.drySeconds=Math.max(0,e.drySeconds-dt*.5);}else e.drySeconds=Math.min(required,e.drySeconds+dt*e.lastRate);e.moisture=Math.max(0,1-e.drySeconds/required);return{ready:e.drySeconds>=required,lost:e.wetSeconds>=POTTERY_RULES.wetDamageSeconds,reason:wet?'Rain is rewetting exposed greenware':c.frozen?'Freezing pauses clay drying':`Greenware drying · ${Math.round((1-e.moisture)*100)}% dry`,rate:e.lastRate};}
