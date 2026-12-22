import {towerCrew} from './guardDuty';
import type {Game} from './sim';
import type {BldType} from './types';
import {calendar,foodDemand,reserveSeconds,isDependent,farmAvailable} from './settlement';
import {foodInventory} from './pantry';
import {foodDiagnosis} from './foodDiagnostics';
import {defenceThreat,wantedArmed,tickAutoDefence,standingGuardTarget} from './autoDefence';
import {availableToPlanner} from './workCommitments';
import {buildingCost,assignPlacedConstruction} from './construction';
import {automaticTradeReady} from './barter';
import {productionSlots} from './production';
import {buildingEraIssue} from './methodGates';
import {seasonSecondsOf} from './calendarPacing';
import {matchesWorkplace} from './workplaceTypes';
export const ADVISORS=['food','military','economy','diplomacy'] as const;
export type Advisor=typeof ADVISORS[number];
export type AdvisorMode='off'|'advise'|'auto';
export const advisorMode=(g:Game,id:Advisor):AdvisorMode=>g.state.advisors?.[id]??'advise';
const own=(g:Game)=>g.state.buildings.filter(b=>b.team===0&&b.hp>0);
export function advisorReport(g:Game){
 const sites=own(g),t=g.tribe(0),p=g.state.units.filter(u=>u.team===0&&u.hp>0&&!u.prisoner),f=sites.filter(b=>b.type==='farm'&&g.finished(b)),unplanted=f.filter(b=>(b.crop?.planted??0)<.5).length;
 const lots=foodInventory(t),sheaves=t.items?.grainSheaves??0,rough=t.items?.roughGrain??0,flour=t.items?.flour??0,ready=reserveSeconds(g),standing=f.reduce((n,b)=>n+(b.crop?.remaining??0),0);
 const slots=(type:BldType)=>sites.filter(b=>matchesWorkplace(b.type,type)&&g.finished(b)).reduce((n,b)=>n+productionSlots(b),0);
 const thresh=slots('threshingFloor'),ovens=slots('oven'),mills=slots('grindingStone')+slots('watermill')+slots('windmill');
 const threat=defenceThreat(g),armed=p.filter(u=>u.militia||u.type!=='worker'&&u.type!=='leader').length;
 const neighbours=g.state.tribes.filter(t=>t.id!==0&&t.id!==3&&t.alive);
 const foodTarget: BldType|null=sheaves+rough>Math.max(32,thresh*100)?'threshingFloor':lots.grain>Math.max(32,mills*100)?'grindingStone':flour>Math.max(16,ovens*60)||lots.grain>100&&!ovens?'oven':null;
 return {food:{line:foodDiagnosis(g)||'Food supply steady',detail:Math.round(ready/60)+' min ready · '+unplanted+'/'+f.length+' unsown · '+Math.floor(standing)+' standing harvest',target:foodTarget},
 military:{line:threat.level>=2?'Raid threat · defend now':armed<wantedArmed(g,0,threat)?'Increase trained defenders':'Defence steady',detail:p.filter(u=>u.standingGuard).length+'/'+standingGuardTarget(g)+' guard · '+sites.filter(b=>b.type==='watchtower'&&g.finished(b)&&towerCrew(g,b)>0).length+'/'+sites.filter(b=>b.type==='watchtower'&&g.finished(b)).length+' towers · '+p.filter(u=>u.drill!=null).length+' training'},
 economy:{line:t.stone<20?'Stone reserves low':t.wood<30?'Timber reserves low':sites.some(b=>b.plannedCost)?'Finish funded projects':'Materials steady',detail:sites.filter(b=>b.build<1).length+' builds pending'},
 diplomacy:{line:!neighbours.length?'No living neighbours':g.state.routeOffer?'Trade offer available':'Develop trade contacts',detail:neighbours.length+' living societies'}};
}
const clock=new WeakMap<Game['state'],number>();
/** Bounded, local utility agents: review goals, act through ordinary paid
 * game orders, then reassess. No model/network dependency or free resources. */
export function tickAdvisors(g:Game){
 const s=g.state;if(!s.advisors||s.ended||!g.tribe(0)?.alive)return;
 if((clock.get(s)??-Infinity)>s.time)return;clock.set(s,s.time+30);
 const modes=ADVISORS.filter(a=>advisorMode(g,a)==='auto');if(!modes.length)return;
 const info=advisorReport(g),sites=own(g),ready=reserveSeconds(g),t=g.tribe(0);
 if(modes.includes('food')){
  const phase=calendar(g).phase;
  if(phase<3){
   const fields=sites.filter(b=>b.type==='farm'&&g.finished(b)&&farmAvailable(g,b)&&!s.units.some(u=>u.hp>0&&u.node===b)).sort((a,b)=>(b.crop?.remaining??0)-(a.crop?.remaining??0)||(a.crop?.planted??0)-(b.crop?.planted??0));
   const pool=s.units.filter(u=>u.team===0&&u.type==='worker'&&u.hp>0&&!u.selected&&!u.militia&&!u.prisoner&&!isDependent(g,u)&&availableToPlanner(u)&&(!u.foodRole||u.order!=='gather')&&!(u.order==='gather'&&u.node&&'type' in u.node&&u.node.type==='farm'));
   for(const f of fields.slice(0,Math.min(3,Math.floor(pool.length/3)))){
    const i=pool.sort((a,b)=>Math.hypot(a.x-f.x,a.z-f.z)-Math.hypot(b.x-f.x,b.z-f.z)).findIndex(u=>!!g.interactionSpot(u,f));if(i<0)continue;
    const [u]=pool.splice(i,1);g.interruptMission(u);u.order='gather';u.job='food';u.node=f;u.tx=f.x;u.tz=f.z;u.workReason='Food advisor · field work';g.invalidateRoute(u);g.workBoard.reset();
   }
  }
  const kind=info.food.target;
  if(kind&&!s.placing&&!s.founding&&!buildingEraIssue(g,kind)&&!sites.some(b=>b.type===kind&&!g.finished(b))&&g.canAfford(0,buildingCost(kind,g,0))){
   const hall=sites.find(b=>b.type==='townhall'&&g.finished(b));if(hall){const p=g.findOpenSpot(hall.x,hall.z,kind,0);if(p)g.placeBuilding(kind,p.x,p.z,0);}
  }
 }
 if(modes.includes('military')&&ready>=180){tickAutoDefence(g,0);}
 if(modes.includes('economy')&&ready>=120){const b=sites.find(b=>b.build<1&&!b.planPaused&&!b.sitePreparation?.paused&&!s.units.some(u=>u.hp>0&&(u.buildOrder===b.id||u.sitePreparationId===b.id)));if(b&&b.type!=='townhall')assignPlacedConstruction(g,b);}
 if(modes.includes('diplomacy')&&s.routeOffer){const o=s.routeOffer,other=g.tribe(o.team);if(other?.alive&&!other.hostile&&automaticTradeReady(g,o.give==='food'?o.giveAmt:0)&&(t[o.give]??0)>=o.giveAmt+(o.give==='wood'?44:0)&&(o.get==='food'?ready<seasonSecondsOf(s)*2:(t[o.get]??0)<o.getAmt*3))g.acceptRoute();}
}
