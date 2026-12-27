import {isTribute,loadTribute,setTributeDown,tributeWord} from './tributeGoods';
import {waysOf} from './eras/shared/state';
import{annexSociety}from'./communityHandover';
import {queueDiplomaticMessage,recordDiplomaticLegal,diplomaticSpeakerPresent} from './diplomaticKnowledge';
import type {Game} from './sim';
import type {PeaceTerm, Unit} from './types';
import {knownSettlement} from './barter';
import {isDependent} from './settlement';
import {warPeaceBonus} from './rulersRuntime';
import {localPeacePressure} from './localPeacePressure';
import {bentOnWar} from './invasionModifiers';

export const PEACE_TERMS: Record<PeaceTerm,string> = {whitePeace:'White peace',tribute:'Tribute',forcedLabor:'Slavery',puppet:'Puppet state',annexation:'Annexation'};
export const peaceTerms=Object.keys(PEACE_TERMS) as PeaceTerm[];
export const peaceDescription:Record<PeaceTerm,string>={whitePeace:'Both armies withdraw. Ten minutes of protected peace.',tribute:'The defeated tribe owes 20 logs every two minutes, six payments total. Residents carry payments to your hall; missing or intercepted deliveries remain owed.',forcedLabor:'Two existing adults are enslaved and walk to your settlement. They require food, housing and nearby stationed guards. Forced work and hunger raise resistance; unguarded people may escape. You can free them.',puppet:'The tribe keeps its people and buildings, becomes your ally, and sends 10 logs every two minutes until released. Payments arrive by carrier.',annexation:'All surviving people, buildings, stores and claimed regions join your tribe. Requires overwhelming military pressure.'};
export function peacePressure(g:Game,team:number){
 return localPeacePressure(g,team).pressure;
}
function candidates(g:Game,team:number){return g.state.units.filter(u=>u.team===team&&u.hp>0&&!u.societyMissionId&&u.type==='worker'&&!isDependent(g,u)&&!u.tributeJourney&&!u.buildOrder&&u.drill==null&&!u.studyCrop&&!u.recalled&&!u.jobLock&&["idle","gather"].includes(u.order)&&!u.envoy&&!u.trade&&!u.visit&&!u.scout&&!u.expedition&&!u.foundingJourney&&!u.emergency&&!u.militia&&!u.weaponWork&&!u.haulageWork&&!u.farmToolWork&&u.carry===0);}
/** A ceasefire is peace offered before (or without) a war: to a known tribe you are at odds with (rising tension) or have only just met (little trust). It is the white peace's
 * protected quiet (agreeTruce: tension cleared, trust floor, no raiding either way for ten minutes) but no treaty term is set and nobody has to be losing. Pure read. */
