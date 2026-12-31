import {boldOdds,temperOf} from './temper';
import {lifeEvent} from './communities';
import {LANDING,embarkHost,seaWay} from './sea/landings';
import {assignGuardDuty} from './guardDuty';
import {isLeaving} from './battleState';
import {dismissHost,marchAsHost} from './battle';
import {governsItself} from './warLead';
import {armFromStock} from './armingCall';
import {acceptCapitulation,capitulationOffers} from './capitulation';
import {integrateOccupiedVillage} from './conflictIntent';
import {strategyOf} from './strategy/state';
import {assignFormation,formationOf,disbandFormation} from './combatDoctrine';
import {observeDefence,posture} from './fieldIntel';
import {knownStructures} from './structureKnowledge';
import {hasTaskCommitment} from './workCommitments';
/** Rival invasions (R1). A rival society that has grown strong picks a target it knows (the player or another society) from relative
 * strength, distance, grievance and opportunity, and runs a campaign the player can see coming:
 *
 *   scouting  a real resident walks to the edge of the target village and is seen there ("scouts watching the village");
 *   demand    (player only, not already at war) an ultimatum: hand over goods or face war; the player pays or refuses in Neighbour relations;
 *   declared  war is declared with a stated preparation time; the rival arms its own adults (war footing raises its army target);
 *   marching  its armed adults (and, when short, levies of unarmed adults) march on the target hall using the ordinary mass-raid order;
 *   siege     they fight at the hall; the existing capitulation, war-goal and siege-ram rules run unchanged. A party whose war goal is to
 *             hold the hall occupies it and, once held unopposed, captures it (local community handover of the hall and its camp buildings);
 *             otherwise they burn it down by ordinary combat damage;
 *   ended     won (hall captured or burned), appeased (demand paid), withdrawn (beaten back, timed out, or peace made).
 *
 * Nothing is spawned or created: armies are the rival's existing adults, tribute is the player's real stock, capture is the existing handover.
 * Treaties are honoured: allies, puppets/tributaries, signed peace (compactUntil), the ceasefire/recovery window and the directed society
 * peace window all veto a campaign, and peace made mid-campaign sends the army home. Difficulty scales every timing and threshold.
 * Old saves: `state.rivalInvasion` is optional; absent means no campaign yet. Per-tick cost: one pass over a handful of army ids per second,
 * one target review per rival per minute.
 *
 * Hooks: later systems (settlement drift / secession, language and contact) adjust a pair's appetite for war through
 * registerInvasionModifier; nothing in this file implements them. */
import type {Game} from './sim';
import type {Building,Unit} from './types';
import {isDependent,reserveSeconds} from './settlement';
import {difficultyId,rivalDifficulty,type Difficulty} from './difficulty';
import {rivalProfile} from './rivalCompetence';
import {societyPower,TOWN_SEEN_FROM} from './rivalConquest';
import {knownSettlementSite} from './barter';
import {societyRelation,declareSocietyHostility,recordedGrievance} from './societyRelations';
import {inFrontierGrace} from './antagonism';
import {alliesOf} from './alliances';
import {receiveFood,readyFoodStock} from './pantry';
import {queueStandDown} from './demobilization';
import {prepareOwnedHandover} from './communityHandover';
import {CONFLICT_RULES,type OccupationControl} from './conflictIntent';
import {aimAgainst,goalFor,AIM_WORDS,WAR_AIMS,type WarAim} from './campaign/aims';
import {agreeSocietyTruce} from './societyRelations';
import {countCampaign,lostTo,openAccount} from './campaign/account';
import './campaign/terms';
import './campaign/relief';
import {alliedHope,waitsForAllies} from './campaign/allied';
import {learnPlan,PLANS,type SiegePlan} from './campaign/tactics';
import {yearSecondsOf} from './calendarPacing';
import {rulerOf} from './rulersRuntime';
import {makeTrain,trainReady,waitsForMeans,MEANS} from './siege/means';
import {heartOfHost,townInReach,leadHost,leaveHost,meetHost,ofHost,type HostStage} from './campaign/host';
import type {ObservedSettlement} from './settlementKnowledge';

export type InvasionPhase='scouting'|'demand'|'declared'|'marching'|'siege'|'won'|'appeased'|'withdrawn';
export type InvasionCampaign={id:number;team:number;target:number;hallId:number;x:number;z:number;phase:InvasionPhase;since:number;createdAt:number;
 reason:string;/** what it is for (campaign/aims.ts) */aim?:WarAim;/** goods were carried off */loot?:boolean;/** of the host */fallen?:number;/** left in the taken town */garrison?:number;survey?:{at:number;power:number;armed:number};delivered?:boolean;scoutId?:number;seen?:boolean;demand?:{food:number;wood:number;expires:number};prepareUntil?:number;armyIds:number[];initialArmy:number;
 /** where a host that came by ship set foot */shore?:{x:number;z:number};/** where the host stands in its march (campaign/host.ts) */stage?:HostStage;stageAt?:number;leg?:number;camp?:{x:number;z:number};stormAt?:number;/** how the general means to take the town (campaign/tactics.ts) */plan?:SiegePlan;planAt?:number;feint?:number[];feintAt?:number;badSince?:number;/** when the town last went out to meet it */sallied?:number;/** allies already called to this war (campaign/allied.ts) */asked?:number[];/** scouts sent so far */scouts?:number;/** when the last one was found missing */scoutGone?:number;/** the least way he has had left, and since when */scoutLeft?:number;scoutLeftAt?:number;
 arrivedAt?:number;absentSeconds?:number;endedAt?:number;outcome?:string;warned?:number};
export type InvasionState={version:1;campaigns:InvasionCampaign[];nextReview?:Record<string,number>;cooldown?:Record<string,number>};

/** Per-difficulty knobs. `first` is the earliest world second a campaign may start without grievance; `need` the power ratio over the target's
 * home defence; `prep` seconds between declaration and march; `demand` seconds to answer an ultimatum; `force` share of adults sent. */
