import {raiseAttackAlarm} from './defense';
import {queueStandDown} from './demobilization';
import type {Unit,ResKind} from './types';
import {captureTarget} from './conflictIntent';
import {releasePrisoner,PRISONER_RULES,escortYieldsWhenOutnumbered} from './captivity';
import {isDependent,foodDemand} from './settlement';
import {hasTaskCommitment} from './workCommitments';
import {beginSettlementJourney} from './barter';
import {supplyDrops,supplyApproach} from './campAnchor';
import {carryingCapacity} from './haulage';
import {visitorPrice,visitorTradeCache,visitorTradeIssue,acceptVisitorTrade,declineVisitorVisit} from './visitors';
import {personName} from './people';
import {lifeEvent} from './communities';
import type {Game} from './sim';
import {notifySocietyEvent,resolveGate} from './extensions';
import {noteTraderIncident,isTraderUnit,heldItems,heldGear,robGear,tickTraderIncidents,validTraderIncidentState,traderConsequencesEnabled,traderKnowledgeLines,type ConsequenceTag} from './traderInteraction';
import {markStolenLoad,stolenMarkRoom,beginLootReturn,PARCEL_ITEMS} from './stolenCargo';
import {interrogateCaptive,proposeRansom,captiveIntel} from './captiveDealings';
import {FOOD_KINDS} from './foodKinds';
import {carriedFoodLots,setCarriedFood,withdrawCarriedFood} from './tradeFood';
/** Contact requires people actually meeting in sight; remembered maps are insufficient. */
/** A peaceful stranger on first meeting usually has something to swap: they bring part of their own society's real surplus (finite, taken from its stores), never goods from nowhere. */
export function equipStrangerForTrade(g:Game,u:Unit){
 if(u.type!=='worker'||u.carry>0||u.visit||u.envoy/* he carries words, and a loaded envoy cannot be saved */||u.prisoner||isDependent(g,u)||g.isFoe(0,u.team))return;
 const t=g.tribe(u.team);if(!t)return;
 const kinds=(['food','wood','stone','copper','iron'] as const).filter(k=>!(k==='copper'&&t.age<1)&&!(k==='iron'&&t.age<2));
 let best:ResKind|null=null,spare=0;
 for(const k of kinds){const keep=k==='food'?foodDemand(g,u.team)*240:k==='wood'?20:10,s=t[k]-keep;if(s>spare){spare=s;best=k;}}
 if(!best||spare<4)return;
 const amount=Math.min(12,Math.floor(spare));
 g.spend(u.team,{[best]:amount});u.carry=amount;u.carryType=best;u.carryFood=best==='food'?'provisions':undefined;
}
export function tickEncounters(g:Game){
 if(!g.started||g.awaitingStart)return;
 tickContactOrders(g);
 tickTraderIncidents(g);
 if(g.state.encounter)return;
 const contacts=(g.state.contacts??=[]);
 for(const stranger of g.state.units){
  if(stranger.hp<=0||stranger.team===0||contacts.includes(stranger.team)||!g.visibleAt(stranger.x,stranger.z))continue;
  const person=g.state.units.find(u=>u.team===0&&u.hp>0&&Math.hypot(u.x-stranger.x,u.z-stranger.z)<=12);
  if(!person)continue;
  contacts.push(stranger.team);
  if(g.isFoe(0,stranger.team)){
   g.banner(`Hostile party sighted — armed villagers defend nearby homes and workplaces`,5);
   continue;
  }
  equipStrangerForTrade(g,stranger);
  g.state.encounter={team:stranger.team,person:person.id,stranger:stranger.id,resume:!g.state.paused};
  g.state.paused=true;g.banner(`Your people encounter ${g.tribe(stranger.team).name}`,5);
  // AUTO3 (BT6-3): nobody is at the screen with Auto work on, so a routine first meeting is answered with the safe default (greet, then go on working) instead of freezing the game.
  // And in the tutorial one thing is learnt at a time: the visitors are greeted, and can be spoken to afterwards under Council, Neighbours.
  if(g.state.autoWorkEnabled===true||g.state.tutorial?.active)answerEncounter(g,(g.tribe(stranger.team).tension||0)<.3?'greet':'observe');
  return;
 }
}
export function answerEncounter(g:Game,reaction:'greet'|'withdraw'|'observe'){
 const encounter=g.state.encounter;if(!encounter)return;
 cancelContactApproach(g,encounter.person); // BT3-8: closing the meeting frees a carrier still walking to it
 const t=g.tribe(encounter.team),u=g.state.units.find(u=>u.id===encounter.person&&u.hp>0);
 if(reaction==='greet'&&!g.isFoe(0,t.id)){t.trust=Math.min(1,(t.trust||0)+.05);t.tension=Math.max(0,t.tension-.03);g.banner('Greetings exchanged. A trader must carry offers and bring back their report.',5);}
 if(reaction==='withdraw'&&u){g.interruptMission(u);u.recalled=true;u.order='move';u.node=null;u.target=null;u.pillage=-1;u.attackDestination=null;u.jobLock=false;u.huntOnly=false;}
 g.state.encounter=undefined;g.state.paused=!encounter.resume;
}