export const CEASEFIRE_RULES={tensionAtOdds:.2,trustJustMet:.2} as const;
export function ceasefireEligible(g:Game,team:number):boolean{
 const t=g.tribe(team);
 return !!t&&team!==0&&team!==3&&t.alive!==false&&!t.hostile&&!t.ally&&(knownSettlement(g,team)||diplomaticSpeakerPresent(g,team))&&((t.tension||0)>=CEASEFIRE_RULES.tensionAtOdds||(t.trust||0)<CEASEFIRE_RULES.trustJustMet)&&(t.recoveryUntil||0)<=g.state.time;
}
/** BT3: why a peace messenger cannot leave right now (Offer peace buttons read this so they never just print a refusal); null when one can. */
export function peaceOfferIssue(g:Game,team:number):string|null{
 const t=g.tribe(team);if(!t||team===0||team===3||!t.alive)return 'There is nobody to offer peace to';
 if(!knownSettlement(g,team))return `Find ${t.name}'s settlement first: a messenger needs somewhere to go`;
 if(g.state.units.some(u=>u.team===0&&u.envoy?.kind==='peace'&&u.envoy.team===team))return 'A messenger is already on the way';
 return null;
}
export function peaceIssue(g:Game,team:number,term:PeaceTerm):string|null{
 const t=g.tribe(team);
 if(t&&!t.hostile&&term==='whitePeace'&&bentOnWar(g,team,0))return `${t.name} will promise nothing now.`;
 if(term==='whitePeace'&&t&&!t.hostile&&ceasefireEligible(g,team))return null;
 if(!peaceTerms.includes(term)||!t||team===0||team===3||!t.alive||!t.hostile||!knownSettlement(g,team)&&!diplomaticSpeakerPresent(g,team))return 'Peace is offered to a known tribe you are at war with, or at odds with, or have only just met. This tribe has no quarrel with you right now.';
 const required={whitePeace:0,tribute:1.25,forcedLabor:1.75,puppet:2.5,annexation:4}[term];
 if(peacePressure(g,team)<required)return 'They refuse these terms: insufficient witnessed military pressure near their community.';
 if(term==='forcedLabor'){
  if(waysOf(g,0)?.bondage?.rule==='forbidden')return 'Bondage is forbidden here';
  if(candidates(g,team).length<2)return 'Two available adults are required; children and travelling people cannot be surrendered.';
  if(g.popCap(0)-g.popNow(0)<2)return 'Your village needs housing for two more people.';
  const home=g.state.buildings.find(b=>b.team===0&&b.type==='townhall'&&g.finished(b));
  if(!home||candidates(g,team).slice(0,2).some(u=>!g.interactionSpot(u,home)))return 'A reachable route to your settlement is required.';
 }
 return null;
}
function transferPerson(g:Game,u:Unit,team:number){
 g.interruptMission(u);u.expedition=undefined;u.team=team;u.selected=false;u.target=null;u.node=null;u.pillage=-1;u.attackDestination=null;u.emergency=undefined;u.drill=undefined;u.jobLock=false;u.order='return';
}
export function settlePeace(g:Game,team:number,term:PeaceTerm){
 const issue=peaceIssue(g,team,term);if(issue){g.banner(issue,5);return false;}
 if(term==='annexation')return annexSociety(g,team);
 if(term==='whitePeace'&&!g.tribe(team).hostile){const c=g.tribe(team);g.agreeTruce(team);c.peaceOffer=undefined;g.workBoard.reset();g.banner(`A ceasefire is agreed with ${c.name}: neither side will raid the other for ten minutes, and the bad feeling is cleared.`,7);return true;}
 const t=g.tribe(team),people=term==='forcedLabor'?candidates(g,team).slice(0,2):[];
 g.agreeTruce(team);t.peaceOffer=undefined;t.peaceTerm=term;
 if(term==='tribute'||term==='puppet'){
  t.tribute={amount:term==='puppet'?10:20,remaining:term==='puppet'?-1:6,next:g.state.time,owed:0,paid:0};
  if(term==='puppet')t.ally=true;
 }
 if(term==='forcedLabor')for(const u of people){transferPerson(g,u,0);u.enslavedFrom=team;u.captivityUnrest=25;}

 recordDiplomaticLegal(g,team,false);g.workBoard.reset();g.banner(`${PEACE_TERMS[term]} agreed with ${t.name}. Open Village → Neighbor relations for treaty details.`,7);return true;
}
export function rejectPeace(g:Game,team:number){const t=g.tribe(team);if(t){t.peaceOffer=undefined;t.nextPeaceOffer=g.state.time+300;}}
export function releasePuppet(g:Game,team:number){const t=g.tribe(team);if(t?.peaceTerm!=='puppet')return;t.peaceTerm='whitePeace';t.tribute=undefined;t.recoveryUntil=g.state.time+600;g.banner(`${t.name} is independent again; the alliance remains.`,5);}
export function freePeople(g:Game,team:number){for(const u of g.state.units)if(u.team===0&&u.enslavedFrom===team){u.enslavedFrom=undefined;u.captivityUnrest=undefined;}g.banner('The enslaved adults are now free members of your tribe.',5);}
export function tickPeace(g:Game){
 for(const t of g.state.tribes)if(t.alive&&t.id!==3&&t.tribute?.to!==undefined){if(g.isFoe(t.id,t.tribute.to)||!g.tribe(t.tribute.to)?.alive){t.tribute=undefined;continue;}installments(g,t);}
 for(const t of g.state.tribes){
  if(t.id===0||t.id===3||!t.alive||t.tribute?.to!==undefined&&!t.hostile)continue;
  if(t.hostile){
   t.tribute=undefined;
   if(t.peaceTerm==='puppet')t.peaceTerm=undefined;
   if(t.peaceOffer&&t.peaceOffer.expires<=g.state.time)t.peaceOffer=undefined;
   if(!t.peaceOffer&&(t.nextPeaceOffer||0)<=g.state.time){
    const pressure=peacePressure(g,t.id)+warPeaceBonus(g,t.id);
    if(pressure>=1.25){
     const term:PeaceTerm=pressure>=2?'tribute':'whitePeace';
     queueDiplomaticMessage(g,t.id,'peaceOffer',term);t.nextPeaceOffer=g.state.time+480;
    }
   }
  }else if(t.tribute)installments(g,t);
 }
}
function installments(g:Game,t:Game['state']['tribes'][number]){
  {
   const c=t.tribute!,to=c.to??0;
   if(g.state.time>=c.next&&c.remaining!==0){c.owed+=c.amount;if(c.remaining>0)c.remaining--;c.next=g.state.time+(c.every??120);}
   // A single real resident carries the installment. Owed includes cargo in transit,
   // so an intercepted shipment never counts as payment or creates replacement goods.
   if(c.owed>0&&t.wood>0&&!g.state.units.some(u=>u.team===t.id&&u.hp>0&&u.tributeJourney)){
    const u=candidates(g,t.id).find(u=>tributeHome(g,u,t.id)&&tributeHome(g,u,to));
    if(u){u.tributeJourney={phase:'pickup',amount:0};u.node=null;u.order='move';u.job=null;u.stuckT=0;}
   }
   if(c.remaining===0&&c.owed===0)t.tribute=undefined;
  }
}