export type InvasionTuning={enabled:boolean;first:number;need:number;prep:number;demand:number;scout:number;force:number;guards:number;cooldown:number;weakBonus:number;siegeMax:number};
export const INVASION_DIFFICULTY:Record<Difficulty,InvasionTuning>={
 'super-easy':{enabled:false,first:7200,need:2.4,prep:600,demand:600,scout:240,force:.3,guards:.3,cooldown:3600,weakBonus:0,siegeMax:300},
 easy:{enabled:true,first:4200,need:1.9,prep:420,demand:600,scout:180,force:.35,guards:.25,cooldown:2700,weakBonus:.15,siegeMax:420},
 normal:{enabled:true,first:2700,need:1.45,prep:300,demand:480,scout:150,force:.45,guards:.2,cooldown:1800,weakBonus:.3,siegeMax:600},
 hard:{enabled:true,first:1800,need:1.2,prep:240,demand:300,scout:120,force:.55,guards:.15,cooldown:1200,weakBonus:.4,siegeMax:720},
 survival:{enabled:true,first:1400,need:1.05,prep:200,demand:210,scout:100,force:.6,guards:.12,cooldown:900,weakBonus:.5,siegeMax:840},
 apocalypse:{enabled:true,first:1000,need:.95,prep:160,demand:150,scout:90,force:.65,guards:.1,cooldown:700,weakBonus:.6,siegeMax:900},
};
export const INVASION_RULES={version:1,reviewSeconds:60,minAdults:8,minArmy:4,/** less than this at home and nobody can be spared; short of plenty, a host goes for the stores of others (campaign/aims.ts) */minFoodSeconds:120,reachBase:500,reachPerMilitary:700,
 /** grievance at which a wronged rival may start early (after graceSeconds) */grievanceEarly:.45,graceSeconds:900,
 /** warning the player gets before their own council's host leaves */noticeSeconds:60,/** strength over the scouted defence a commander wants, and the most of the adults it may take */hostMargin:2.2,hostShare:.7,/** an unarmed grown person sent along, against one who fights at home for .9 */levyWorth:.75,/** years two peoples keep the peace after a war was fought out */quietYears:1.5,/** left behind in a taken town */garrisonShare:.3,garrisonMin:2,
 arriveMeters:60,autoAnswerSeconds:60,siegeMeters:55,/** a host that has lost this much of itself goes home */routedShare:.35,absentLimit:120,/** scouts sent before the plan is dropped */scouts:3,/** waits this long for somebody to be free to go */scoutWait:120,/** what a town is reckoned at that nobody has come back from */unseenPower:10,/** how slowly a scout may walk before he is given up, metres a second */scoutPace:.8,/** no nearer to where he is going for this long: he will not come */scoutStalls:120,scoutStandMeters:45,scoutRings:[22,34,46,58,74,92],/** from here a shut town can still be counted from outside */scoutSees:96,demandShare:.25,demandMin:30,demandMax:400,
 maxCampaigns:64,maxArmy:96,minimumScore:0} as const;
const R=INVASION_RULES;
const LIVE:InvasionPhase[]=['scouting','demand','declared','marching','siege'];

import {invasionModifiers as modifiers,registerInvasionModifier,type InvasionModifier} from './invasionModifiers';
export {registerInvasionModifier};export type {InvasionModifier};

const st=(g:Game)=>g.state as Game['state']&{rivalInvasion?:InvasionState;occupations?:OccupationControl[]};
const root=(g:Game)=>st(g).rivalInvasion??=(st(g).rivalInvasion={version:1,campaigns:[]});
const dist=(a:{x:number;z:number},b:{x:number;z:number})=>Math.hypot(a.x-b.x,a.z-b.z);
const armed=(u:Unit)=>!!u.militia||!['worker','leader'].includes(u.type);
export const invasionTuning=(g:Game)=>INVASION_DIFFICULTY[difficultyId(g.state.difficulty)];
const name=(g:Game,t:number)=>g.tribe(t)?.name??'A neighbour';
export function activeCampaign(g:Game,team:number){return st(g).rivalInvasion?.campaigns.find(c=>c.team===team&&LIVE.includes(c.phase));}
export function campaignsAgainst(g:Game,target:number){return (st(g).rivalInvasion?.campaigns||[]).filter(c=>c.target===target&&LIVE.includes(c.phase));}
/** War footing: while a rival prepares or fights a campaign its army target rises to this many armed adults (read by rivalMilitaryTarget). */
export function invasionArmyBonus(g:Game,team:number){
 const c=activeCampaign(g,team);if(!c)return 0;
 const adults=g.state.units.filter(u=>u.team===team&&u.hp>0&&!u.prisoner&&!isDependent(g,u)).length;
 return Math.ceil(adults*invasionTuning(g).force);
}