export const CONTACT_RULES={version:1,talkMeters:12,exchangeMeters:3,capturePartyMeters:50,villageResponseMeters:150,riskMeters:80,maximumDemandGuards:4,trustingThreshold:.6,questionCooldownSeconds:60,visitorCampMeters:35,minimumBundleValueRatio:.65,maximumBundleValueRatio:1.55,yieldSeconds:30,experiencedCraftingSeconds:60,hungrySeconds:30,tiredFraction:.5,woundedFraction:.5} as const;
export type ContactAction='attack'|'demand'|'rob'|'interrogate'|'ransom'|'capture'|'question'|'trade'|'send-scout-home'|'ask-visitor-leave'|'release-prisoner'|'approach-trade'|'invite-trade'|'decline-trade';
export type ContactOutcome={accepted:boolean;reason:string;report?:string};
export type ContactTrade={id:string;label:string;kind:'bundle'|'visitor';give?:ResKind;buyerId:number;strangerId:number};
const worth:Record<ResKind,number>={food:1,wood:1.2,stone:2.2,copper:4.5,iron:6.5};
const goods:ResKind[]=['food','wood','stone','copper','iron'];
const origin=(u:Unit)=>u.prisoner?.originTeam??u.team;
const target=(g:Game,id:number)=>g.state.units.find(u=>u.id===id&&u.hp>0);
function speaker(g:Game,u:Unit,personId?:number){const people=g.state.units.filter(p=>p.team===0&&p.id!==u.id&&p.hp>0&&!p.prisoner&&!isDependent(g,p)&&Math.hypot(p.x-u.x,p.z-u.z)<=CONTACT_RULES.talkMeters);if(personId!==undefined)return people.find(p=>p.id===personId);return people.sort((a,b)=>Math.hypot(a.x-u.x,a.z-u.z)-Math.hypot(b.x-u.x,b.z-u.z))[0];}
function contactIssue(g:Game,u:Unit|undefined,personId?:number){return !u?'This person is no longer present':!g.visibleAt(u.x,u.z)?'Reach and see this person first':!speaker(g,u,personId)?'Bring one of your adults within 12 metres to speak':null;}
function armedAdult(g:Game,u:Unit){return u.team===0&&u.hp>0&&!u.prisoner&&!isDependent(g,u)&&(u.militia||!['worker','leader'].includes(u.type));}
function otherCommitment(p:Unit,targetId:number){return hasTaskCommitment(p.contactAttackTargetId===targetId||p.contactDemand?.targetId===targetId?{...p,contactAttackTargetId:undefined,contactDemand:undefined}:p);}
function captureParty(g:Game,u:Unit){const radius=supplyDrops(g,0).some(home=>Math.hypot(home.x-u.x,home.z-u.z)<=CONTACT_RULES.visitorCampMeters)?CONTACT_RULES.villageResponseMeters:CONTACT_RULES.capturePartyMeters;return g.state.units.filter(p=>armedAdult(g,p)&&!p.boat&&!p.emergency&&!p.envoy&&!p.expedition&&!p.visit&&!p.trade&&!p.recalled&&p.escortId===undefined&&!otherCommitment(p,u.id)&&p.conflictIntent!=='occupy'&&p.conflictIntent!=='capture'&&(!p.carry||p.carryType==='food')&&Math.hypot(p.x-u.x,p.z-u.z)<=radius&&g.workBoard.connected(g,p.x,p.z,u.x,u.z));}
export function captureContactIssue(g:Game,id:number){
 const u=target(g,id);if(!u)return 'This person is no longer present';if(u.prisoner)return 'This person is already in custody or returning from release';if(u.team===0)return 'Choose someone outside your community';if(isDependent(g,u))return 'Children cannot be captured';if(u.type!=='worker'||u.militia){if(!u.caravanArmed)return 'An armed adult must be defeated or surrender before custody';if(u.hp>u.maxHp*PRISONER_RULES.escortSurrenderHealth&&!escortYieldsWhenOutnumbered(u))return 'This escort will not yield; it fights on until it is beaten';}if(!g.visibleAt(u.x,u.z))return 'Reach and see this person first';
 const party=captureParty(g,u);if(!party.length)return 'No free armed adult can reach this meeting';
 const defenders=g.state.units.filter(p=>p.team===u.team&&p.hp>0&&!p.prisoner&&!isDependent(g,p)&&(p.militia||!['worker','leader'].includes(p.type))&&g.visibleAt(p.x,p.z)&&Math.hypot(p.x-u.x,p.z-u.z)<=PRISONER_RULES.defenderRadiusMeters);
 if(party.length<defenders.length*PRISONER_RULES.superiorityRatio)return 'Their nearby armed companions prevent surrender; bring more local force';
 if(party.every(p=>g.state.units.filter(c=>c.hp>0&&c.prisoner?.phase!=='released'&&c.prisoner?.guardId===p.id).length>=PRISONER_RULES.guardCapacity))return 'The nearby guards are already escorting their full capacity';return null;
}
function beginContactCapture(g:Game,u:Unit):ContactOutcome{
 const issue=captureContactIssue(g,u.id);if(issue)return {accepted:false,reason:issue};const party=captureParty(g,u),selection=g.state.units.map(p=>({u:p,selected:p.selected})),selectedBuilding=g.state.selBld;
 // The contextual order chooses actual nearby free guards; it does not require
 // an initial mode picker or silently convert the encountered person's team.
 g.clearSelect();for(const p of party)p.selected=true;const result=captureTarget(g,u.id);for(const p of selection)p.u.selected=p.selected;g.state.selBld=selectedBuilding;return result;
}
export function lastContactReport(g:Game,id:number){const prefix=`[Contact ${id}] `;return [...g.state.lifeHistory||[]].reverse().find(row=>row.team===0&&row.text.startsWith(prefix))?.text.slice(prefix.length);}
function questionIssue(g:Game,u:Unit|undefined,personId?:number,topic='overview'){const issue=contactIssue(g,u,personId);if(issue||!u)return issue;if(g.isFoe(0,u.team)&&!(u.prisoner?.captorTeam===0&&u.prisoner.phase!=='released'))return 'An uncontrolled hostile person refuses questioning; obtain surrender first';const prefix=`[Contact ${u.id}] `;if(g.state.lifeHistory?.some(row=>row.team===0&&row.text.startsWith(prefix+(topic==='overview'?'':topicLabels[topic]+': '))&&g.state.time-row.time<CONTACT_RULES.questionCooldownSeconds))return 'Their recent account is already recorded below';return null;}
const topicLabels:Record<string,string>={home:'On home',work:'On work',needs:'On wellbeing',cargo:'On carried goods'};
export const CONTACT_TOPICS=[{id:'home',label:'Where is your home?'},{id:'work',label:'What have you been doing?'},{id:'needs',label:'How are you holding up?'},{id:'cargo',label:'What are you carrying?'}] as const;
function questionPerson(g:Game,u:Unit,personId?:number,topic='overview'):ContactOutcome{
 if(topic!=='overview'&&!topicLabels[topic])return {accepted:false,reason:'Choose one of the available conversation topics'};
 const issue=questionIssue(g,u,personId,topic);if(issue)return {accepted:false,reason:issue};
 const homeId=u.prisoner?.originHomeHall??u.homeHall,home=g.state.buildings.find(b=>b.id===homeId&&b.team===origin(u));
 const parts:string[]=[],labels:Record<ResKind,string>={food:'food',wood:'logs',stone:'stone',copper:'copper',iron:'iron'};
 if(topic==='overview'||topic==='home'){if(home){const dx=home.x-u.x,dz=home.z-u.z,angle=Math.atan2(dx,dz),directions=['north','northeast','east','southeast','south','southwest','west','northwest'],direction=directions[(Math.round(angle/(Math.PI/4))+8)%8],distance=Math.hypot(dx,dz);parts.push(distance<20?'My home is close by.':`My home is ${direction}. It’s ${distance<100?'a short walk':'a long walk'} from here.`);}
 else parts.push('I can’t give you directions to a home from here.');}
 if(topic==='overview'||topic==='work')parts.push(u.job?`I’ve been gathering ${labels[u.job]}.`:(u.craftingXP||0)>CONTACT_RULES.experiencedCraftingSeconds?'I’ve done some crafting. It takes practice to get it right.':u.carry>0?'No regular task just now. I’ve got this bundle to look after.':'I’m between jobs just now. What would you like to know?');
 if(topic==='needs')parts.push(u.hp/u.maxHp<CONTACT_RULES.woundedFraction?'I’m hurt. I’d rather not make a long journey like this.':(u.hunger||0)>CONTACT_RULES.hungrySeconds?'I’ve missed meals. Something to eat would be welcome.':(u.fatigue||0)>CONTACT_RULES.tiredFraction?'I’m worn out. A little rest would do me good.':'I’m holding up well enough, thank you.');
 if(topic==='overview'||topic==='cargo')parts.push(u.carry>0&&u.carryType?`I’m carrying ${Math.floor(u.carry)} ${labels[u.carryType]}.`:'My hands are empty. I’ve no bundle to offer.');
 const report=`${topic==='overview'?'':topicLabels[topic]+': '}“${parts.join(' ').slice(0,240)}”`;lifeEvent(g,0,`[Contact ${u.id}] ${report}`);return {accepted:true,reason:'Their reply is recorded in village history',report};
}

