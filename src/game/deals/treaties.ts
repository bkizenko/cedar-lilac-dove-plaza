import type {Game} from '../sim';
import type {Building,Unit} from '../types';
import {beginSettlementJourney,localSettlementHall,settlementJourneySite} from '../barter';
import {yearSecondsOf} from '../calendarPacing';
import {remember} from '../societyRuntime';
import {agreeSocietyTruce,recordSocietyContact} from '../societyRelations';
import {answer} from './planner';
import {halfYears,treatyIssue,type Treaty} from './rules';
import {concludePeace,termsIssue,wouldSign} from '../campaign/terms';
import {governsItself} from '../warLead';
import {TALK_SECONDS,WAIT_SECONDS} from './validation';

const JOSTLED=8;
type Mission=NonNullable<Unit['envoy']>;
const label=(m:Mission)=>m.terms?.sale?'The sale of a town':m.terms?'Peace':m.treaty==='peace'?'Peace for a year':'A half-year truce';
const homeHall=(g:Game,team:number)=>g.state.buildings.find(b=>b.team===team&&b.hp>0&&b.type==='townhall'&&g.finished(b));

export function sendTreaty(g:Game,from:number,site:Building,q:Treaty,free:Unit[]){
 const home=homeHall(g,from);
 const u=home&&free.find(p=>!p.playerTactical&&g.interactionSpot(p,home)&&g.interactionSpot(p,site));
 if(!u)return {ok:false,reason:'No free envoy can reach both halls.'};
 beginSettlementJourney(g,u,site);
 u.envoy={team:site.team,kind:'peace',treaty:q.kind,phase:'outbound',talk:0};
 u.order='move';u.stationOnArrival=false;u.searchJob=undefined;u.node=null;
 u.target=null;u.pillage=-1;u.attackDestination=null;u.tx=site.x;u.tz=site.z;
 u.workReason='Carrying a proposal for '+q.kind;
 return {ok:true,id:u.id,reason:'An envoy is taking the offer to their hall.'};
}
function headHome(u:Unit,reply:NonNullable<Mission['reply']>,reason:string){
 const m=u.envoy!;
 m.phase='return';m.reply=reply;m.reason=reason;
 u.settlementJourney=undefined;u.workReason='Bringing word home from the talks';
 return true;
}
function conclude(g:Game,u:Unit,hall:Building,accept?:boolean){
 const m=u.envoy!,from=u.team,to=m.team;
 if(!m.treaty||m.phase!=='outbound'||m.talk<TALK_SECONDS||m.talk>=WAIT_SECONDS||
    u.hp<=0||u.prisoner||hall.team!==to||!g.finished(hall)||!g.buildingWorkReached(u,hall)||
    !recordSocietyContact(g,u,hall))return false;

 if(m.terms){ // peace with a price: the one who hears it weighs it, or the player says yes or no
  const why=termsIssue(g,m.terms);if(why){headHome(u,'missed',why);return false;}
  const yes=to===0&&!governsItself(g.state,0)?!!accept:wouldSign(g,to,m.terms);if(!yes)return headHome(u,'refused',to===0?'Our hall declined.':'They will not have it on these terms.');
  // the envoy has his answer before anything changes hands: a town goes over as one checked state, and half-finished talks have no place in it
  const terms=m.terms,id=u.id;headHome(u,'accepted','They agreed.');const r=concludePeace(g,terms);if(r.ok)return true;
  const back=g.state.units.find(p=>p.id===id);if(back?.envoy)headHome(back,'missed',r.reason.slice(0,180));return false;
 }
 const q={kind:m.treaty},issue=treatyIssue(g,from,to,q);
 if(issue){headHome(u,'missed',issue);return false;}
 const decision=to===0?{kind:accept?'yes':'no',reason:accept?'Our hall agreed.':'Our hall declined.'}
  :answer(g,to,{from,to,give:[q],get:[]});
 if(decision.kind==='counter')return headHome(u,'counter',decision.reason);
 if(decision.kind!=='yes')return headHome(u,'refused',decision.reason);
 const duration=yearSecondsOf(g.state)*halfYears(q)/2;
 if(!agreeSocietyTruce(g,from,to,duration))return false;
 if(from===0||to===0){
  const rival=g.tribe(from===0?to:from);
  rival.tension=0;rival.peaceOffer=undefined;rival.recoveryUntil=g.state.time+duration;
  if(q.kind==='peace')rival.peaceTerm='whitePeace';
 }
 const pair=(a:number,b?:number)=>a===from&&b===to||a===to&&b===from;
 for(const p of g.state.units){
  if(p.massRaidTarget===undefined||!g.state.buildings.some(b=>b.id===p.massRaidTarget&&pair(p.team,b.team)))continue;
  p.massRaidTarget=undefined;p.returnAfterCombat=true;
 }
 g.state.projectiles=g.state.projectiles.filter(p=>!pair(p.team,p.target?.team));
 remember(g,to,'peace',label(m)+' agreed at our hall.',from);
 return headHome(u,'accepted',decision.reason);
}