/** Treaties and standing that forbid a campaign. Pure read. */
export function invasionVeto(g:Game,team:number,target:number):string|null{
 if(target===team||target===3||!g.tribe(target)?.alive)return 'No living target';
 if(alliesOf(g,team).includes(target))return 'Allied';
 if(target===0||team===0){
  const t=g.tribe(team||target); // the treaty is written on the neighbour's side, whoever would march
  if(t.ally&&!t.hostile)return 'Allied';
  if(t.peaceTerm==='puppet'||t.peaceTerm==='tribute'&&!t.hostile)return 'Bound by treaty terms';
  if((t.compactUntil||0)>g.state.time&&!t.hostile)return 'Signed peace or ceasefire still holds'; // agreeTruce (white peace, ceasefire, paid demand) sets compactUntil
  if(t.tribute&&!t.hostile)return 'Paying tribute';
 }else{
  const a=societyRelation(g,team,target),b=societyRelation(g,target,team);
  if(a.peaceUntil>g.state.time&&b.peaceUntil>g.state.time)return 'Peace window';
  if(g.isAlly(team)&&g.isAlly(target))return 'Shares an alliance with the player';
 }
 if((st(g).rivalInvasion?.cooldown?.[`${team}:${target}`]??0)>g.state.time)return 'Recovering from the last campaign';
 for(const m of modifiers)if(m(g,team,target)===-Infinity)return 'Relationship forbids war';
 return null;
}
/** The target's hall as this rival knows it. Player halls are learnt like rival halls: one of its own people has to have come near enough to see it. Writes the ordinary observed-settlement memory. */
export function notePlayerSite(g:Game,team:number){
 const radius=TOWN_SEEN_FROM;
 const halls=g.state.buildings.filter(b=>b.team===0&&b.type==='townhall'&&b.hp>0&&g.finished(b));if(!halls.length)return false;
 const mine:{id:number;x:number;z:number}[]=[];for(const u of g.state.units)if(u.team===team&&u.hp>0&&!u.prisoner)mine.push(u);for(const b of g.state.buildings)if(b.team===team&&b.hp>0)mine.push(b);
 const memories=g.state.observedSettlements??=[];let wrote=false;
 for(const hall of halls){
  let best:{id:number}|undefined,d=Infinity;for(const a of mine){const e=dist(a,hall);if(e<d){d=e;best=a;}}
  if(!best||d>radius)continue;
  const fact:ObservedSettlement={version:1,observer:team,owner:0,siteId:hall.id,x:hall.x,z:hall.z,observedAt:g.state.time,witnessId:best.id,active:true};
  const i=memories.findIndex(m=>m.observer===team&&m.siteId===hall.id);if(i>=0)memories[i]=fact;else if(memories.length<1024)memories.push(fact);else continue;wrote=true;
 }
 return wrote;
}
function targetHall(g:Game,team:number,target:number):Building|undefined{
 const site=knownSettlementSite(g,target,team);if(!site)return undefined;
 // The remembered site must still be a standing hall of that society to be worth a campaign; a burnt-out site is not a target.
 return g.state.buildings.find(b=>b.type==='townhall'&&b.team===target&&b.hp>0&&dist(b,site)<12)??undefined;
}
export type InvasionChoice={target:number;hall:Building;score:number;ratio:number;need:number;grievance:number;weak:number;distance:number;reason:string};
export type InvasionAssessment={choice?:InvasionChoice;blocked?:string;considered:{target:number;why:string;score?:number;ratio?:number}[]};
/** Pure read (apart from refreshing the rival's memory of the player's hall): the best target, or why none. */
/** The first years are wild ones, for the player's people as for all others. */
export const EARLY_WARS=.22;
export const firstWarAt=(g:Game)=>invasionTuning(g).first*EARLY_WARS;
/** The earliest any host of this people may be raised: the world's first war years, and rest after its last campaign. */
export function warBegins(g:Game,team:number):number{return Math.max(invasionTuning(g).first*EARLY_WARS,g.tribe(team).recoveryUntil||0);}
export function assessInvasion(g:Game,team:number):InvasionAssessment{
 const T=invasionTuning(g),considered:InvasionAssessment['considered']=[];
 const blocked=(why:string):InvasionAssessment=>({blocked:why,considered});
 if(!T.enabled)return blocked('Rival invasions are off at this difficulty');
 if(!governsItself(g.state,team)||!g.tribe(team)?.alive)return blocked('This people does not lead its own wars');
 if(activeCampaign(g,team))return blocked('A campaign is already under way');
 const busy=new Set((st(g).rivalInvasion?.campaigns||[]).filter(c=>LIVE.includes(c.phase)&&c.target===0).map(c=>c.target)); // fairness: one invasion of the player at a time
 const home=g.state.buildings.find(b=>b.team===team&&b.type==='townhall'&&b.hp>0);if(!home)return blocked('No home hall');
 const adults=g.state.units.filter(u=>u.team===team&&u.hp>0&&!u.prisoner&&!isDependent(g,u));
 if(adults.length<R.minAdults)return blocked(`Fewer than ${R.minAdults} adults`);
 if(reserveSeconds(g,team)<R.minFoodSeconds)return blocked('Too little food to campaign');
 const prof=rivalProfile(g,team),military=prof?.military??.4,aggression=rivalDifficulty(g,team).aggression;
 const reach=R.reachBase+R.reachPerMilitary*military,mine=hostPower(g,team);
 if(team!==0)notePlayerSite(g,team);
 const mind=strategyOf(g.state,team);
 let best:InvasionChoice|undefined;
 for(const t of g.state.tribes){
  const target=t.id;if(target===team||target===3||!t.alive)continue;
  if(busy.has(target)){considered.push({target,why:'Another society is already invading'});continue;}
  const veto=invasionVeto(g,team,target);if(veto){considered.push({target,why:veto});continue;}
  const hall=lostTo(g,team,target).find(h=>knownSettlementSite(g,target,team))??targetHall(g,team,target)/* a town that was ours comes first */;if(!hall){considered.push({target,why:'Hall not known'});continue;}
  // The player's council goes to war only when its ruler has resolved on it, or, without such a ruler, to answer a deep wrong.
  if(team===0&&mind?.course[target]!=='take'&&(mind?.steps.length||!(g.isFoe(0,target)&&societyRelation(g,0,target).grievance>=R.grievanceEarly))){considered.push({target,why:'The council has not resolved on it'});continue;}
  const d=dist(home,hall);if(d>reach){considered.push({target,why:`Too far (${Math.round(d)} m > ${Math.round(reach)} m)`});continue;}
  const rel=societyRelation(g,team,target),grievance=target===0&&inFrontierGrace(g)?recordedGrievance(g,team,0):Math.max(rel.grievance,target===0?g.tribe(team).tension||0:0); // BF3: frontier tension cannot start an invasion of the player in years 0-1
  const early=grievance>=R.grievanceEarly&&g.state.time>=R.graceSeconds;
  const first=firstWarAt(g);if(g.state.time<first&&!early){considered.push({target,why:`Too early (${Math.round(g.state.time)} s < ${Math.round(first)} s)`});continue;}
  const style=posture(g,team);
  if(style==='trader'&&grievance<.52&&!g.isFoe(team,target)&&strategyOf(g.state,team)?.course[target]!=='take')continue; // a trading people still fights for what it cannot get otherwise
  // Last delivered estimate guides reconnaissance. Never read the remote army.
  const old=(st(g).rivalInvasion?.campaigns??[]).filter(c=>c.team===team&&c.hallId===hall.id&&c.delivered&&c.survey).at(-1)?.survey;
  const report=knownStructures(g,team,target).find(p=>p.site.id===hall.id);
  const power=report&&report.observedAt>(old?.at??-1)?report.defensePower:old?.power;
  const ratio=(mine+alliedHope(g,team,target,t=>hostPower(g,t)))/Math.max(.5,power??3);
  const weak=power!==undefined&&power<=3?T.weakBonus:0;
  const need=Math.max(.8,T.need-.25*military-weak-.3*grievance+(style==='conqueror'?-.15:style==='raider'?.2:0)+boldOdds(temperOf(g,team)));
  let score=(ratio-need)*1.5+grievance*1.2+weak+.25*(aggression-1)-d/reach*.6+(target===0?.1:0);
  for(const m of modifiers){const v=m(g,team,target);if(Number.isFinite(v))score+=v;}
  if(ratio<need&&g.state.time-Math.max(old?.at??0,report?.observedAt??0)<600){considered.push({target,why:`Not strong enough (${ratio.toFixed(2)} < ${need.toFixed(2)})`,score,ratio});continue;}
  // The whole host must be able to walk there (bridges count, open water does not).
  const walker=adults[0],spot=walker&&g.interactionSpot(walker,hall);
  // … or be carried there: a people with ships enough for a host can land one.
  if(!walker||!townInReach(g,walker,hall,spot)&&(seaWay(g,team,hall)?.seats??0)<R.minArmy){considered.push({target,why:'No land route',score,ratio});continue;}
  considered.push({target,why:'eligible',score,ratio});
  if(score>R.minimumScore&&(!best||score>best.score))best={target,hall,score,ratio,need,grievance,weak,distance:d,reason:grievance>=R.grievanceEarly?'grievance':weak>0?'weakness':'strength'};
 }
 return best?{choice:best,considered}:blocked(considered.length?'No eligible target':'Knows no neighbour');
}
/** What a host of this people is worth: the best of its grown people, as many as may be sent. A farmer who marches with a spear or an axe counts nearly as he does at his own door. */
export function hostPower(g:Game,team:number):number{
 const each=g.state.units.filter(u=>u.team===team&&u.hp>0&&!u.prisoner&&u.type!=='leader'&&!isDependent(g,u)).map(u=>Math.max(.2,u.dmg/10)*Math.min(1,u.hp/Math.max(1,u.maxHp))*(armed(u)?1:R.levyWorth)).sort((a,b)=>b-a);
 return each.slice(0,Math.floor(each.length*R.hostShare)).reduce((n,w)=>n+w,0);
}
function freeAdult(g:Game,u:Unit,team:number){return u.team===team&&u.hp>=u.maxHp*.5&&!u.prisoner&&!isDependent(g,u)&&u.type!=='leader'&&!u.boat&&!u.societyMissionId&&!u.emergency&&!u.expedition&&!u.envoy&&!u.visit&&!u.trade&&!u.foundingJourney&&!u.tributeJourney&&u.massRaidTarget===undefined&&!(u as Unit&{conflictIntent?:string}).conflictIntent;}
function startCampaign(g:Game,team:number,c:InvasionChoice){
 const s=root(g);while(s.campaigns.length>=R.maxCampaigns){const i=s.campaigns.findIndex(x=>!LIVE.includes(x.phase));if(i<0)return undefined;s.campaigns.splice(i,1);}
 const camp:InvasionCampaign={id:g.id(),team,target:c.target,hallId:c.hall.id,x:c.hall.x,z:c.hall.z,phase:'scouting',since:g.state.time,createdAt:g.state.time,reason:c.reason,aim:aimAgainst(g,team,c.target),armyIds:[],initialArmy:0};
 const scout=pickScout(g,team);if(!scout)return;
 if(scout){camp.scoutId=scout.id;sendScout(g,scout,camp);}
 s.campaigns.push(camp);return camp;
}
function pickScout(g:Game,team:number,not?:number){const home=g.campOf(team);return g.state.units.filter(u=>u.id!==not&&freeAdult(g,u,team)&&u.type==='worker'&&!u.militia&&u.carry===0&&!u.jobLock&&!hasTaskCommitment(u)).sort((a,b)=>dist(a,home)-dist(b,home)||a.id-b.id)[0];}
function sendScout(g:Game,u:Unit,c:InvasionCampaign){
 g.interruptMission(u);const a=Math.atan2(u.z-c.z,u.x-c.x);
 let spot=g.interactionSpot(u,g.state.buildings.find(b=>b.id===c.hallId)!);
 // as near as a stranger can come: close to an open hall, or before the walls of a shut town
 look:for(const r of R.scoutRings)for(let i=0;i<16;i++){
  const x=c.x+Math.cos(a+i*Math.PI/8)*r,z=c.z+Math.sin(a+i*Math.PI/8)*r;
  if(g.walkable(x,z)&&g.workBoard.connected(g,u.x,u.z,x,z)){spot={x,z};break look;}
 }
 if(!spot)return;
 u.order='move';u.tx=spot.x;u.tz=spot.z;u.target=null;u.node=null;u.job=null;u.jobLock=true;u.stationOnArrival=true;
 u.workReason=`Scouting ${name(g,c.target)} for ${name(g,c.team)}`;
}
function releaseScout(g:Game,c:InvasionCampaign){const u=g.state.units.find(p=>p.id===c.scoutId&&p.hp>0&&p.team===c.team);if(u){u.jobLock=false;u.stationOnArrival=false;const h=g.campOf(c.team);u.order='move';u.tx=h.x;u.tz=h.z;u.workReason='Back from scouting';}c.scoutId=undefined;}
/** Goods demanded from the player: a share of what the village visibly holds, bounded. */
/** The food the HUD shows and the player can see: ready-to-eat stock (the Food cell), not raw grain or fish still in the stores. The demand cap, the dialog and the pay check all read this one number. */
export function visibleFood(g:Game){const t=g.tribe(0);return Math.max(0,Math.min(Math.floor(t.food||0),Math.floor(readyFoodStock(t).units)));}
export function demandFor(g:Game){
 // BF4: never more than the village actually holds, so the demand can always be paid (a 30-log minimum against 5 logs forced a war).
 const t=g.tribe(0),cl=(n:number,held:number)=>Math.max(0,Math.min(R.demandMax,Math.floor(held),Math.round(n))),vf=visibleFood(g);
 return {food:cl(Math.max(R.demandMin,vf*R.demandShare),vf),wood:cl(Math.max(R.demandMin,(t.wood||0)*R.demandShare),t.wood||0)};
}
/** BF4: what the player sees before answering an ultimatum: the price, whether the stores cover it, what paying buys and what refusing starts. */
export type DemandPreview={team:number;rival:string;food:number;wood:number;holdFood:number;holdWood:number;canPay:boolean;secondsLeft:number;window:number;
 prepMinutes:number;hostEstimate:number;defenders:number;truceMinutes:number};