export function contactTradeOptions(g:Game,id:number,personId?:number):{reason:string|null;options:ContactTrade[]}{
 const u=target(g,id),issue=contactIssue(g,u,personId);if(issue||!u)return {reason:issue,options:[]};if(u.prisoner)return {reason:'Prisoner exchange and ransom are not available yet',options:[]};if(g.isFoe(0,u.team))return {reason:'An uncontrolled hostile party will not exchange goods',options:[]};
 if(!u.carryType||u.carry<=0)return {reason:'This person has no carried goods to offer',options:[]};
 if(u.trade||u.tributeJourney||u.envoy||u.visit?.team!==undefined&&u.visit.team!==0||hasTaskCommitment(u))return {reason:'These goods belong to an ongoing journey or protected duty',options:[]};
 const buyer=speaker(g,u,personId)!;if(Math.hypot(buyer.x-u.x,buyer.z-u.z)>CONTACT_RULES.exchangeMeters)return {reason:'Bring your carrier within 3 metres for a physical exchange',options:[]};
 if(buyer.escortId!==undefined||buyer.conflictIntent==='occupy'||buyer.conflictIntent==='capture'||hasTaskCommitment(buyer))return {reason:'Choose a carrier who is free of guard, custody or paid work',options:[]};
 const options:ContactTrade[]=[];let cacheIssue:string|null=null;
 if(u.visit?.phase==='waiting'&&visitorTradeCache(g,u))for(const give of goods){const price=visitorPrice(g,u,give);if(price){const issue=visitorTradeIssue(g,u,give);if(!issue)options.push({id:`visitor:${give}`,kind:'visitor',give,buyerId:buyer.id,strangerId:u.id,label:`Pay ${price} ${give} from this cache for ${u.carry} ${u.carryType}`});else cacheIssue??=issue;}}
 if(buyer.carryType&&buyer.carry>0&&buyer.carryType!==u.carryType){const ratio=buyer.carry*worth[buyer.carryType]/(u.carry*worth[u.carryType]);if(ratio>=CONTACT_RULES.minimumBundleValueRatio&&ratio<=CONTACT_RULES.maximumBundleValueRatio&&buyer.carry<=carryingCapacity(u,buyer.carryType)&&u.carry<=carryingCapacity(buyer,u.carryType))options.push({id:'bundle',kind:'bundle',buyerId:buyer.id,strangerId:u.id,label:`Exchange your ${buyer.carry} ${buyer.carryType} for their ${u.carry} ${u.carryType}`});}
 return {options,reason:options.length?null:cacheIssue??(buyer.carry>0?'Neither complete carried bundle is a fair, usable exchange; bring a different offer':'Bring a carrier with an offer, or meet an offering trader at your cache')};
}
/** A normal saved move order approaches the meeting; goods remain on their
 * original bodies until the player confirms a revalidated local exchange. */
export function approachContactTradeIssue(g:Game,id:number,personId?:number){
 const u=target(g,id),issue=contactIssue(g,u,personId);if(issue||!u)return issue;
 if(u.prisoner||g.isFoe(0,u.team))return 'They will not agree to a peaceful exchange';
 if(!u.carryType||u.carry<=0)return 'They have no carried goods to offer';
 const p=speaker(g,u,personId)!;
 if(p.escortId!==undefined||p.conflictIntent==='occupy'||p.conflictIntent==='capture'||hasTaskCommitment(p)||p.boat||p.envoy||p.visit||p.trade||p.recalled)return 'No free carrier is present; finish their current duty first';
 if(Math.hypot(p.x-u.x,p.z-u.z)<=CONTACT_RULES.exchangeMeters)return 'You are already close enough to exchange';
 const spot=g.nearestWalk(p,u.x,u.z);if(!spot||!g.canStep(p,spot.x,spot.z)||!g.workBoard.connected(g,p.x,p.z,spot.x,spot.z))return 'No walkable approach to this meeting';return null;
}
function approachContactTrade(g:Game,u:Unit,personId?:number):ContactOutcome{
 const issue=approachContactTradeIssue(g,u.id,personId);if(issue)return {accepted:false,reason:issue};
 const p=speaker(g,u,personId)!,spot=g.nearestWalk(p,u.x,u.z);g.interruptMission(p);p.order='move';p.stationOnArrival=true;p.node=null;p.target=null;p.job=null;p.jobLock=true;p.pillage=-1;p.huntOnly=false;p.tx=spot.x;p.tz=spot.z;p.workReason=APPROACH_REASON;
 {let set=approaching.get(g.state);if(!set){set=new Set();approaching.set(g.state,set);}set.add(p.id);}
 if(g.state.encounter?.stranger===u.id)g.state.paused=false;
 return {accepted:true,reason:`${personName(p)} is walking closer. Confirm the exchange when they arrive; both bundles remain with their owners.`};
}
/** BT3-8: an approach can fail: the stranger walks on, or never comes within reach. The meeting panel reads this every second;
 * 'left' and 'timeout' end the wait and free the carrier (cancelContactApproach), so nobody holds at an empty spot forever. */
