import {assignedField} from './fieldTransit';
import {resumeFieldAfterDefense} from './fieldWork';
import {townDuty} from './townWar';
import {warUnderWay} from './warLead';
import {passiveRaidScout,peacefulVisit} from './defenseVisitors';
import {returnArmedWeapon} from './armingCall';
import {supplyDrops,supplyApproach,supplyReached,reachedSupplyDrop} from './campAnchor';
import type {Game} from './sim';
import type {Building,Unit} from './types';
import {AGE_STAT,UNITS} from './constants';
import {onGuardDuty} from './guardDuty';
import {hasPrisonerGuardDuty} from './prisonerGuardQueries';
import {dismountRider} from './siege/riding';
import {hasActiveRustling} from './rustling';
import {workOf} from './calledUp';
import {underOrder} from './standingOrder';
import {returnGun} from './arms/issueGun';
import {returnPackedArms} from './arms/spoils';
import {isLeaving} from './battleState';

export const MILITIA_STORE_RADIUS=20;
export function militiaStoresReached(g:Game,u:Unit){
 const camp=supplyDrops(g,u.team).find(drop=>drop.kind==='camp');
 const approach=camp?supplyApproach(g,u,camp):null;
 return !!camp&&!!approach&&supplyReached(g,u,camp,approach)||g.state.buildings.some(b=>b.team===u.team&&g.finished(b)&&['townhall','warehouse','barracks'].includes(b.type)&&Math.hypot(u.x-b.x,u.z-b.z)<MILITIA_STORE_RADIUS);
}
function weaponStore(g:Game,u:Unit,b:Building){
 return b.team===u.team&&b.type==='barracks'&&g.finished(b);
}
/** Returning borrowed weapons needs the same physical cache frontage as cargo,
 * rather than the wider neighborhood used to answer an arming call. */
function standDownStore(g:Game,u:Unit){
 return reachedSupplyDrop(g,u,u.team)??g.state.buildings.find(b=>weaponStore(g,u,b)&&!!g.interactionSpot(u,b)&&g.buildingWorkReached(u,b));
}
// A barracks takes weapons only. Ordinary recall and cargo still require a
// supply drop. Recheck ownership and the route in case another site falls.
const barracksReturnReason='Standing down — returning weapons to the barracks';
export function approachFallbackBarracks(g:Game,u:Unit,dt:number){
 if(!u.demobilizing||!u.militia||u.carry>0||(u.waterWork?.liters??0)>0||u.expedition||u.emergency||nearbyThreat(g,u))return false;
 let best:{x:number;z:number}|null=null,distance=Infinity;
 for(const b of g.state.buildings){
  if(!weaponStore(g,u,b))continue;
  const spot=g.interactionSpot(u,b);
  if(!spot)continue;
  const d=Math.hypot(spot.x-u.x,spot.z-u.z);
  if(d<distance){best=spot;distance=d;}
 }
 if(!best)return false;
 u.tx=best.x;u.tz=best.z;
 u.workReason=barracksReturnReason;
 g.steer(u,dt);
 return true;
}
/** A withdrawing raider remains a real resident, and can still fight if attacked. */
export function withdrawingRaider(u: Unit) {
 // An empty-handed lookout carrying a report back to camp is leaving.
 // End automatic village pursuit, while still allowing explicit interception.
 const returningScout=!!u.campReport&&u.homeCamp===u.campReport.campId&&u.order==='move'&&!u.carry&&!u.prisoner;
 return u.team===3 && (returningScout||u.seaRaid?.phase==='retreat') && u.order!=='attack' && u.order!=='attackmove';
}
/** An orderly withdrawal can precede the separate raid retreat phase. */
export function withdrawingFromDefense(u:Unit){
 return withdrawingRaider(u)||isLeaving(u)&&u.order!=='attack'&&u.order!=='attackmove';
}
// A rival's routine workers can be inside the cache radius after the fight.
// Keep treating active attackers and units committed to combat as danger.
function isCivilianBystander(g:Game,u:Unit){
 return u.team!==3&&u.type==='worker'&&!u.militia&&u.order!=='attack'&&u.order!=='attackmove'&&
  !u.emergency?.defending&&!u.assault&&!u.standingGuard&&!onGuardDuty(g,u)&&
  u.pillage<0&&u.massRaidTarget===undefined&&!u.conflictIntent&&u.societyMissionId===undefined;
}
function nearbyThreat(g:Game,u:Unit){
 return g.state.units.find(e=>e.hp>0&&!e.prisoner&&!e.shelterId&&!e.hullRecovery&&e.boat?.phase!=='aboard'&&e.team!==u.team&&
  Math.hypot(e.x-u.x,e.z-u.z)<25&&g.isFoe(u.team,e.team)&&!withdrawingFromDefense(e)&&!passiveRaidScout(e)&&!peacefulVisit(g,e,u.team)&&!isCivilianBystander(g,e));
}
/** In early ages a paid spear recruit retains the worker type, unlike a
 * civilian temporarily armed from stock. Neither paid troops nor explicit
 * watch/patrol/escort assignments are surplus civilian labour. */
