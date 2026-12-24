import type {Game} from '../sim';
import {INCENTIVE_LIMITS,type VolunteerParty} from './incentivesState';
import {canBuildHall,manualSettlerEligible,hallRequirements} from './foundingCard';
import {closeParty,formSurvey,pioneerSite,sendVolunteers,volunteerSiteIssue} from './volunteers';
import {surveyTarget} from './scoutRoute';
import {expeditionAlert,recallExplorer} from '../journeys';
import {orderExploration,startExploration,explorationOrderIssue} from '../explorationOrders';
import {availableToPlanner} from '../workCommitments';
import {isDependent,reserveSeconds} from '../settlement';
import {personName} from '../people';
import {hearthLedger} from './hearthCap';

const current=(g:Game)=>g.state.settlements?.parties?.find(p=>p.survey);
const scoutOf=(g:Game,p:VolunteerParty)=>g.state.units.find(u=>u.id===p.scoutId&&p.members.includes(u.id)&&u.team===0&&u.hp>0&&!u.prisoner);
const stopScout=(g:Game,p:VolunteerParty)=>{
 const u=scoutOf(g,p);
 if(!u)return;
 if(u.expedition&&u.order==='explore'&&!u.goatSearchPen)recallExplorer(g,u);
 else if(u.exploreAfterDelivery&&u.goatSearchPen===undefined)delete u.exploreAfterDelivery;
};
function finish(g:Game,p:VolunteerParty,reason:string){
 stopScout(g,p);closeParty(g,p);
 g.banner(reason,7);
}
export function recallSettlers(g:Game,partyId?:number){
 const p=partyId===undefined?current(g):g.state.settlements?.parties?.find(p=>p.survey&&p.id===partyId);
 if(!p)return {accepted:false,reason:'No survey in progress.'};
 const reason='Survey cancelled. No hall was charged.';
 finish(g,p,reason);return {accepted:true,reason};
}

export function sendSettlers(g:Game){
 const s=g.state,st=s.settlements;
 const no=(reason:string)=>({accepted:false,reason});
 if(!st||s.ended||s.founding||!hearthLedger(g).length)return no('Raise the first hall before sending settlers.');
 const active=(st.parties??[]).filter(p=>p.approved).length+s.buildings.filter(b=>b.type==='townhall'&&b.team===0&&b.hp>0&&!g.finished(b)).length;
 const adults=s.units.filter(u=>u.team===0&&u.hp>0&&u.type==='worker'&&!u.prisoner&&!isDependent(g,u)).length;
 if(active>=Math.min(INCENTIVE_LIMITS.parties,Math.max(1,Math.floor(adults/8))))return no('All available founding crews are occupied.');
 const gate=hallRequirements(g).issue;if(gate)return no(gate);
 const party=formSurvey(g);
 if(!party)return no('No adult can travel.');
 advanceSurvey(g,party);
 return {accepted:true,reason:party.waitingFor??s.banner??'Survey started.'};
}

/** A scout from the party checks real ground and carries real provisions.
 * The families follow once the site is known. Their home keeps the children
 * and the building materials until the ordinary founding order succeeds. */
export function advanceSurvey(g:Game,p:VolunteerParty){
 const s=g.state;if(!p.survey||s.time<(p.retryAt??0))return;
 p.retryAt=s.time+12;
 const home=s.buildings.find(b=>b.id===p.hall&&b.team===0&&b.hp>0&&b.type==='townhall');
 const adults=s.units.filter(u=>p.members.includes(u.id)&&u.team===0&&u.hp>0&&!u.prisoner&&u.type==='worker'&&!isDependent(g,u));
 const minimum=p.direct?1:2,eligible=p.direct?manualSettlerEligible:canBuildHall;
 if(!home||adults.length<minimum){finish(g,p,'Survey ended. The founding families can no longer travel.');return;}
 const scout=scoutOf(g,p);
 if(scout?.expedition&&!scout.expedition.returning&&scout.order==='explore'){
  const alert=expeditionAlert(g,scout);
  if(alert&&alert!=='food would not get them home')recallExplorer(g,scout);
 }
 if(scout?.expedition?.returning){p.waitingFor=personName(scout)+' is coming home to resupply.';return;}
 if(scout?.exploreAfterDelivery){p.waitingFor=personName(scout)+' is packing food.';return;}
 if(scout&&!scout.expedition)delete p.scoutId;
 const shortFood=reserveSeconds(g,0)<240;
 if(p.site&&volunteerSiteIssue(g,p.hall,p.site))delete p.site;
 if(!p.site&&(!scout?.expedition||Math.hypot(scout.x-home.x,scout.z-home.z)>=180)){
  const choice=pioneerSite(g,home);
  if(choice){
   p.site={x:choice.x,z:choice.z};p.reason=choice.name+' · '+choice.where+' · '+choice.why;
  }
 }
 if(p.site){
  stopScout(g,p);
  if(scout?.expedition||adults.filter(u=>eligible(g,u)).length<minimum){
   p.waitingFor=p.reason+' · Regrouping before departure.';return;
  }
  const result=sendVolunteers(g,p,p.approved??'town');
  if(result.found?.ok)g.banner('New town · '+p.reason,9);
  return;
 }
 if(scout?.expedition&&scout.order==='explore'){
  p.waitingFor=personName(scout)+' · '+Math.round(Math.hypot(scout.x-home.x,scout.z-home.z))+' m from home · looking for water, fertile ground, food and timber.'+(shortFood?' Low provisions: foraging on the trail.':'');return;
 }
 if((p.attempts??0)>=5){finish(g,p,'No suitable town site found. The families stay home.');return;}
 const next=adults.find(u=>!u.foodRole&&!u.haulage&&canBuildHall(g,u)&&availableToPlanner(u))??(p.direct?adults.find(u=>manualSettlerEligible(g,u)&&!explorationOrderIssue(g,u)):undefined);
 if(!next){p.waitingFor='Settlers are finishing their current work.';return;}
 p.scoutId=next.id;
 const target=surveyTarget(g,next);
 if(!target){finish(g,p,'No reachable frontier with room, food, timber and water. No hall was charged.');return;}
 const issue=p.direct?(explorationOrderIssue(g,next)??startExploration(g,next,target)):orderExploration(g,next,target);
 if(issue){delete p.scoutId;p.waitingFor=issue;return;}
 if(p.direct){next.jobLock=false;next.huntOnly=false;next.job=null;delete next.nextManualJob;}
 p.attempts=(p.attempts??0)+1;
 p.waitingFor=personName(next)+' is scouting beyond the settled land.'+(shortFood?' Low provisions: higher risk; they will forage.':'');
 next.workReason=p.waitingFor;
}