export const APPROACH_RULES={timeoutSeconds:90,leftMeters:60} as const;
const APPROACH_REASON='Approaching this meeting with existing carried goods';
/** Carriers sent by Step closer (not saved: a reload simply leaves them holding, as before). */
const approaching=new WeakMap<Game['state'],Set<number>>();
export type ApproachStatus={phase:'walking'|'arrived'|'left'|'timeout';text:string};
export function contactApproachStatus(g:Game,strangerId:number,personId:number,startedAt:number):ApproachStatus{
 const u=target(g,strangerId),p=target(g,personId);
 if(!p)return {phase:'left',text:'Your carrier is no longer here; the meeting is over.'};
 if(!u)return {phase:'left',text:'They have gone; the meeting is over.'};
 const d=Math.hypot(p.x-u.x,p.z-u.z);
 if(d<=CONTACT_RULES.exchangeMeters)return {phase:'arrived',text:`${personName(p)} is close enough. Choose an exchange.`};
 if(d>APPROACH_RULES.leftMeters)return {phase:'left',text:`${personName(u)} walked on (${Math.round(d)} m away) and did not wait. ${personName(p)} goes back to work.`};
 if(g.state.time-startedAt>APPROACH_RULES.timeoutSeconds)return {phase:'timeout',text:`${personName(p)} could not reach ${personName(u)} in time. ${personName(p)} goes back to work.`};
 return {phase:'walking',text:`${personName(p)} is walking closer (${Math.round(d)} m).`};
}
/** Stop an approach: the carrier keeps their bundle and returns to work (or waits for orders with Auto work off). */
export function cancelContactApproach(g:Game,personId:number){
 const p=target(g,personId),set=approaching.get(g.state);
 if(!p||p.team!==0||!(p.workReason===APPROACH_REASON||set?.has(p.id)&&p.jobLock&&(p.order==='hold'||p.order==='move')))return false;
 set?.delete(p.id);
 p.stationOnArrival=undefined;p.jobLock=false;p.order=g.state.autoWorkEnabled===false?'hold':'idle';p.tx=p.x;p.tz=p.z;p.node=null;p.target=null;p.workCheckAt=0;
 p.workReason=g.state.autoWorkEnabled===false?'The meeting ended — awaiting orders':'The meeting ended — back to village work';
 return true;
}
/** The trader walks to the middle of your village (the finished town hall) and waits there for your offer, exactly like a trader sent by a rival society:
 *  nobody has to walk out to meet them. Goods stay on their body until a village trade is accepted. */