export function protectedStandingService(g:Game,u:Unit){
 return !u.disbanding&&(!!u.standingGuard||onGuardDuty(g,u)||u.type==='worker'&&u.militia&&u.range===UNITS.spearman.range);
}
/** Shared by alarm expiry and campaign completion; keep the player's actual
 * ongoing missions and an already-armed manual hunter, but return a borrowed
 * weapon taken by an ordinary hunter during an emergency. */
export function canReturnAfterDefense(g:Game,u:Unit){
 return u.host===undefined&&u.hp>0&&u.militia&&!u.prisoner&&!protectedStandingService(g,u)&&!hasActiveRustling(g,u)&&!u.conflictIntent&&u.pillage<0&&u.massRaidTarget===undefined&&
  !u.visit&&!u.trade&&!u.envoy&&!u.scout&&!u.expedition&&!u.foundingJourney&&!u.tributeJourney&&!u.boat&&u.escortId===undefined&&
  (!u.huntOnly||!!u.demobilizing||!!u.emergency?.autoArmed||!!u.autoDefenseHunt)&&!hasPrisonerGuardDuty(g,u.id);
}
// The load can start home a turn before campaign demobilization runs.
function loadedCampaignReturn(g:Game,u:Unit){
 if(!u.returnAfterCombat||u.emergency||u.order!=='return'||u.carry<=0||u.townGoal||underOrder(u))return false;
 const war=warUnderWay(g.state,u.team);
 return !war||war.phase!=='marching'&&war.phase!=='siege'||!war.armyIds.includes(u.id);
}
// A loan changes a civilian's unit type until the physical handoff.
export function hasCivilianReturn(g:Game,u:Unit){
 return !!(u.demobilizing||u.emergency?.autoArmed||loadedCampaignReturn(g,u))&&canReturnAfterDefense(g,u);
}
export function prepareCivilianReturn(g:Game,u:Unit){
 if(!hasCivilianReturn(g,u))return false;
 // Consume the old campaign assignment before applying the newer work order.
 if(!u.demobilizing&&!u.emergency)queueStandDown(g,u);
 return true;
}
export function civilianWorkEligible(g:Game,u:Unit){
 return u.host===undefined&&(u.type==='worker' ? !u.militia||!protectedStandingService(g,u) : hasCivilianReturn(g,u));
}
/** What a soldier carries goes back to the stores: a weapon, or the metal of a kit the stores do not keep whole; a rider's horse is led off. */
function returnKit(g:Game,u:Unit){
 const heavy=!['worker','spearman','archer','swordsman'].includes(u.type);
 if(returnGun(g,u)){}else if(heavy){const d=UNITS[u.type],t=g.tribe(u.team);t.iron+=d.iron||0;t.copper+=d.copper||0;if(u.type==='cavalry'&&g.state.siege)dismountRider(g,u.id);}else returnArmedWeapon(g,u);
 if(!u.disbanding)return;
 const d=UNITS.worker,max=Math.round(d.hp*AGE_STAT[g.tribe(u.team).age]);if(u.maxHp>max){u.hp=Math.max(1,Math.round(max*u.hp/u.maxHp));u.maxHp=max;}u.speed=d.speed;u.r=d.r;delete u.disbanding;
}
export const finishStandDown=(g:Game,u:Unit)=>finish(g,u);
function finish(g:Game,u:Unit){
 if(!u.militia)return false;
 if(u.carry>0||(u.waterWork?.liters??0)>0||u.expedition){
  g.observeDefenseWait?.(u,'cargo');return false;
 }
 const store=standDownStore(g,u);
 if(!store){g.observeDefenseWait?.(u,'approach');return false;}
 if(u.emergency){g.observeDefenseWait?.(u,'alarm',store);return false;}
 const foe=nearbyThreat(g,u);
 if(foe){g.observeDefenseWait?.(u,'danger',store,foe);return false;}
 const field=assignedField(u);
 const observed=g.observeDefenseKit?.('return',u,store);
 // Weapon return leaves workshop goods with the maker. The cache can
 // change hands or become unreachable before the next production update.
 if(u.productionProjectId!==undefined){
  const batch=g.state.production?.projects.find(p=>p.id===u.productionProjectId&&p.actorId===u.id&&p.team===u.team);
  if(batch&&(batch.phase==='returning'||batch.phase==='paused'&&batch.resumePhase==='returning'))batch.requiresSupplyDelivery=true;
 }
 returnKit(g,u);
 returnPackedArms(g,u);
 delete u.sidearmRounds;
 delete u.make;delete u.horse;
 const loaded=Object.values(u.itemCargo??{}).some(amount=>(amount??0)>0),d=UNITS.worker;
 Object.assign(u,{type:'worker',militia:false,range:d.range,dmg:d.dmg,rof:d.rof,order:loaded?'return':'idle',target:null,node:null,pillage:-1});
 u.demobilizing=undefined;u.recalled=undefined;u.stationOnArrival=undefined;u.caravanArmed=undefined;u.escortId=undefined;u.attackDestination=null;
 u.workCheckAt=0;u.workReason=loaded?'Stood down — keeping carried materials for delivery':'Stood down — returning to village work';g.workBoard.reset();
 resumeFieldAfterDefense(g,u,field);
 observed?.();
 return true;
}
export function standDownMilitia(g:Game,team=0){
 let ready=0,returning=0,guarding=0;
 for(const u of g.state.units){
  if(u.team!==team||!u.militia||u.hp<=0)continue;
  if(u.prisoner||protectedStandingService(g,u)||u.conflictIntent==='occupy'||u.conflictIntent==='capture'||u.escortId!==undefined||hasPrisonerGuardDuty(g,u.id)){guarding++;continue;}
  // Cancel explicit missions once, retaining carried cargo and paid projects.
  queueStandDown(g,u);
  if(finish(g,u))ready++;else returning++;
 }
 if(team===0)g.banner(ready+returning?`${ready} back at work; ${returning} returning to stand down. Weapons and carried supplies are kept.`:guarding?'Standing troops, guards and committed escorts keep their duty.':'No armed civilian militia to stand down.',5);
}
export function queueStandDown(g:Game,u:Unit,preserveWork=false){
 // A campaign can end before the alarm timer expires. Capture the original
 // civilian assignment before interruptMission clears the emergency and food role.
 const field=preserveWork?assignedField(u):null;
 const temporaryHunt=!!u.autoDefenseHunt;
 const job=preserveWork&&!temporaryHunt?(u.emergency?u.emergency.job:u.job):null;
 const lock=preserveWork&&!temporaryHunt?(u.emergency?u.emergency.jobLock:u.jobLock):false;
 const hunt=preserveWork&&!temporaryHunt&&job==='food'&&u.huntOnly;
 const food=preserveWork&&!temporaryHunt&&job==='food'&&!hunt&&u.foodRole;
 // Mission cleanup normally pauses a construction queue for a new command.
 // Automatic stand-down is part of the alarm, not a replacement command.
 const resumeBuilding=preserveWork&&u.constructionQueue&&!u.constructionQueue.paused;
 g.interruptMission(u,preserveWork?'defense-return':undefined);delete u.called;
 if(resumeBuilding&&u.constructionQueue)delete u.constructionQueue.paused;
 u.demobilizing=!!u.militia;u.recalled=true;u.stationOnArrival=!u.militia;
 u.target=null;u.node=field;u.pillage=-1;u.attackDestination=null;u.job=job;u.jobLock=lock;u.huntOnly=hunt;u.foodRole=food||undefined;u.order='move';
 u.workReason='Combat finished — returning with supplies to resume work';
}
function finishCampaignDuty(g:Game,u:Unit){
 // The paid work interrupted by a voluntary march stays paused. Restore the
 // recalled civilian's assignment only, before any newer work order arrives.
 const work=u.militia&&!protectedStandingService(g,u)?workOf(u):undefined;
 queueStandDown(g,u);
 if(work){u.job=work.job;u.jobLock=work.jobLock;u.foodRole=work.foodRole;}
}
/** Runs after emergency defense: retain weapons until immediate danger passes. */
export function demobilizationAI(g:Game,u:Unit,dt:number){
 // A host on campaign is sent home by its commander when the war ends, not by losing sight of the next building.
 const war=u.returnAfterCombat?warUnderWay(g.state,u.team):undefined,serving=!!war&&(war.phase==='marching'||war.phase==='siege')&&war.armyIds.includes(u.id);
 if(u.returnAfterCombat&&(u.escortId!==undefined||hasPrisonerGuardDuty(g,u.id)))return false;
 if(u.townGoal&&u.returnAfterCombat&&!u.emergency){
  const duty=townDuty(g,u,dt);if(duty!=='done')return duty==='busy';
  if(!serving||u.townGoal!=='conquer')finishCampaignDuty(g,u); // raiders and slavers are finished when their work is
  else{ // the town has yielded: stand at its hall until it is taken in hand
   const hall=g.state.buildings.find(b=>b.id===war!.hallId&&b.hp>0);
   if(hall&&(u.order==='idle'||u.order==='hold')){const far=Math.hypot(u.x-hall.x,u.z-hall.z)>12;u.order=far?'move':'hold';if(far){u.tx=hall.x+(u.id%5-2)*2;u.tz=hall.z+hall.d/2+2+u.id%3*2;u.stationOnArrival=true;u.workReason='Holding the town';}}
  }
 }
 if(u.returnAfterCombat&&!u.emergency&&u.pillage>=0&&!g.nextPillage(u)){
  // The raiders stay until the raided people are beaten or the player orders them away; any new order clears `pillage`.
  const foe=g.raidFoeNear(u);
  if(foe){u.target=foe;u.tx=foe.x;u.tz=foe.z;u.order='attack';u.workReason='Raiding — fighting on until the village is beaten or you call us back';return false;}
 }
 if(u.returnAfterCombat&&!u.emergency&&!serving&&(u.pillage<0||!g.nextPillage(u)))finishCampaignDuty(g,u);
 // Finish the escape leg first. A renewed village alarm or another active
 // wildlife charge can still keep this hunter from heading back to the store.
 if(u.wildlifeStandDown&&!u.emergency&&(u.order!=='move'||u.stuckT>15)&&canReturnAfterDefense(g,u)&&
  !Object.values(g.state.megafauna?.charges??{}).some(char=>char.t===u.id&&char.until>g.state.time)){
  queueStandDown(g,u,true);
 }
 if(!u.demobilizing)return false;
 // An alarm may have expired after the custody update was skipped this tick.
 if(hasPrisonerGuardDuty(g,u.id))return true;
 if(protectedStandingService(g,u)){u.demobilizing=undefined;u.recalled=undefined;u.stationOnArrival=undefined;u.order='idle';return false;}
 if(!u.militia){u.demobilizing=undefined;u.stationOnArrival=false;return false;}
 if(finish(g,u))return false;
 u.recalled=true;u.stationOnArrival=false;g.workerAI(u,dt);
 if(finish(g,u))return true;
 if(u.workReason!==barracksReturnReason&&!u.workReason?.includes('no reachable')&&!u.workReason?.includes('cache full'))u.workReason='Standing down — bringing supplies and weapons home';
 return true;
}
