import {advanceSurvey} from './pioneers';
import type {Game} from '../sim';
import {availableToPlanner} from '../workCommitments';
import {isDependent,reserveSeconds} from '../settlement';
import {orderExploration} from '../explorationOrders';
import {gatherForOrder} from '../batchOrders';
import {hearthLedger} from './hearthCap';
import {answerParty,offerExpansionParty,expansionThreshold,landVolunteers,landWaitSeconds,VOLUNTEER_RULES} from './volunteers';
import {hallRequirements} from './foundingCard';
import {policyFor} from '../realm/policy';

const next=new WeakMap<Game['state'],number>();
const foodBuffer=240;
const openHall=(g:Game)=>g.state.buildings.find(b=>b.team===0&&b.type==='townhall'&&b.hp>0&&!g.finished(b));
const enabled=(g:Game,hall:number)=>!policyFor(g.state.realm,{kind:'village',hallId:hall})?.paused;
export const expansionTarget=(capacity:number)=>Math.max(8,expansionThreshold(capacity));
export function expansionHint(g:Game){
 if(!g.state.settlements)return 'New towns are unavailable in this world.';
 const halls=hearthLedger(g);
 if(!halls.length)return 'Raise the first town hall to expand.';
 const gate=hallRequirements(g).issue;if(gate)return gate;
 const short=reserveSeconds(g,0)<foodBuffer;
 const origins=halls.filter(h=>enabled(g,h.hall)).sort((a,b)=>b.residents/Math.max(1,b.capacity)-a.residents/Math.max(1,a.capacity));
 if(!origins.length)return 'Town work is paused.';
 const request=g.state.settlements.parties?.find(p=>p.motive==='land'&&!p.approved&&p.expiresAt>g.state.time);
 if(request)return 'Land request in Realm → Halls.';
 const warning=short?' · Low provisions, risky travel':'';
 let firstBlock='';
 for(const h of origins){
  const prefix=h.name+' · '+h.residents+' residents · ';
  const target=expansionTarget(h.capacity);
  if(!h.capacity||h.residents<target){
   firstBlock||=prefix+(h.capacity?'expand at '+target:'needs housing');
   continue;
  }
  const wait=landWaitSeconds(g,h);
  if(wait>0){
   firstBlock||=prefix+'families can ask again in '+Math.ceil(wait/60)+' game min';
   continue;
  }
  const free=landVolunteers(g,h.hall).length;
  if(free>=VOLUNTEER_RULES.minAdults)return prefix+'seeking volunteers and open ground'+warning;
  firstBlock||=prefix+free+' of '+VOLUNTEER_RULES.minAdults+' adults free to settle';
 }
 return firstBlock+warning;
}

/** A manual approval keeps its choice even after a focus change. Only expansion can
 * initiate a charter here. Its builders and supplies still use the ordinary orders. */
export function tickExpansion(g:Game,focus:boolean){
 const s=g.state,st=s.settlements;
 if(!st||s.ended||s.placing||s.founding||s.time<(next.get(s)??0))return;
 next.set(s,s.time+12);
 const surveys=st.parties?.filter(p=>p.survey)??[];
 if(surveys.length)advanceSurvey(g,surveys[Math.floor(s.time/12)%surveys.length]);
 const site=openHall(g);
 if(site){
  if(site.plannedCost&&!site.planPaused&&st.halls.some(r=>r.hall===site.id)&&enabled(g,site.id))
   gatherForOrder(g,site.plannedCost.wood??0,site.plannedCost.stone??0,false,true);
  return;
 }
 if(surveys.length)return;
 const pending=st.parties?.find(p=>p.approved);
 if(pending){
  if(pending.site||!enabled(g,pending.hall)||hallRequirements(g).issue)return;
  // Only one scout, never a named settler, carrier, guard or player-directed hand.
  if(s.units.some(u=>u.team===0&&u.hp>0&&(u.order==='explore'||u.expedition||u.scout)))return;
  const scout=s.units.find(u=>u.team===0&&u.hp>0&&u.type==='worker'&&!u.prisoner&&!u.militia&&!u.selected&&!u.foodRole&&
   !isDependent(g,u)&&availableToPlanner(u)&&!st.parties?.some(p=>p.members.includes(u.id)));
  const target=scout&&g.findExploreTarget(scout);
  if(scout&&target&&!orderExploration(g,scout,target))scout.workReason='Scouting ground for a new town';
  return;
 }
 if(!focus||hallRequirements(g).issue)return;
 const waiting=st.parties?.find(p=>p.motive==='land'&&p.expiresAt>s.time&&enabled(g,p.hall));
 if(waiting){answerParty(g,waiting.id,'found-town');return;}
 const halls=hearthLedger(g).filter(h=>h.residents>=8&&h.capacity>0&&enabled(g,h.hall));
 halls.sort((a,b)=>b.residents/b.capacity-a.residents/a.capacity);
 for(const h of halls)if(offerExpansionParty(g,h))return;
}