export function inviteContactTradeIssue(g:Game,id:number,personId?:number){
 const u=target(g,id),issue=contactIssue(g,u,personId);if(issue||!u)return issue;
 if(u.prisoner||g.isFoe(0,u.team))return 'They will not agree to a peaceful exchange';
 if(!u.carryType||u.carry<=0)return 'They have no carried goods to offer';
 if(u.trade||u.tributeJourney||u.envoy||u.visit||u.coastalVoyageId!==undefined||hasTaskCommitment(u))return 'These goods belong to an ongoing journey or protected duty';
 if(!g.state.buildings.some(b=>b.team===0&&b.type==='townhall'&&g.finished(b)))return 'You need a finished town hall to host a trade';
 return null;
}
function inviteContactTrade(g:Game,u:Unit,personId?:number):ContactOutcome{
 const issue=inviteContactTradeIssue(g,u.id,personId);if(issue)return {accepted:false,reason:issue};
 const hall=g.state.buildings.find(b=>b.team===0&&b.type==='townhall'&&g.finished(b))!;
 g.interruptMission(u);beginSettlementJourney(g,u,hall);u.visit={phase:'outbound',wait:0};u.order='move';u.node=null;u.target=null;u.tx=hall.x;u.tz=hall.z;u.job=null;u.jobLock=false;u.stuckT=0;u.workReason='Invited to trade at your village';
 return {accepted:true,reason:`${g.tribe(u.team).name}'s trader is walking to the middle of your village to trade.`};
}
/** Visible local conditions only: no hidden foreign stock or off-screen force. */
export function contactSafety(g:Game,id:number){const u=target(g,id);if(!u)return 'The person has left this meeting';const relation=g.isFoe(0,u.team)?'Relations are hostile. ':(g.tribe(u.team).trust||0)>=CONTACT_RULES.trustingThreshold?'Relations are trusting. ':'Trust is still limited. ';let hostile=0,armed=0;for(const p of g.state.units){if(p.hp<=0||!g.visibleAt(p.x,p.z)||Math.hypot(p.x-u.x,p.z-u.z)>CONTACT_RULES.riskMeters)continue;if(p.team===0&&armedAdult(g,p))armed++;else if(g.isFoe(0,p.team))hostile++;}return relation+(hostile?`${hostile} hostile ${hostile===1?'person is':'people are'} visible nearby; ${armed} armed villagers nearby.`:armed?`${armed} armed ${armed===1?'villager is':'villagers are'} nearby. No hostile party is currently visible here.`:'No armed villager or hostile party is currently visible nearby.');}
function returnPerson(g:Game,u:Unit,reason:string){g.interruptMission(u);u.recalled=true;u.stationOnArrival=false;u.order='return';u.target=null;u.node=null;u.job=null;u.jobLock=false;u.huntOnly=false;u.pillage=-1;u.attackDestination=null;u.workReason=reason;}
function exchangeContact(g:Game,u:Unit,optionId:string|undefined,personId?:number):ContactOutcome{
 const proposal=contactTradeOptions(g,u.id,personId),option=optionId?proposal.options.find(o=>o.id===optionId):proposal.options[0];if(!option){const give=optionId?.startsWith('visitor:')?optionId.slice(8) as ResKind:undefined;return {accepted:false,reason:proposal.reason||(give&&goods.includes(give)?visitorTradeIssue(g,u,give):null)||'This offer is no longer available'};}
 if(option.kind==='visitor')return acceptVisitorTrade(g,u.id,option.give!);
 const buyer=target(g,option.buyerId)!;const payment={amount:buyer.carry,kind:buyer.carryType!,food:buyer.carryFood},purchase={amount:u.carry,kind:u.carryType!,food:u.carryFood};
 returnPerson(g,buyer,'Carrying the exchanged goods home');returnPerson(g,u,'Exchange complete — taking payment home');
 buyer.carry=purchase.amount;buyer.carryType=purchase.kind;buyer.carryFood=purchase.kind==='food'?purchase.food:undefined;u.carry=payment.amount;u.carryType=payment.kind;u.carryFood=payment.kind==='food'?payment.food:undefined;
 const label=(kind:ResKind)=>kind==='wood'?'logs':kind;
 const reason=`Exchanged ${payment.amount} ${label(payment.kind)} for ${purchase.amount} ${label(purchase.kind)}. ${personName(buyer)} now carries the purchase home; village stores update on delivery.`;
 lifeEvent(g,0,`Trade: ${reason}`);return {accepted:true,reason};
}
function visitorLeaveIssue(g:Game,u:Unit|undefined,personId?:number){const issue=contactIssue(g,u,personId);if(issue||!u)return issue;if(u.prisoner)return 'Use Release prisoner to return home for someone in your custody';if(g.isFoe(0,u.team))return 'You cannot send an uncontrolled hostile party home';if((u.type!=='worker'||u.militia)&&!u.caravanArmed)return 'This armed party is not under your control';if(!u.visit&&Math.hypot(u.x-g.campOf(0).x,u.z-g.campOf(0).z)>CONTACT_RULES.visitorCampMeters)return 'They are not visiting your camp; you can send your own explorer home';if(u.trade||u.tributeJourney||u.envoy||u.escortId!==undefined||hasTaskCommitment(u))return 'This person has a protected journey or duty and cannot be dismissed as a visitor';if(!supplyDrops(g,u.team).some(home=>!!supplyApproach(g,u,home)))return 'This person has no reachable home camp; clear a route before asking them to return';return null;}
function contactActionsBase(g:Game,id:number,personId?:number){const u=target(g,id);return {attack:{reason:attackContactIssue(g,id,personId),consequences:verbConsequences(g,u,'attack')},demand:{reason:demandContactIssue(g,id)},rob:{reason:robContactIssue(g,id),consequences:verbConsequences(g,u,'rob')},interrogate:{reason:interrogateIssue(g,id),consequences:verbConsequences(g,u,'interrogate'),report:interrogationReport(g,id)},ransom:{reason:ransomIssue(g,id),consequences:verbConsequences(g,u,'ransom')},trader:isTraderUnit(g,u),conversation:CONTACT_TOPICS.map(topic=>({...topic,reason:questionIssue(g,u,personId,topic.id)})),capture:{reason:captureContactIssue(g,id),consequences:verbConsequences(g,u,'capture')},question:{reason:questionIssue(g,u,personId),report:lastContactReport(g,id)},trade:contactTradeOptions(g,id,personId),approach:{reason:approachContactTradeIssue(g,id,personId)},invite:{reason:inviteContactTradeIssue(g,id,personId)},safety:contactSafety(g,id),leave:{reason:visitorLeaveIssue(g,u,personId)},scout:u?speaker(g,u,personId):undefined,prisoner:!!u?.prisoner&&u.prisoner.captorTeam===0&&u.prisoner.phase!=='released'};}
/** The words a contact verb needs (languages games, L2 gates): the stated lock reason, or null. undefined/null when the feature is off. */
function wordsIssue(g:Game,u:Unit|undefined,gate:string){if(!u||!g.state.languages)return null;const other=u.prisoner?.originTeam??u.team;return other!==0?resolveGate(g,other,`${gate}@${u.id}`)??null:null;}
/** Every contact verb with the reason it is blocked now. In languages games the lock reasons of the tier gates (performContactAction refuses the same ones) are shown here too. */
export function contactActions(g:Game,id:number,personId?:number){
 const a=contactActionsBase(g,id,personId);if(!g.state.languages)return a;const u=target(g,id);
 const lock=(gate:string,reason:string|null)=>reason??wordsIssue(g,u,gate);
 const question=lock('contact:question',a.question.reason);
 return {...a,
  question:{...a.question,reason:question},
  conversation:a.conversation.map(t=>({...t,reason:t.reason??wordsIssue(g,u,'contact:question')})),
  interrogate:{...a.interrogate,reason:lock('contact:interrogate',a.interrogate.reason)},
  ransom:{...a.ransom,reason:lock('contact:ransom',a.ransom.reason)},
  invite:{...a.invite,reason:lock('contact:invite-trade',a.invite.reason)}};
}
function finishEncounterAction(g:Game,id:number){if(g.state.encounter?.stranger===id){const resume=g.state.encounter.resume;g.state.encounter=undefined;g.state.paused=!resume;}}
/** Shared UI controller: blocked actions do not interrupt a mission or close
 * the contact; accepted travel commands resume the same physical simulation. */