function tributeHome(g:Game,u:Unit,team:number){
 return g.state.buildings.filter(b=>b.team===team&&b.type==='townhall'&&g.finished(b))
  .sort((a,b)=>Math.hypot(a.x-u.x,a.z-u.z)-Math.hypot(b.x-u.x,b.z-u.z))
  .find(b=>!!g.interactionSpot(u,b));
}

/** No teleporting payments: pickup, delivery and the carrier's return are physical. */
export function tributeJourneyAI(g:Game,u:Unit,dt:number){
 const m=u.tributeJourney;if(!m)return false;
 const t=g.tribe(u.team),c=t?.tribute,to=c?.to??0;
 if(m.phase!=='return'&&(!c||g.isFoe(u.team,to)||u.emergency||u.recalled)){
  u.tributeJourney=undefined;u.order='return';u.workReason='Tribute cancelled — bringing cargo home';return false;
 }
 const home=tributeHome(g,u,m.phase==='deliver'?to:u.team);
 if(!home){u.tributeJourney=undefined;u.order='return';u.workReason='Tribute route blocked — returning with cargo';return false;}
 const spot=g.interactionSpot(u,home)!;
 u.tx=spot.x;u.tz=spot.z;
 u.workReason=m.phase==='pickup'?'Collecting tribute at the hearth':m.phase==='deliver'?`Delivering ${m.amount} ${tributeWord(u)} in tribute`:'Tribute delivered — returning home';
 if(!g.buildingWorkReached(u,home)){g.steer(u,dt);return true;}
 if(m.phase==='pickup'){
  const amount=loadTribute(g,u,to,Math.min(20,c!.owed));
  if(amount<=0){u.tributeJourney=undefined;u.order='idle';return true;}
  m.amount=amount;m.phase='deliver';
 }else if(m.phase==='deliver'){
  const amount=Math.min(m.amount,u.carry,c!.owed);
  if(isTribute(u)&&amount>0){const word=tributeWord(u);setTributeDown(g,u,to,amount);c!.owed-=amount;c!.paid+=amount;
   if(to===0)g.banner(`${t.name}: ${amount} ${word} in tribute`,4);}
  if(u.carry===0)u.carryType=null;
  m.phase='return';m.amount=0;
 }else{
  // Undelivered cargo remains real and is restored only at the sender's home.
  if(isTribute(u)&&u.carry>0)setTributeDown(g,u,u.team,u.carry);
  u.tributeJourney=undefined;u.order='idle';g.workBoard.reset();
 }
 u.stuckT=0;return true;
}
