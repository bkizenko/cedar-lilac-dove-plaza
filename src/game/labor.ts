import type {Game} from './sim';
import {reservedVoyager} from './playerSeaVoyages';
import type {GameState,Unit} from './types';
import {isDependent} from './settlement';
import {invalidateFoodGuard} from './foodGuard';
import {availableToPlanner} from './workCommitments';
import {activeBenchJob,waitingCrafters} from './crafting';
import {workerAuto} from './settlements/localPolicy';
import {onGuardDuty} from './guardDuty';

/** Release old reservations as a group before anyone claims the new work. */
export function applyLaborPriority(g:Game,policy:NonNullable<GameState['laborPolicy']>){
  const waiting=g.state.laborPolicy!==policy?waitingCrafters(g,0):undefined;
  g.state.laborPolicy=policy;
  invalidateFoodGuard(g);
  if(policy==='trade')for(const route of g.state.routes)if(!route.paused)route.t=Math.min(route.t,1);
  const available:Unit[]=[];
  for(const u of g.state.units){
    if(u.team!==0||u.hp<=0||u.prisoner||isDependent(g,u)||reservedVoyager(g,u.id))continue;
    if(u.emergency){
      // The alarm holds the civilian job while this person is armed.
      // Respect an individual order just as we do for a worker at peace.
      if(!u.emergency.jobLock){u.emergency.job=null;u.emergency.resume=undefined;}
      continue;
    }
    if((u.type!=='worker'&&!(policy==='food'&&u.militia))||u.boat||onGuardDuty(g,u)||u.order==='attack'||u.order==='attackmove')continue;
    // Paid active projects and dispatched shipments keep their commitments.
    // Paused projects are stored progress, not a reason to exclude a worker.
    if(u.productionProjectId!==undefined&&g.state.production?.projects.some(p=>p.id===u.productionProjectId&&p.actorId===u.id&&!['paused','stored','complete','lost'].includes(p.phase)))continue;
    if(u.siegeRamId!==undefined||u.waterWork||u.escortId!==undefined||u.buildingRepairId!==undefined||u.practicalHelper&&u.practicalHelper.phase!=='paused'||u.envoy||u.order==='trade'||u.visit||u.foundingJourney||u.studyCrop||u.drill!=null||
      (u.order==='hold'&&(u.tamingWork&&!u.tamingWork.paused||u.husbandryWork&&!u.husbandryWork.paused)))continue;
    // Release only workers waiting for a bench. The normal interrupt below
    // keeps their paid inputs and releases any project reservation.
    const benchJob=activeBenchJob(u);
    if(benchJob&&(!waiting?.has(u)||u.militia||!availableToPlanner(u,benchJob)||
      (policy!=='food'&&!workerAuto(g,u.homeHall))))continue;
    if(u.jobLock)continue;
    if(u.expedition||u.scout||u.scoutProvisions||u.seaExplorationId||u.order==='explore'&&!u.searchJob)continue;
    // A village focus steers new work; avoid interrupting an entire economy
    // and discarding walking time. Explicit player priorities can still
    // redirect idle residents immediately.
    if(u.order==='gather'&&u.node&&policy==='balanced')continue;
    if(u.order==='gather'&&u.node&&policy!=='food'&&((u.id%3)!==0||u.job===policy))continue;
    u.job=null;u.jobLock=false;u.huntOnly=policy==='food'&&!!u.militia;u.searchJob=undefined;u.workCheckAt=0;
    u.blockedTask=undefined;u.retryWorkAt=undefined;u.node=null;u.target=null;u.attackDestination=null;u.pillage=-1;
    if(u.recalled){u.stationOnArrival=false;continue;}
    if(u.expedition)continue;
    g.interruptMission(u);
    u.stationOnArrival=undefined;u.gatherT=0;
    if(policy==='food'&&u.militia)u.huntOnly=true;
    u.order=u.carry>0||Object.values(u.itemCargo||{}).some(n=>(n||0)>0)?'return':'idle';
    if(u.order==='idle')available.push(u);
  }
  g.workBoard.reset();
  for(const u of available)g.workBoard.assign(g,u);
}