export function performContactAction(g:Game,action:ContactAction,id:number,personId?:number,optionId?:string):ContactOutcome{
 const u=target(g,id);if(!u)return {accepted:false,reason:'This person is no longer present'};let result:ContactOutcome;const other=u.prisoner?.originTeam??u.team;
 {const lang=other!==0?resolveGate(g,other,`contact:${action}@${u.id}`):undefined;if(lang){g.banner(lang,5);return {accepted:false,reason:lang};}} // languages games (L2): actions that need words, by tier
 if(action==='attack')result=beginContactAttack(g,u,personId);
 else if(action==='demand')result=beginContactDemand(g,u);
 else if(action==='capture')result=beginContactCapture(g,u);
 else if(action==='rob')result=beginContactDemand(g,u,true);
 else if(action==='interrogate'){const issue=interrogateIssue(g,id);result=issue?{accepted:false,reason:issue}:interrogateCaptive(g,id,0);}
 else if(action==='ransom'){const issue=ransomIssue(g,id);result=issue?{accepted:false,reason:issue}:proposeRansom(g,id,0);}
 else if(action==='question')result=questionPerson(g,u,personId,optionId||'overview');
 else if(action==='decline-trade')result=declineVisitorVisit(g,u.id);
 else if(action==='trade')result=exchangeContact(g,u,optionId,personId);
 else if(action==='approach-trade')result=approachContactTrade(g,u,personId);
 else if(action==='invite-trade')result=inviteContactTrade(g,u,personId);
 else if(action==='release-prisoner'){const accepted=!!u.prisoner&&u.prisoner.captorTeam===0&&releasePrisoner(g,id);result={accepted,reason:accepted?'Released to walk home with their belongings and remaining provisions':'This person is not in your custody'};}
 else if(action==='ask-visitor-leave'){const issue=visitorLeaveIssue(g,u,personId);if(issue)result={accepted:false,reason:issue};else{returnPerson(g,u,'Leaving by request — taking belongings home');result={accepted:true,reason:'The visitor is walking home with the same belongings'};}}
 else {const own=speaker(g,u,personId);if(!own)result={accepted:false,reason:'Your explorer is no longer present at this meeting'};else if(!supplyDrops(g,0).some(home=>!!supplyApproach(g,own,home)))result={accepted:false,reason:'Your explorer has no reachable home cache; clear a route or crossing first'};else{returnPerson(g,own,'Returning home from first contact with existing provisions');own.order='move';result={accepted:true,reason:`${personName(own)} is returning to your camp; the foreign person remains independent`};}}
 if(result.accepted&&other!==0)notifySocietyEvent(g,{kind:'meeting',team:0,other,action,unitId:u.id});
 if(result.accepted&&(action==='trade'||action==='decline-trade'))finishEncounterAction(g,id);
 if(result.accepted&&['attack','demand','rob','capture','release-prisoner','ask-visitor-leave','send-scout-home','invite-trade'].includes(action))finishEncounterAction(g,id);g.banner(result.reason,5);return result;
}