export function demandPreview(g:Game,team:number):DemandPreview|null{
 const c=activeCampaign(g,team);if(!c||c.phase!=='demand'||!c.demand||c.target!==0)return null;
 const T=invasionTuning(g),t=g.tribe(0),holdFood=visibleFood(g),holdWood=Math.floor(t.wood||0);
 const adults=g.state.units.filter(u=>u.team===team&&u.hp>0&&!u.prisoner&&!isDependent(g,u)).length;
 const defenders=g.state.units.filter(u=>u.team===0&&u.hp>0&&!u.prisoner&&!isDependent(g,u)&&armed(u)).length;
 return {team,rival:name(g,team),food:c.demand.food,wood:c.demand.wood,holdFood,holdWood,canPay:holdFood>=c.demand.food*.999&&holdWood>=c.demand.wood*.999,
  secondsLeft:Math.max(0,Math.ceil(c.demand.expires-g.state.time)),window:T.demand,prepMinutes:0,hostEstimate:Math.max(R.minArmy,Math.ceil(adults*T.force)),defenders,truceMinutes:10};
}
/** The live ultimatum against the player, if any (the UI raises its modal and persistent banner from this). */
export function pendingDemand(g:Game){return (st(g).rivalInvasion?.campaigns||[]).find(c=>c.phase==='demand'&&c.target===0&&!!c.demand);}
/** BF4: with Auto work on nobody is at the screen to answer, so the village answers for itself in the last minute of the window: it pays
 * when the stores cover the goods (a quarter of the stock costs less than a war) and refuses only when it cannot. */