/** The player decides only for a visitor actually waiting at a living hall. */
export function answerEnvoy(g:Game,id:number,accept:boolean){
 const u=g.state.units.find(p=>p.id===id);
 if(typeof accept!=='boolean'||!u?.envoy?.treaty||u.envoy.team!==0||u.team===0)return false;
 const hall=localSettlementHall(g,u,0);
 return !!hall&&conclude(g,u,hall,accept);
}
function release(u:Unit){
 u.envoy=undefined;u.settlementJourney=undefined;
 if(!u.prisoner&&u.hp>0){u.order='idle';u.target=null;u.workReason='Returning to village work';}
 return true;
}
export function treatyAI(g:Game,u:Unit,dt:number){
 const m=u.envoy!;
 if(u.prisoner||u.hp<=0)return release(u);
 const out=m.phase==='outbound';
 const local=out?localSettlementHall(g,u,m.team):undefined;
 const hall=out?(local??settlementJourneySite(g,u,m.team)):homeHall(g,u.team);
 const spot=hall&&hall.hp>0&&g.interactionSpot(u,hall);
 if(!hall||!spot)return out?headHome(u,'missed','We could not reach the hall.'):release(u);
 u.tx=spot.x;u.tz=spot.z;
 if(!g.buildingWorkReached(u,hall)){
  if(out&&m.talk>0&&Math.hypot(u.x-spot.x,u.z-spot.z)>JOSTLED)return headHome(u,'missed','The meeting was interrupted.'); // pushed a few steps aside in a busy hall, he steps back in
  g.steer(u,dt);return true;
 }
 if(out){
  if(!local||(!m.talk&&!recordSocietyContact(g,u,local)))return headHome(u,'missed','We found no one at the meeting place.');
  m.talk=Math.min(WAIT_SECONDS,m.talk+dt);
  if(m.talk>=WAIT_SECONDS)return headHome(u,'expired','The talks ended without an answer.');
  if(m.talk<TALK_SECONDS){u.workReason='Meeting at the hall';return true;}
  if(m.team===0&&!(m.terms&&governsItself(g.state,0))){u.workReason='Waiting for your answer';return true;}
  return conclude(g,u,local)||!!m.reply||headHome(u,'missed','The talks broke off.');
 }
 const news=m.reply==='accepted'?label(m)+' agreed at their hall.':
  m.reply==='counter'?'They offered a half-year truce instead.':m.reply==='refused'?'They declined our offer.':m.reason!;
 if(m.reply==='accepted')remember(g,u.team,'peace',news,m.team);
 if(u.team===0)g.banner(news+(['accepted','counter','refused'].includes(m.reply!)?' '+m.reason:''),6);
 return release(u);
}