function attackParty(g:Game,u:Unit,personId?:number){const armed=captureParty(g,u);if(armed.length)return armed;const own=speaker(g,u,personId);return own&&!hasTaskCommitment(own)&&own.escortId===undefined&&own.conflictIntent!=='occupy'?[own]:[];}
export function attackContactIssue(g:Game,id:number,personId?:number){const u=target(g,id);if(!u)return 'This person is no longer present';if(u.team===0||u.prisoner)return 'Use custody and release actions for a person under your control';if(isDependent(g,u))return 'Children are protected from this contact attack order';if(!g.visibleAt(u.x,u.z))return 'Reach and see this person first';if(!attackParty(g,u,personId).length)return 'Bring an available adult to give a physical attack order';return null;}
function beginContactAttack(g:Game,u:Unit,personId?:number):ContactOutcome{const issue=attackContactIssue(g,u.id,personId);if(issue)return {accepted:false,reason:issue};const party=attackParty(g,u,personId),selected=g.state.units.map(p=>({u:p,selected:p.selected})),building=g.state.selBld;g.clearSelect();for(const p of party)p.selected=true;g.issueAttack(u);for(const p of party){p.pillage=-1;p.attackDestination=null;p.returnAfterCombat=undefined;p.contactAttackTargetId=u.id;p.workReason='Approaching to attack this person';}for(const p of selected)p.u.selected=p.selected;g.state.selBld=building;return {accepted:true,reason:'A real attack is ordered; the person may resist, escape or be killed'};}
export function robContactIssue(g:Game,id:number){
 const u=target(g,id);if(!u)return 'This person is no longer present';if(u.team===0||u.prisoner)return 'Use custody actions for someone under your control';if(isDependent(g,u))return 'Children cannot be robbed';
 if(!traderConsequencesEnabled(g))return 'Taking cargo by force is switched off; use Demand';
 if(!(u.carryType&&u.carry>0)&&!heldItems(u)&&!heldGear(g,u).total)return 'This person carries nothing to take';if(!g.visibleAt(u.x,u.z))return 'Reach and see this person first';
 if(!captureParty(g,u).some(p=>p.carry===0&&heldItems(p)===0))return 'No free armed adult with empty hands can reach this meeting';return null;
}
function takeContactLoad(taker:Unit,victim:Unit){
 const kind=victim.carryType;
 if(!kind||victim.carry<=0||taker.carry>0&&taker.carryType!==kind)return null;
 const amount=Math.min(victim.carry,carryingCapacity(taker,kind)-taker.carry);
 if(!(amount>0))return null;
 if(kind==='food'&&(victim.carryFoodLots||taker.carryFoodLots)){
  const lots=carriedFoodLots(taker);
  const taken=withdrawCarriedFood(victim,amount);
  if(!taken)return null;
  for(const food of FOOD_KINDS){
   const units=taken[food];
   if(units)lots[food]=(lots[food]??0)+units;
  }
  setCarriedFood(taker,lots);
 }else{
  taker.carry+=amount;taker.carryType=kind;taker.carryFood=kind==='food'?victim.carryFood:undefined;
  victim.carry-=amount;
  if(victim.carry===0){victim.carryType=null;victim.carryFood=undefined;}
 }
 return {kind,amount};
}
/** Exact transfer of what the victim's own hands hold (resource load and bulk items) into the robber's hands. Returns a label or null. */
function robCargo(g:Game,robber:Unit,victim:Unit):string|null{
 if(!stolenMarkRoom(g,robber))return null;const took:string[]=[];
 const load=takeContactLoad(robber,victim);
 if(load)took.push(`${Math.round(load.amount*10)/10} ${load.kind==='wood'?'logs':load.kind}`);
 let room=8-heldItems(robber);
 for(const kind of PARCEL_ITEMS){const have=victim.itemCargo?.[kind]||0,n=Math.min(have,room);if(!(n>0))continue;robber.itemCargo={...robber.itemCargo,[kind]:(robber.itemCargo?.[kind]||0)+n};victim.itemCargo![kind]=have-n;if(victim.itemCargo![kind]!<=0)delete victim.itemCargo![kind];room-=n;took.push(`${n} ${kind}`);}
 if(victim.itemCargo&&!Object.values(victim.itemCargo).some(n=>(n||0)>0))victim.itemCargo=undefined;
 if(!took.length)return null;
 if(victim.carry===0&&victim.seedSamples){robber.seedSamples={...robber.seedSamples};for(const [crop,count]of Object.entries(victim.seedSamples))robber.seedSamples[crop as keyof typeof robber.seedSamples]=(robber.seedSamples[crop as keyof typeof robber.seedSamples]||0)+(count||0);victim.seedSamples=undefined;}
 markStolenLoad(g,robber,victim.team);if(!beginLootReturn(g,robber,victim.team))returnPerson(g,robber,'Carrying taken goods home');
 return took.join(', ');
}
export function interrogateIssue(g:Game,id:number){
 const u=target(g,id);if(!u||!u.prisoner||u.prisoner.captorTeam!==0||u.prisoner.phase==='released')return 'Hold this person in custody first';
 if(u.prisoner.phase!=='custody')return 'Questioning waits until the escort reaches custody';
 if(captiveIntel(g,0).some(i=>i.prisonerId===id))return 'Already questioned; they have nothing more to tell';
 if(g.state.captiveDealings?.interrogations.some(i=>i.prisonerId===id&&i.captorTeam===0))return 'Questioning under guard';return null;
}
export function ransomIssue(g:Game,id:number){
 const u=target(g,id);if(!u||!u.prisoner||u.prisoner.captorTeam!==0||u.prisoner.phase==='released')return 'Hold this person in custody first';
 if(u.prisoner.phase!=='custody')return 'A ransom can be named once the escort reaches custody';if(!g.tribe(u.prisoner.originTeam)?.alive)return 'Their society no longer exists to pay';
 if(g.state.captiveDealings?.ransoms.some(r=>r.prisonerId===id&&['proposed','pickup','carrying'].includes(r.phase)))return 'A ransom for this person is already pending';return null;
}
/** What questioning produced, as short lines (home as it was at capture, plus what a trader carried). */
export function interrogationReport(g:Game,id:number):string[]{
 const i=captiveIntel(g,0).find(x=>x.prisonerId===id);if(!i)return [];const k=i.knowledge;if(!k)return ['They knew nothing useful'];
 const u=g.state.units.find(p=>p.id===id),from=u?{x:u.x,z:u.z}:k.home||{x:0,z:0},lines:string[]=[];
 if(k.home)lines.push(`Home hall lay ${Math.round(Math.hypot(k.home.x-from.x,k.home.z-from.z))} m away: about ${k.homeResidents} people, ${k.homeArmed} armed, ${k.homeFood} food, ${k.homeWood} logs (as they left)`);
 return [...lines,...traderKnowledgeLines(g,k.trade,from)];
}
/** Consequences each hostile verb carries, shown as icons. */
export function verbConsequences(g:Game,u:Unit|undefined,verb:'attack'|'capture'|'rob'|'interrogate'|'ransom'):ConsequenceTag[]{
 if(!u)return [];const witnessed=g.state.units.some(w=>w.hp>0&&w.team===u.team&&w.id!==u.id&&Math.hypot(w.x-u.x,w.z-u.z)<=45);
 if(verb==='attack')return ['war',...(witnessed?['witness' as const]:[]),'grievance'];
 if(verb==='rob')return ['war','loot',...(witnessed?['witness' as const]:[]),'grievance'];
 if(verb==='capture')return ['war','custody',...(witnessed?['witness' as const]:[]),'grievance'];
 if(verb==='ransom')return ['ransom'];return ['custody'];
}
export function demandContactIssue(g:Game,id:number){const u=target(g,id);if(!u)return 'This person is no longer present';if(u.team===0||u.prisoner)return 'Use custody actions for someone under your control';if(isDependent(g,u))return 'Children cannot be threatened for supplies';if(!u.carryType||u.carry<=0)return 'This person has no carried goods to demand';if(!g.visibleAt(u.x,u.z))return 'Reach and see this person first';if(!captureParty(g,u).some(p=>p.carry===0))return 'No free armed adult with carrying capacity can reach this meeting';return null;}
function beginContactDemand(g:Game,u:Unit,forced=false):ContactOutcome{
 const issue=forced?robContactIssue(g,u.id):demandContactIssue(g,u.id);if(issue)return {accepted:false,reason:issue};
 const defenders=g.state.units.filter(p=>p.team===u.team&&p.hp>0&&!p.prisoner&&!isDependent(g,p)&&(p.militia||!['worker','leader'].includes(p.type))&&g.visibleAt(p.x,p.z)&&Math.hypot(p.x-u.x,p.z-u.z)<=PRISONER_RULES.defenderRadiusMeters).length;
 const party=captureParty(g,u).filter(p=>p.carry===0&&(!forced||heldItems(p)===0)).sort((a,b)=>Math.hypot(a.x-u.x,a.z-u.z)-Math.hypot(b.x-u.x,b.z-u.z)).slice(0,Math.min(CONTACT_RULES.maximumDemandGuards,Math.max(1,Math.ceil(defenders*PRISONER_RULES.superiorityRatio))));
 for(const p of party){g.interruptMission(p);p.contactDemand={targetId:u.id,lastTimeSeconds:g.state.time,...(forced?{forced:true as const}:{})};p.order='hold';p.pillage=-1;p.node=null;p.target=null;p.huntOnly=false;p.workReason=forced?'Approaching to take their cargo by force':'Approaching to demand the actual carried goods';}
 return {accepted:true,reason:forced?`${party.length} armed ${party.length===1?'adult is':'adults are'} closing in to take the cargo; defenders will resist`:`${party.length} armed ${party.length===1?'adult is':'adults are'} approaching; the person may refuse or yield their carried goods`};
}
export function contactYieldingTo(g:Game,u:Unit,team:number){
 // Explicit repatriation grants safe conduct from the releasing society until
 // home arrival. Escapes clear repatriating; a new explicit attack revokes it.
 const released=u.repatriating===true&&(u.prisoner?u.prisoner.phase==='released'&&u.prisoner.captorTeam===team:team===0);
 return (released||u.contactSurrender?.team===team&&u.contactSurrender.until>g.state.time)&&!(u.order==='attack'&&u.target?.team===team);
}
/** Called by the existing per-step encounter hook, including already-known
 * contacts. Jobs remain on real actors and survive interruption/save/load. */