export function autoAnswerDemand(g:Game,c:InvasionCampaign){
 if(c.phase!=='demand'||c.target!==0||!c.demand||(g.state as {autoWorkEnabled?:boolean}).autoWorkEnabled!==true)return false;
 if(c.demand.expires-g.state.time>R.autoAnswerSeconds)return false;
 const p=demandPreview(g,c.team);if(!p)return false;
 const r=answerInvasionDemand(g,c.team,p.canPay);
 if(r.accepted)g.banner(p.canPay?`Auto work paid ${p.rival}'s demand for you.`:`Auto work could not cover ${p.rival}'s demand and refused it.`,8);
 return r.accepted;
}
function declare(g:Game,c:InvasionCampaign,why:string){
 const hall=g.state.buildings.find(b=>b.id===c.hallId&&b.team===c.target&&b.hp>0);
 c.demand=undefined;c.warned=undefined;c.prepareUntil=undefined;
 if(!hall||!march(g,c,hall)){
  end(g,c,'withdrawn','No reachable host could muster');
  if(c.target===0)g.banner(name(g,c.team)+' withdrew its threat without marching.',6);
  return;
 }
 declareSocietyHostility(g,c.team,c.target);openAccount(g,c.team,c.target).lastAt=g.state.time;
 if(c.team===0){g.makeHostile(c.target);g.banner(`Your host of ${c.initialArmy} marches on ${name(g,c.target)}.`,10);g.onSfx?.('horn');}
 if(c.target===0){
  g.makeHostile(c.team);
  const what=c.aim?AIM_WORDS[c.aim]:'on your village';
  g.banner(c.aim==='plunder'?`${name(g,c.team)} sends ${c.initialArmy} raiders ${what}.`:`${name(g,c.team)} declares war (${why}). ${c.initialArmy} fighters are marching ${what}.`,10);
 }
}
/** Player answer to an ultimatum. Paying hands over the stated goods (the player's real stock) and buys a signed peace. */
export function answerInvasionDemand(g:Game,team:number,pay:boolean){
 const c=activeCampaign(g,team);if(!c||c.phase!=='demand'||!c.demand||c.target!==0)return {accepted:false,reason:'No demand is waiting'};
 if(!pay){declare(g,c,'their demand was refused');return {accepted:true,reason:'Refused'};}
 const t=g.tribe(0),food=Math.min(c.demand.food,visibleFood(g)),wood=Math.min(c.demand.wood,Math.floor(t.wood||0));
 if(food<c.demand.food*.999||wood<c.demand.wood*.999)return {accepted:false,reason:`You hold only ${food} food and ${wood} logs of the ${c.demand.food} and ${c.demand.wood} demanded`};
 g.spend(0,{food,wood});receiveFood(g,team,food);g.tribe(team).wood+=wood;
 g.agreeTruce(team);end(g,c,'appeased','The demand was paid');
 g.banner(`You paid ${name(g,team)} ${food} food and ${wood} logs. They withdraw and keep the peace for now.`,7);
 return {accepted:true,reason:'Paid'};
}
/** Would these people rather pay than fight? They weigh the host they hear of against themselves; the proud hold out longer. */
function yieldsTo(g:Game,c:InvasionCampaign){const pride=(rulerOf(g,c.target)?.ruler?.traits.pride??50)/100;return hostPower(g,c.team)>societyPower(g,c.target,true)*(1.3+1.1*pride);}
/** A threat that was enough: goods for peace, no war declared. */
function payOff(g:Game,c:InvasionCampaign){
 const from=g.tribe(c.target),to=g.tribe(c.team),wood=Math.floor(Math.min(R.demandMax,(from.wood||0)*R.demandShare)),food=Math.floor(Math.min(R.demandMax,Math.max(0,readyFoodStock(from).units)*R.demandShare*.6));
 g.spend(c.target,{food,wood});receiveFood(g,c.team,food);to.wood+=wood;agreeSocietyTruce(g,c.team,c.target,yearSecondsOf(g.state)*R.quietYears);end(g,c,'appeased','They paid rather than fight');
 if(societyRelation(g,0,c.team).known&&societyRelation(g,0,c.target).known)g.banner(`${name(g,c.target)} pays ${name(g,c.team)} to be left in peace.`,6);
}
function end(g:Game,c:InvasionCampaign,phase:'won'|'appeased'|'withdrawn',why:string){
 // a town that falls is news to everybody, not only to those who lost it
 if(phase==='won'&&c.target!==0&&c.team!==0){const text=`${name(g,c.team)} ${/burned/.test(why)?'burned down':'took'} the town of ${name(g,c.target)}`;lifeEvent(g,0,text,c.x,c.z);g.banner(text,8);}
 if(c.scoutId!==undefined)releaseScout(g,c);
 dismissHost(g.state.units.filter(u=>c.armyIds.includes(u.id)));
 for(const id of c.armyIds){
  const u=g.state.units.find(p=>p.id===id&&p.team===c.team);
  if(!u)continue;const marched=u.host===c.id;if(marched)leaveHost(u);
  // A truce can clear pillage orders before the campaign sees the peace.
  const group=formationOf(g,u);
  if(group&&group.memberIds.every(member=>c.armyIds.includes(member)))disbandFormation(g,group.id);
  if(u.hp>0&&(marched&&!isLeaving(u)&&!u.conflictIntent||u.massRaidTarget===c.hallId||u.returnAfterCombat&&u.pillage===c.target)){
   u.massRaidTarget=undefined;queueStandDown(g,u);
  }
 }
 c.phase=phase;c.endedAt=g.state.time;c.outcome=why;
 const s=root(g),cd=s.cooldown??={};cd[`${c.team}:${c.target}`]=g.state.time+invasionTuning(g).cooldown*(phase==='won'?1.5:1);
 for(const k of Object.keys(cd))if(cd[k]<=g.state.time)delete cd[k];
 c.fallen=Math.max(0,c.initialArmy-g.state.units.filter(u=>c.armyIds.includes(u.id)&&u.hp>0).length-(c.garrison??0));countCampaign(g,c);if(c.plan)learnPlan(g,c.team,c.plan,phase==='won'); // who asks for peace, and at what price, is settled by envoys (campaign/terms.ts)
}
function march(g:Game,c:InvasionCampaign,hall:Building){
 const T=invasionTuning(g),adults=g.state.units.filter(u=>u.team===c.team&&u.hp>0&&!u.prisoner&&!isDependent(g,u));
 // The hall itself is solid ground nobody can stand in: what counts is whether its door can be reached.
 const reaches=(u:Unit)=>{const door=g.interactionSpot(u,hall);return townInReach(g,u,hall,door);};
 // who can walk there walks; only where no dry way leads do they take the ships
 const home=g.campOf(c.team),dry=adults.filter(u=>freeAdult(g,u,c.team)&&reaches(u)).length>=R.minArmy,way=dry?null:seaWay(g,c.team,hall),pool=adults.filter(u=>freeAdult(g,u,c.team)&&u.carry===0&&(way?dist(u,way.ships[0])<=LANDING.reach&&!u.haulage:reaches(u))&&
  // people the player is leading by hand, and posted guards, are not the council's to send
  !(c.team===0&&(u.selected||u.standingGuard||u.playerTactical||isLeaving(u)||u.order==='move'&&u.stationOnArrival)));
 const guards=Math.max(1,Math.ceil(adults.length*T.guards)),
  // What the scout counted decides how many go: enough to win, never so many that the fields and the hall stand empty.
  each=Math.max(.3,pool.reduce((n,u)=>n+Math.max(.2,u.dmg/10)*(armed(u)?1:u.dmg<8?2:1),0)/Math.max(1,pool.length)),needed=c.survey?Math.ceil(c.survey.power*R.hostMargin/each):0,
  want=Math.min(R.maxArmy,way?way.seats:Infinity,Math.max(R.minArmy,Math.ceil(adults.length*T.force),Math.min(needed,Math.floor(adults.length*R.hostShare),adults.length-guards)));
 if(pool.length<R.minArmy)return false;
 const fighters=pool.filter(armed).sort((a,b)=>b.dmg-a.dmg||a.id-b.id);
 // Keep the nearest armed adults home as guards, send the rest; fill with levies of unarmed adults (carrying whatever stone spears exist).
 const homeGuards=new Set(fighters.slice().sort((a,b)=>dist(a,home)-dist(b,home)).slice(0,Math.min(guards,Math.max(0,fighters.length-R.minArmy))).map(u=>u.id));
 const army=fighters.filter(u=>!homeGuards.has(u.id)).slice(0,want);

 for(const u of pool){if(army.length>=want)break;if(armed(u)||army.includes(u))continue;
  if(!armFromStock(g,u,c.team))u.militia=true;u.workReason='Levied for the war';army.push(u);}
 if(army.length<R.minArmy){for(const u of army)if(u.workReason==='Levied for the war')u.militia=false;return false;}
 // Only trained troops form ranks. Untrained levies follow the ordinary
 // mass-raid path. Never borrow the player's preferred formation.
 const regulars=army.filter(u=>u.type!=='worker'||(u.combatXP||0)>=10);
 const ranged=regulars.filter(u=>u.range>5).length;
 const slots=assignFormation(g,regulars,hall.x,hall.z,false,ranged*3>=regulars.length?'line':'shieldWall');
 const goal=goalFor(g,c.team,c.target,c.aim);
 for(const u of army){g.interruptMission(u);u.townGoal=goal;u.huntOnly=false;u.jobLock=false;u.massRaidTarget=hall.id;u.returnAfterCombat=true;u.order='attackmove';u.pillage=hall.team;u.target=null;u.node=null;u.tx=hall.x;u.tz=hall.z;u.attackDestination={x:hall.x,z:hall.z};u.workReason='Marching on '+name(g,c.target);
  const slot=slots?.[regulars.indexOf(u)];
  if(slot){
   u.massRaidTarget=undefined;
   u.tx=hall.x+slot.ox;u.tz=hall.z+slot.oz;
   u.attackDestination={x:u.tx,z:u.tz};
  }
  g.invalidateRoute(u);
 }
 if(way){const gone=embarkHost(g,army,way);if(gone.length<R.minArmy){for(const u of army){u.massRaidTarget=undefined;if(!u.boat)queueStandDown(g,u);}return false;}for(const u of army)if(!gone.includes(u)){u.massRaidTarget=undefined;u.pillage=-1;u.attackDestination=null;queueStandDown(g,u);}army.splice(0,army.length,...gone);}
 marchAsHost(g,army,hall); // one host under one leader, who plans the fight on sight of the enemy (fieldCommand.ts)
 c.armyIds=army.map(u=>u.id);c.initialArmy=army.length;c.phase='marching';c.since=g.state.time;
 if(c.target===0&&c.prepareUntil!==undefined)g.banner(`Lookouts report ${name(g,c.team)}'s host on the move: about ${army.length} fighters are marching on your village.`,9);
 return true;
}
/** Some of the host stay in the taken town, so that it is held and not only visited. */
export function keepGarrison(g:Game,c:{team:number;armyIds:number[];initialArmy:number},hallId:number){
 const hall=g.state.buildings.find(b=>b.id===hallId&&b.hp>0);if(!hall)return 0;
 const here=g.state.units.filter(u=>c.armyIds.includes(u.id)&&u.hp>0&&u.team===c.team&&!u.prisoner&&!isLeaving(u)&&armed(u)&&dist(u,hall)<R.siegeMeters).sort((a,b)=>Number(a.type==='worker')-Number(b.type==='worker')||b.dmg-a.dmg||a.id-b.id);
 const stay=here.slice(0,Math.min(here.length,Math.max(R.garrisonMin,Math.ceil(c.initialArmy*R.garrisonShare)))),ids=new Set(stay.map(u=>u.id));
 stay.forEach((u,i)=>{
  leaveHost(u);g.interruptMission(u);u.conflictIntent=undefined;u.pillage=-1;u.target=null;u.node=null;u.attackDestination=null;u.returnAfterCombat=undefined;u.massRaidTarget=undefined;u.demobilizing=undefined;u.recalled=undefined;u.homeHall=hall.id;
  const a=i/stay.length*Math.PI*2,spot=g.nearestWalk(u,hall.x+Math.cos(a)*(hall.w*.5+3),hall.z+Math.sin(a)*(hall.d*.5+3));
  if(spot){u.order='move';u.tx=spot.x;u.tz=spot.z;u.stationOnArrival=true;}else u.order='hold';
  if(spot)assignGuardDuty(g,u.id,'post',spot.x,spot.z); // a post of their own, or they drift off hunting
  if(c.team===0)u.standingGuard=true;u.workReason='Garrison of the taken town';
 });
 c.armyIds=c.armyIds.filter(id=>!ids.has(id));(c as InvasionCampaign).garrison=stay.length;return stay.length;
}
function capture(g:Game,c:InvasionCampaign,hall:Building,occupationId:number){
 const loser=hall.team;let kept=0;
 // A people that yields keeps its homes and lives on under new rulers. The player's own folk are never taken over: they scatter.
 const joined=loser!==0?integrateOccupiedVillage(g,occupationId):{accepted:false as const};
 if(joined.accepted)kept='residents'in joined&&typeof joined.residents==='number'?joined.residents:0;
 else{
  const siteIds=g.connectedCamp(hall).filter(b=>b.team===hall.team&&b.hp>0&&dist(b,hall)<=CONFLICT_RULES.settlementScopeMeters).map(b=>b.id).slice(0,256);if(!siteIds.includes(hall.id))siteIds.unshift(hall.id);
  const plan=prepareOwnedHandover(g,hall.team,c.team,{siteIds,residentIds:[],boatIds:[],occupationId});
  if(!plan.accepted)return false;
  g.commitCommunityState(plan.state);
 }
 const now=st(g).rivalInvasion?.campaigns.find(x=>x.id===c.id),stay=now?keepGarrison(g,now,c.hallId):0,camp=st(g).rivalInvasion?.campaigns.find(x=>x.id===c.id);if(camp)end(g,camp,'won','The hall was captured');
 if(loser===0)g.banner(`${name(g,c.team)} has captured your hall and the buildings around it. Your people scatter; found a new hall or win it back.`,12);
 else if(c.team===0)g.banner(`Your host has taken ${name(g,loser)}'s town. ${kept?`${kept} of its people now live under you. `:''}${stay} fighters stay as its garrison.`,12);
 else if(societyRelation(g,0,c.team).known||societyRelation(g,0,loser).known)g.banner(`${name(g,c.team)} has taken a town of ${name(g,loser)}.`,8);
 return true;
}
/** What the ruler does with what he knows of the place. */
function decide(g:Game,c:InvasionCampaign,hall:Building){
 const T=invasionTuning(g);if(!c.survey)return;
   c.delivered=true;
   const style=posture(g,c.team),military=rivalProfile(g,c.team)?.military??.4;
   const grievance=societyRelation(g,c.team,c.target).grievance;
   const need=Math.max(.8,T.need-.25*military-(c.survey.armed<=2?T.weakBonus:0)-.3*grievance+(style==='conqueror'?-.15:style==='raider'?.2:0)+boldOdds(temperOf(g,c.team)));
   if(hostPower(g,c.team)+alliedHope(g,c.team,c.target,t=>hostPower(g,t))<Math.max(.5,c.survey.power)*need){
    end(g,c,'withdrawn','Scout reported strong defenses');return;
   }
   releaseScout(g,c);
   if(c.team!==0&&c.target!==0&&c.aim==='tribute'&&!g.isFoe(c.team,c.target)&&yieldsTo(g,c)){payOff(g,c);return;}
   if(c.target===0&&!g.isFoe(c.team,0)){c.phase='demand';c.since=g.state.time;const d=demandFor(g);c.demand={...d,expires:g.state.time+T.demand};makeTrain(g,c.team,hall);
    g.banner(`${name(g,c.team)} demands ${d.food} food and ${d.wood} logs, or war. You have ${Math.round(T.demand/60)} minutes to answer.`,12);g.onSfx?.('horn');}
   else if(c.team===0){
    // The player hears of it before anyone marches, and can still say no.
    const aim=strategyOf(g.state,0)?.steps.find(q=>q.v==='take'&&q.to===c.target)?.why;
    c.phase='declared';c.since=g.state.time;c.prepareUntil=g.state.time+(makeTrain(g,0,hall)?MEANS.homeWait*.6:R.noticeSeconds);
    g.banner(`Your council means to take ${name(g,c.target)}${aim?`, ${aim}`:c.reason==='grievance'?', to answer the wrongs they did us':''}. The host marches in a minute. Turn off full autonomy to stop it.`,14);g.onSfx?.('horn');
   }
   else if(makeTrain(g,c.team,hall)){c.phase='declared';c.since=g.state.time;c.prepareUntil=g.state.time+MEANS.homeWait;} // walls of stone: the engines first, the war after
   else declare(g,c,c.reason);
}
/** No scout came home. A ruler who knows the place from before, or who has been deeply wronged, goes by what he knows and reckons it a quarter stronger: that nobody returns says something too. */
function withoutScouts(g:Game,c:InvasionCampaign,hall:Building):boolean{
 const old=(st(g).rivalInvasion?.campaigns??[]).filter(x=>x!==c&&x.team===c.team&&x.hallId===c.hallId&&x.delivered&&x.survey).at(-1)?.survey,seen=knownStructures(g,c.team,c.target).find(p=>p.site.id===c.hallId),wronged=societyRelation(g,c.team,c.target).grievance>=R.grievanceEarly;
 const power=old?.power??seen?.defensePower??(wronged?R.unseenPower:undefined);if(power===undefined)return false;c.survey={at:g.state.time,power:Math.max(2,power)*1.25,armed:old?.armed??3};decide(g,c,hall);return true;
}
/** Once a second (riding the conflict hook). Cheap: only live campaigns are touched. */
export function tickRivalInvasion(g:Game){
 const s=st(g).rivalInvasion,T=invasionTuning(g);
 // Reviews: each rival once a minute.
 if(T.enabled)for(const t of g.state.tribes){
  if(!governsItself(g.state,t.id)||!t.alive||t.id===0&&!strategyOf(g.state,0))continue;
  const due=(s??root(g)).nextReview??={},key=String(t.id);if((due[key]??0)>g.state.time)continue;
  due[key]=g.state.time+R.reviewSeconds;
  if(activeCampaign(g,t.id))continue;
  const a=assessInvasion(g,t.id);if(a.choice)startCampaign(g,t.id,a.choice);
 }
 if(!s)return;
 // nobody stays under the orders of a war that is over
 for(const u of g.state.units)if(u.host!==undefined&&!s.campaigns.some(c=>c.id===u.host&&LIVE.includes(c.phase))&&!g.state.reliefs?.some(r=>r.id===u.host)&&!g.state.alliedHosts?.some(r=>r.id===u.host))leaveHost(u);
 for(const c of [...s.campaigns]){
  if(!LIVE.includes(c.phase))continue;
  const hall=g.state.buildings.find(b=>b.id===c.hallId);
  if(!g.tribe(c.team)?.alive||!g.state.buildings.some(b=>b.team===c.team&&b.type==='townhall'&&b.hp>0)){end(g,c,'withdrawn','The aggressor lost its own hall');continue;}
  if(!hall||hall.hp<=0){end(g,c,'won','The hall was burned');if(c.target===0)g.banner(`${name(g,c.team)}'s host burned your hall.`,10);continue;}
  if(hall.team!==c.target){end(g,c,hall.team===c.team?'won':'withdrawn','The hall changed hands');continue;}
  const veto=c.phase==='scouting'||c.phase==='demand'?invasionVeto(g,c.team,c.target):null;
  if(veto&&veto!=='Recovering from the last campaign'&&(veto!=='Relationship forbids war'||g.state.ladderG===1)){end(g,c,'withdrawn',veto);continue;}
  // Peace made with the player after declaration sends the host home.
  if(c.team===0&&!governsItself(g.state,0)){end(g,c,'withdrawn','You called the war off');g.banner('The war is called off. Your people come home.',7);continue;}
  if((['marching','siege'].includes(c.phase)||c.phase==='declared'&&c.prepareUntil===undefined)&&!g.isFoe(c.team,c.target)){end(g,c,'withdrawn','Peace was made');continue;}
  if(c.phase==='scouting'){
   const u=g.state.units.find(p=>p.id===c.scoutId&&p.hp>0&&p.team===c.team);
   // a scout does not stay to fight: only somebody at arm's length holds him up
   if(u?.target&&(u.target.kind!=='unit'||u.target.hp<=0||dist(u,u.target)>6)){u.target=null;if(u.order==='attack')u.order='hold';}
   const left=u?dist(u,c.survey?g.campOf(c.team):hall):0,waits=!!u&&!!c.survey&&left<40;if(u&&(c.scoutLeft===undefined||left<c.scoutLeft-4||waits)){c.scoutLeft=left;c.scoutLeftAt=g.state.time;}
   const stalled=!!u&&g.state.time-(c.scoutLeftAt??g.state.time)>R.scoutStalls;
   if(u&&!c.seen&&dist(u,hall)<R.scoutStandMeters+15&&(c.target!==0||g.visibleAt(u.x,u.z))){c.seen=true;if(c.target===0)g.banner(`Strangers from ${name(g,c.team)} were seen watching the village from the treeline.`,7);}
   if(!u||u.prisoner||stalled||g.state.time-c.since>Math.max(600,T.scout*4,T.scout+240+2*dist(g.campOf(c.team),hall)/R.scoutPace)){
    // one man lost on the road does not end a ruler's plan: another goes, twice at most
    if(u){releaseScout(g,c);c.scoutId=undefined;}if(c.scoutGone===undefined){c.scoutGone=g.state.time;c.scouts=(c.scouts??1)+1;}
    const other=c.scouts!<=R.scouts?pickScout(g,c.team,u?.id):undefined;
    if(!other){if(c.scouts!>R.scouts&&withoutScouts(g,c,hall))continue;if(c.scouts!>R.scouts||g.state.time-c.scoutGone>R.scoutWait)end(g,c,'withdrawn',c.scouts!>R.scouts?'Scout failed to return':'Nobody was free to scout');continue;} // busy hands: somebody will be free soon
    c.scoutGone=undefined;c.scoutLeft=undefined;c.scoutLeftAt=undefined;c.scoutId=other.id;c.since=g.state.time;c.seen=undefined;c.survey=undefined;sendScout(g,other,c);continue;
   }
   if(!c.survey){
    // he has come as near as he can, or somebody at home called him off within sight of the place: what he saw is worth carrying home
    const near=dist(u,hall),far=near>26;if(far&&!(near<=R.scoutSees&&u.order!=='move'&&!u.target)){if(u.order!=='move'&&!u.target)sendScout(g,u,c);continue;}
    c.survey=observeDefence(g,u,hall,far?70:35);c.scoutLeft=undefined;
   }
   const home=g.state.buildings.find(b=>b.team===c.team&&b.type==='townhall'&&b.hp>0)!;
   if(!g.buildingWorkReached(u,home)){
    const spot=g.interactionSpot(u,home);
    if(spot&&!u.target){
     u.order='move';u.tx=spot.x;u.tz=spot.z;u.stationOnArrival=true;u.workReason='Bringing the scouting report home';
    }
    continue;
   }
   if(g.state.time-c.since<T.scout){u.order='hold';continue;}
   decide(g,c,hall);
   continue;
  }
  if(c.phase==='demand'){
   const left=(c.demand?.expires??0)-g.state.time;
   if(autoAnswerDemand(g,c))continue;
   if(left<=60&&left>0&&(c.warned??0)<1){c.warned=1;g.banner(`${name(g,c.team)}'s demand runs out in a minute. Pay or refuse now, or it counts as a refusal.`,10);}
   if(left<=0)declare(g,c,'their demand went unanswered');
   continue;
  }
  if(c.phase==='declared'){
   if(c.prepareUntil!==undefined){if(g.state.time>=c.prepareUntil||c.team!==0&&trainReady(g,c.team))declare(g,c,c.reason);continue;}
   // Legacy saves can be between declaration and departure.
   if(!march(g,c,hall))end(g,c,'withdrawn','Could not raise a host');
   continue;
  }
  // those who ran for a moment may turn again: only the fallen, the taken and a host broken as a whole count as beaten
  const all=ofHost(g,c),army=all.filter(u=>!isLeaving(u));
  const beaten=all.length<Math.max(1,Math.ceil(c.initialArmy*R.routedShare))||army.length<Math.max(1,Math.ceil(c.initialArmy*.3));
  const news=beaten?'broken' as const:leadHost(g,c,hall,{goal:goalFor(g,c.team,c.target,c.aim),waits:(men,camp)=>waitsForAllies(g,c,camp)||waitsForMeans(g,c,hall,men,camp,T.siegeMax*.6)});if(!beaten)meetHost(g,c,hall);
  // what the host met there is known at home now: the next plan reckons with it
  if(news==='tooStrong'||(news==='broken'&&all.length)){const at=heartOfHost(all),met=g.state.units.filter(u=>u.team===c.target&&u.hp>0&&!u.prisoner&&!isDependent(g,u)&&dist(u,at)<=60);if(met.length){const w=met.reduce((n,u)=>n+Math.max(.2,u.dmg/10)*Math.min(1,u.hp/Math.max(1,u.maxHp)),0);c.survey={at:g.state.time,power:Math.max(c.survey?.power??0,w),armed:met.filter(armed).length};c.delivered=true;}}
  if(news==='tooStrong'){end(g,c,'withdrawn','The town was stronger than reported');if(c.target===0)g.banner(`${name(g,c.team)}'s host looks at your defences and turns back.`,7);continue;}
  if(news==='broken'){end(g,c,'withdrawn','The host was beaten back');if(c.target===0)g.banner(`${name(g,c.team)}'s host is broken and falls back.`,7);continue;}
  const near=army.filter(u=>dist(u,c.camp??hall)<=R.arriveMeters||dist(u,hall)<=R.arriveMeters).length;
  if(c.phase==='marching'){
   if(c.stage==='halt'||c.stage==='storm'){c.phase='siege';c.since=g.state.time;c.arrivedAt=g.state.time;if(c.target===0)g.banner(`${name(g,c.team)}'s host has reached your hall.`,7);}
   else if(g.state.time-c.since>T.siegeMax*1.5)end(g,c,'withdrawn','The march failed to arrive');
   continue;
  }
  // siege
  if(!c.loot&&c.stormAt!==undefined&&all.some(u=>u.order==='return'&&u.carry>0))c.loot=true;
  c.absentSeconds=near?0:(c.absentSeconds??0)+1;
  if((c.absentSeconds??0)>=R.absentLimit||g.state.time-c.since>T.siegeMax*(c.plan==='ring'?1.7:1)){end(g,c,c.loot?'won':'withdrawn',c.loot?'They carried off what they came for':(c.absentSeconds??0)>=R.absentLimit?'The host left the field':'The siege ran out of time');continue;}
  // The council answers for its own host when the beaten town asks for terms.
  if(c.team===0)for(const f of capitulationOffers(g,0))if(f.hallId===hall.id){acceptCapitulation(g,f.id,'occupy',0);break;}
  const held=(st(g).occupations||[]).find(o=>o.hallId===hall.id&&o.controllerTeam===c.team&&o.phase==='held');
  if(held&&capture(g,c,hall,held.id))return; // state replaced; the rest runs next second
  // Units diverted to hold the hall (war goal) keep their occupation duty; the rest keep pressing the hall.
 }
}

