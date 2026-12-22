import type {Game} from '../sim';
import type {Building} from '../types';
import {orderConstruction} from '../construction';
import {isDependent} from '../settlement';
import {canBuildHall} from './foundingCard';
import {releaseConstructionWorker} from '../constructionOwnership';
import {setHallCharter} from './daughter';
import {dispatchFounders} from './foundingCard';
import {settlerCrew} from './volunteers';
import {hasTaskCommitment} from '../workCommitments';
import {onGuardDuty} from '../guardDuty';
import {resumeConstructionQueue} from '../constructionQueue';
import {localAuto} from './localPolicy';
import {findCrossing} from '../crossings';
import {pendingSitePreparation} from '../sitePreparation';

/** A second hall drawn with Build has already paid or reserved its one bill.
 * A census retry preserves the founding household rather than repeatedly recruiting. */
export function startManualHall(g:Game,b:Building){
 b.settlerOrigin=0;
 if(g.state.settlements)setHallCharter(g,b.id,'town');
 if(!settleManualHall(g,b))g.banner('Hall marked · Settlers will set out when two can travel and two can stay home.',7);
}

/** Retry from the existing community census if everyone was busy at placement. */
export function settleManualHall(g:Game,b:Building){
 if(b.settlerOrigin===undefined||b.team!==0||b.hp<=0||b.planPaused||b.sitePreparation?.paused)return false;
 const residents=g.state.units.filter(u=>u.hp>0&&u.team===0&&!u.prisoner&&u.homeHall===b.id);
 if(residents.some(u=>u.type==='worker'&&!isDependent(g,u))){
  if(residents.some(u=>u.buildOrder===b.id||u.sitePreparationId===b.id||u.constructionQueue?.sites.includes(b.id)&&!u.constructionQueue.paused))return true;
  // A food/other interrupt pauses each founder's queue, even though the
  // hall itself remains active. Resume only idle founding residents and
  // only for the hall they already agreed to build; preserve active orders.
  const stranded=localAuto(g,b.id)?residents.filter(u=>u.type==='worker'&&!isDependent(g,u)&&!u.standingGuard&&!u.militia&&!u.prisoner&&!u.emergency&&!u.selected&&!u.jobLock&&!u.stationOnArrival&&!u.resting&&!u.shelterId&&!u.target&&!u.huntOnly&&!u.expedition&&!u.scout&&!u.foundingJourney&&!u.trade&&!u.visit&&!u.envoy&&!u.tributeJourney&&!onGuardDuty(g,u)&&!hasTaskCommitment(u)&&!Object.values(u.itemCargo??{}).some(Boolean)&&['idle','hold','gather','return'].includes(u.order)&&u.constructionQueue?.paused&&u.constructionQueue.sites.includes(b.id)&&!!g.interactionSpot(u,b)):[];
  if(stranded.length){
   for(const u of stranded.slice(0,3)){resumeConstructionQueue(g,u);u.jobLock=false;}
   const crew=stranded.slice(0,3);
   const accepted=orderConstruction(g,b,crew);
   // Initiating clearing interrupts the old mission and can pause the queue again.
   for(const u of crew)if(u.constructionQueue?.sites.includes(b.id)&&!u.emergency)resumeConstructionQueue(g,u);
   return accepted;
  }
  const locals=residents.filter(u=>canBuildHall(g,u)&&!!g.interactionSpot(u,b));
  if(locals.length)return orderConstruction(g,b,locals.slice(0,3));
  // A household already on the road or finishing a delivery is still the
  // founding crew. Never empty the parent town by recruiting replacements.
  return false;
 }
 const crew=settlerCrew(g,b);
 if(!crew){
  // A bridge washed away after placement can leave a paid hall cut off.
  // Try a genuine crossing from an existing nearby hall or adult worker.
  // Keep the hall and its materials until a physical route exists.
  if(!pendingSitePreparation(b)&&g.state.autoWorkEnabled!==false&&!g.state.buildings.some(x=>x.team===0&&x.hp>0&&!g.finished(x)&&x.type==='bridge'&&Math.hypot(x.x-b.x,x.z-b.z)<180)){
   const from=g.state.units.filter(u=>u.team===0&&u.hp>0&&u.type==='worker'&&!u.prisoner&&!isDependent(g,u)&&Math.hypot(u.x-b.x,u.z-b.z)<180)
    .sort((a,c)=>Math.hypot(a.x-b.x,a.z-b.z)-Math.hypot(c.x-b.x,c.z-b.z)).slice(0,6);
   for(const u of from){const spot=findCrossing(g,u,b,0);if(spot&&g.placeBuilding('bridge',spot.x,spot.z,0))break;}
  }
  return false;
 }
 b.settlerOrigin=crew.hall.id;
 dispatchFounders(g,b,crew.members,crew.builders);
 if(g.finished(b))delete b.settlerOrigin;
 return true;
}

/** Undo, cancelled plans and abandoned clearings return these families to
 * their own hall. Leave cargo and newer player orders alone. */
export function cancelManualHall(g:Game,b:Building){
 if(b.type!=='townhall'||g.finished(b))return;
 const halls=g.state.buildings.filter(h=>h!==b&&h.team===0&&h.type==='townhall'&&g.finished(h));
 const home=halls.find(h=>h.id===b.settlerOrigin)??halls.sort((a,c)=>Math.hypot(a.x-b.x,a.z-b.z)-Math.hypot(c.x-b.x,c.z-b.z))[0];
 delete b.settlerOrigin;
 const st=g.state.settlements;
 if(st){
  st.halls=st.halls.filter(h=>h.hall!==b.id);
  if(st.nextReviewIndex>=st.halls.length)st.nextReviewIndex=0;
 }
 for(const u of g.state.units){
  if(u.team!==0)continue;
  if(u.homeHall===b.id){
   u.homeHall=home?.id;
   if(u.order==='move'&&!u.stationOnArrival&&u.workReason==='Founding a new hearth'){
    u.order='idle';u.workReason=undefined;g.invalidateRoute(u);
   }
  }
  if(u.constructionQueue?.sites.includes(b.id)){
   u.constructionQueue.sites=u.constructionQueue.sites.filter(id=>id!==b.id);
   if(!u.constructionQueue.sites.length)delete u.constructionQueue;
  }
  if(u.buildOrder!==b.id)continue;
  releaseConstructionWorker(g,u);delete u.buildOrder;
  if(u.node===b)u.node=null;
  if(u.order==='build'){u.order=u.carry>0?'return':'idle';u.workReason=undefined;g.invalidateRoute(u);}
 }
}