function tickContactOrders(g:Game){
 for(const p of g.state.units){
  if(p.contactSurrender&&p.contactSurrender.until<=g.state.time)p.contactSurrender=undefined;
  if(p.contactAttackTargetId!==undefined){const person=target(g,p.contactAttackTargetId);if(!person||person.team===p.team||person.prisoner){p.contactAttackTargetId=undefined;if(p.hp>0){if(p.militia)queueStandDown(g,p);else returnPerson(g,p,'Contact attack ended — returning with existing belongings');}}else if(!g.visibleAt(person.x,person.z)){p.order='hold';p.target=null;p.workReason='Lost sight of the person — search or withdraw';}else if(person.shelterId!==undefined){p.order='hold';p.target=null;p.workReason='The person reached shelter — choose another order or withdraw';}}
  const work=p.contactDemand;if(!work||p.hp<=0)continue;const dt=Math.max(0,Math.min(.34,g.state.time-work.lastTimeSeconds));work.lastTimeSeconds=g.state.time;if(!dt)continue;
  const person=target(g,work.targetId);if(!person||person.team===p.team||person.prisoner||(work.forced?!(person.carryType&&person.carry>0)&&!heldItems(person)&&!heldGear(g,person).total:!person.carryType||person.carry<=0)){p.contactDemand=undefined;p.workReason='The person or carried goods are no longer available';continue;}
  if(p.emergency||p.order==='attack'&&p.target){p.contactDemand=undefined;p.workReason='The demand was interrupted by actual combat';continue;}
  if(Math.hypot(p.x-person.x,p.z-person.z)>CONTACT_RULES.exchangeMeters){const spot=g.nearestWalk(p,person.x,person.z);if(!spot||!g.workBoard.connected(g,p.x,p.z,spot.x,spot.z)){p.workReason='Demand approach blocked — clear a reachable route';continue;}p.tx=spot.x;p.tz=spot.z;p.order='hold';g.steer(p,dt);continue;}
  const force=g.state.units.filter(a=>armedAdult(g,a)&&Math.hypot(a.x-person.x,a.z-person.z)<=PRISONER_RULES.surrenderRadiusMeters).length;
  const defenders=g.state.units.filter(a=>a.team===person.team&&a.hp>0&&!a.prisoner&&!isDependent(g,a)&&(a.militia||!['worker','leader'].includes(a.type))&&Math.hypot(a.x-person.x,a.z-person.z)<=PRISONER_RULES.defenderRadiusMeters).length;
  if(force<Math.max(1,defenders*PRISONER_RULES.superiorityRatio)&&g.state.units.some(a=>a!==p&&a.hp>0&&armedAdult(g,a)&&a.contactDemand?.targetId===person.id&&Math.hypot(a.x-person.x,a.z-person.z)>PRISONER_RULES.surrenderRadiusMeters)){p.workReason='Waiting for the approaching guards before making the demand';continue;}
  g.makeHostile(person.team);
  if(force<Math.max(1,defenders*PRISONER_RULES.superiorityRatio)){p.contactDemand=undefined;p.order='hold';p.workReason='They refused the demand; armed companions resist';raiseAttackAlarm(g,person,p.team);lifeEvent(g,0,`${personName(person)} refused a demand for carried goods; nearby defenders resisted.`);continue;}
  if(work.forced){p.contactDemand=undefined;noteTraderIncident(g,person,'robbed');const cargo=robCargo(g,p,person),gear=robGear(g,p,person),took=[cargo,...gear].filter(Boolean).join(', ');if(!took){p.workReason='Nothing could be taken';continue;}if(!cargo)returnPerson(g,p,'Carrying taken gear home');returnPerson(g,person,'Robbed — withdrawing with what is left');person.contactSurrender={team:p.team,until:g.state.time+CONTACT_RULES.yieldSeconds};lifeEvent(g,0,`${personName(person)} was robbed of ${took}; the taker carries it home and its owner may pursue.`);continue;}
  const load=takeContactLoad(p,person);
  if(!load){p.contactDemand=undefined;p.workReason='Nothing could be carried';continue;}
  const {kind,amount}=load;
  if(person.carry===0&&person.seedSamples){p.seedSamples={...p.seedSamples};for(const [crop,count]of Object.entries(person.seedSamples))p.seedSamples[crop as keyof typeof p.seedSamples]=(p.seedSamples[crop as keyof typeof p.seedSamples]||0)+(count||0);person.seedSamples=undefined;}
  p.contactDemand=undefined;returnPerson(g,p,'Carrying demanded goods home');returnPerson(g,person,'Yielded carried goods — withdrawing with remaining belongings');person.contactSurrender={team:p.team,until:g.state.time+CONTACT_RULES.yieldSeconds};lifeEvent(g,0,`${personName(person)} yielded ${amount} ${kind}; a real carrier is bringing the goods home.`);
 }
}
export function validContactState(value:unknown){if(!value||typeof value!=='object')return false;const s=value as {units?:Unit[];nextId?:number;time?:number;tribes?:unknown[]};if(!Array.isArray(s.units))return false;for(const u of s.units){if(!u||typeof u!=='object'||Array.isArray(u))return false;if(u.contactDemand!==undefined&&(!u.contactDemand||typeof u.contactDemand!=='object'||Array.isArray(u.contactDemand)))return false;if(u.contactSurrender!==undefined&&(!u.contactSurrender||typeof u.contactSurrender!=='object'||Array.isArray(u.contactSurrender)))return false;for(const id of [u.contactDemand?.targetId,u.contactAttackTargetId])if(id!==undefined&&(!Number.isSafeInteger(id)||id<1||id>=Number(s.nextId)||id===u.id||u.team!==0))return false;if(u.contactDemand&&(!Number.isFinite(u.contactDemand.lastTimeSeconds)||u.contactDemand.lastTimeSeconds<0||u.contactDemand.lastTimeSeconds>Number(s.time)))return false;if(u.contactSurrender&&(!Number.isInteger(u.contactSurrender.team)||u.contactSurrender.team<0||u.contactSurrender.team>=Number(s.tribes?.length)||u.contactSurrender.team===u.team||!Number.isFinite(u.contactSurrender.until)||u.contactSurrender.until<0||u.contactSurrender.until>Number(s.time)+CONTACT_RULES.yieldSeconds+.001))return false;}return validTraderIncidentState(value);}