/** Optional save field. Absent is valid. */
export function validRivalInvasion(value:unknown,tribeCount:number):boolean{
 const s=(value as {rivalInvasion?:InvasionState}|null)?.rivalInvasion;if(s===undefined)return true;
 const fin=(v:unknown)=>typeof v==='number'&&Number.isFinite(v),team=(v:unknown)=>Number.isInteger(v)&&Number(v)>=0&&Number(v)<tribeCount&&v!==3,id=(v:unknown)=>Number.isSafeInteger(v)&&Number(v)>0;
 if(!s||typeof s!=='object'||s.version!==1||!Array.isArray(s.campaigns)||s.campaigns.length>R.maxCampaigns)return false;
 const phases:InvasionPhase[]=['scouting','demand','declared','marching','siege','won','appeased','withdrawn'];
 for(const c of s.campaigns){
  if(!c||typeof c!=='object'||!id(c.id)||!team(c.team)||!team(c.target)||c.team===c.target||!id(c.hallId)||!fin(c.x)||!fin(c.z)||!phases.includes(c.phase)||!fin(c.since)||!fin(c.createdAt)||typeof c.reason!=='string'||c.reason.length>120)return false;
  if(!Array.isArray(c.armyIds)||c.armyIds.length>R.maxArmy||!c.armyIds.every(id)||!Number.isInteger(c.initialArmy)||c.initialArmy<0||c.initialArmy>R.maxArmy)return false;
  if(c.scoutId!==undefined&&!id(c.scoutId)||c.prepareUntil!==undefined&&!fin(c.prepareUntil)||c.arrivedAt!==undefined&&!fin(c.arrivedAt)||c.absentSeconds!==undefined&&!fin(c.absentSeconds)||c.endedAt!==undefined&&!fin(c.endedAt)||c.warned!==undefined&&!fin(c.warned))return false;
  if(c.delivered!==undefined&&(typeof c.delivered!=='boolean'||!c.survey))return false;
  if(c.survey!==undefined&&(!c.survey||!fin(c.survey.at)||c.survey.at<0||!fin(c.survey.power)||c.survey.power<0||!Number.isSafeInteger(c.survey.armed)||c.survey.armed<0))return false;
  if(c.outcome!==undefined&&(typeof c.outcome!=='string'||c.outcome.length>120)||c.seen!==undefined&&typeof c.seen!=='boolean')return false;
  if(c.plan!==undefined&&!PLANS.includes(c.plan)||c.feint!==undefined&&(!Array.isArray(c.feint)||c.feint.length>R.maxArmy||!c.feint.every(id))||[c.fallen,c.garrison,c.planAt,c.feintAt].some(v=>v!==undefined&&!fin(v)))return false;
  if(c.asked!==undefined&&(!Array.isArray(c.asked)||c.asked.length>tribeCount||c.asked.some(t=>!Number.isInteger(t)||t<0||t>=tribeCount)))return false;
  if(c.aim!==undefined&&!WAR_AIMS.includes(c.aim)||c.loot!==undefined&&typeof c.loot!=='boolean')return false;
  if(c.stage!==undefined&&!['gather','march','halt','storm'].includes(c.stage)||[c.camp,c.shore].some(p=>p!==undefined&&(!p||!fin(p.x)||!fin(p.z)))||[c.stageAt,c.leg,c.stormAt,c.badSince,c.sallied,c.scouts,c.scoutGone,c.scoutLeft,c.scoutLeftAt].some(v=>v!==undefined&&!fin(v)))return false;
  if(c.demand!==undefined&&(!c.demand||!fin(c.demand.food)||!fin(c.demand.wood)||!fin(c.demand.expires)||c.demand.food<0||c.demand.wood<0))return false;
 }
 for(const k of ['nextReview','cooldown'] as const){const m=s[k];if(m===undefined)continue;if(!m||typeof m!=='object'||Array.isArray(m)||Object.keys(m).length>tribeCount*tribeCount)return false;for(const v of Object.values(m))if(!fin(v))return false;}
 return true;
}
