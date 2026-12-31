import {FIRST_YEARS,breadFirst} from './firstYears';
import {placeInPlan} from './mind/ahead';
import {collectedWaterDemand,emergencyWaterHand,SURVIVAL_RULES} from './survivalNeeds';
import {sharedAuto} from './autoScope';
import {ARMOR_BY_KIND,ARMOR_MAKES,isArmorRecipe} from './armorRules';
import {armorMakers} from './armorRequests';
import {peacefulFrontierVisitor} from './frontierRaids';
import {governsItself,warUnderWay} from './warLead';
import {strategyOf} from './strategy/state';
import {enableCombatDoctrine} from './combatDoctrine';
import {mountIssue,mountRider} from './siege/riding';
import {bodyArmor,equipArmor,wornArmor,armorEquipIssue} from './armor';
import {beginProduction,productionIssue} from './production';
import {unrestOf} from './rulersRuntime';
import {assignGuardDuty,dutyOf,assignTowerGuard,gatePosts,releaseGuardDuty,guardThreat} from './guardDuty';
// AUTO3 (BT6-3): Auto work defends the village. BT6's unattended Auto run reached year 3 with a hall, huts and fields and no armed person at all: two rivals
// declared war "for weakness" (rivalInvasion.ts scores a target with <=5 armed adults as an opportunity) and an 8-man army marched on a village that had never
// made a weapon. This planner is the defence counterpart of autoGrowth.ts: with Auto work on it measures the threat (live campaigns against the village, hostile
// neighbours, how long until the first invasion is possible), keeps an armed share proportional to the village and the threat, builds a barracks and watchtowers,
// has weapons crafted, arms adults at the stores, sounds the alarm when a host closes in, and uses the ordinary diplomacy (ceasefire, then peace) rather than
// wait to be burned out. Everything goes through the existing commands (beginWeaponWork, callToArms, sendDelegation, callVillageDefense); it spends only real
// stock and never while the larder is in famine. Optional state: none (the review clock and per-neighbour cooldowns live in WeakMaps).
import type {Game} from './sim';
import type {BldType,Building} from './types';
import {isDependent,reserveSeconds,nearestOutcrop,STONE_SUPPLY_RULES} from './settlement';
import {BUILDINGS} from './constants';
import {WEAPONS,beginWeaponWork} from './warfare';
import {armEligible,weaponStockTotal,armingCallStatus,nearStores} from './armingCall';
import {withdrawingRaider} from './demobilization';
import {callVillageDefense,DEFENSE_RULES} from './defense';
import {campaignsAgainst,invasionTuning} from './rivalInvasion';
import {peaceOfferIssue,ceasefireEligible} from './peace';
import {knownSettlement,knownSettlementSite,tradeCarrier} from './barter';
import {seenNow} from './autoKnown';
import {seasonSafe,mayLeave} from './autoWorth';
import {raidPressure} from './mind/danger';
import {isRivalTeam} from './factions';
import {yearSecondsOf} from './calendarPacing';
import {queueStandDown} from './demobilization';
import {spanCapacity} from './forces/buildings';
import {availableToPlanner,hasTaskCommitment} from './workCommitments';
import {FORCES} from './forces/rules';
import {CLEAR_SPAN_TYPES,clearSpan} from './buildingTraits';
import {methodsOn,teamTracked,methodWorking,personMastery} from './methods/state';
import {methodDef} from './methods/defs';
import {PRACTICE_BUILDER_RULES,countMaterialWorker} from './autoLabour';
import {skillsEnabled} from './skillRuntime';
import {registerPracticeBuilderPicker,type CrewCount} from './practiceBuilderRegistry';
import type {Unit} from './types';
import {orderConstruction} from './construction';
import {pendingSitePreparation} from './sitePreparation';
import {territoryHall} from './settlements/hearthCap';
import {methodTrialIssue,beginMethodTrial} from './methods/trial';

export const AUTO_DEFENCE_RULES={reviewSeconds:10,starterAdults:4,/** share of the first-invasion time after which the village keeps a standing guard */guardFromShare:.4,minAdults:6,guardAdults:10,baseShare:.3,baseMax:8,/** with this many seconds of food in store the guard grows with the town: a big people has a big army */fedReserve:700,fedShare:.25,
 warShare:.6,/** the most of the adults a mere probe or a hostile neighbour calls up */wariness:.4,hostMargin:.9,minReserve:240,craftSeconds:20,craftWoodSlack:12,barracksAdults:8,towerAdults:14,towerStone:30,maxTowers:3,alarmMeters:140,alarmSeconds:8,
 peaceSeconds:150,ceasefireSeconds:420,standDownSeconds:600,/** AUTO4 (BT7-4): a guard stays up this long after it first looks surplus before anyone is stood down (it flipped 8 -> 0 -> 8 every few hundred seconds) */standDownHold:900,/** PLAY1: window over which the largest recent guard request keeps a standing guard up */standHoldWindow:2400,/** AUTO4: the method that lets a society raise a hall wider than 6 m (timber frame); learnt by building a palisade, then a paid trial */lookoutMethod:'build.lookout',/** CROP1 (BT8-4): palisade sections Auto raises while practising toward timber frame (each finished section feeds the method's insight, see methods timberPractice) */lookoutSections:3,/** AUTO6: more sections, one at a time, while the practice builder is still short of the mastery timber frame asks for (a section is 6 logs and 12 s of building: the cheapest real practice there is) */practiceSections:7,/** AUTO6: practice sections wait for a village this big with this much ready food (ten sections at t1200 cost a pop-11 village its harvest hands) */practiceAdults:14,practiceReserve:480,/** AUTO6: and only with beds to spare and logs in hand (a cheap section placed first starved the hut of its logs) */practiceSpareBeds:3,practiceWood:60,/** CROP1: armed hands with no threat about hunt for the village while the larder is under this many seconds */labourReserve:2400,drillReserve:1400,maxDrill:2} as const;
const R=AUTO_DEFENCE_RULES;
type Clock={intercepts:Map<Unit,Unit>;guardWant:{t:number;n:number}[];review:number;craft:Map<number,number>;alarm:number;quiet:number;surplusSince:number;trial:number;peace:Map<number,number>;ceasefire:Map<number,number>};
const clocks=new WeakMap<Game['state'],Map<number,Clock>>();
const clock=(g:Game,team=0):Clock=>{let m=clocks.get(g.state);if(!m)clocks.set(g.state,m=new Map());let c=m.get(team);if(!c){c={intercepts:new Map(),guardWant:[],review:-Infinity,craft:new Map(),alarm:-Infinity,quiet:0,surplusSince:-Infinity,trial:-Infinity,peace:new Map(),ceasefire:new Map()};m.set(team,c);}return c;};
const armed=(u:{militia?:boolean;type:string})=>!!u.militia||!['worker','leader'].includes(u.type);
const adultsOf=(g:Game,team:number)=>g.state.units.filter(u=>u.team===team&&u.hp>0&&!u.prisoner&&!isDependent(g,u)&&u.type!=='leader');

// A dispatched camp party loses homeCamp when it leaves. Home patrols, porters,
// prisoners and returning parties must not lure the watch out to a camp.
type RaidContact={foe:Unit;centre:{x:number;z:number};distance:number};
function localRaiders(g:Game,team:number){
 const contacts:RaidContact[]=[];
 if(team!==0&&!sharedAuto(g,team)||g.state.conflict==='quiet')return contacts;
 let centres:{x:number;z:number}[]|undefined;
 for(const foe of g.state.units){
  if(foe.team!==3||withdrawingRaider(foe)||(foe.seaRaid?.plan?.intent==='scout'&&foe.order!=='attack'&&foe.order!=='attackmove')||peacefulFrontierVisitor(foe)||foe.hp<=0||foe.homeCamp!==undefined||foe.campSupport||foe.prisoner||foe.shelterId||foe.boat||foe.seaRaidReturn||
   foe.contactSurrender||foe.repatriating||foe.envoy||foe.visit||!g.isFoe(team,foe.team)||!seenNow(g,team,foe.x,foe.z))continue;
  if(!centres){centres=g.state.buildings.filter(b=>b.team===team&&b.type==='townhall'&&b.hp>0&&g.finished(b));if(!centres.length)centres=[g.campOf(team)];}
  let centre=centres[0],distance=Infinity;
  for(const h of centres){const d=Math.hypot(foe.x-h.x,foe.z-h.z);if(d<distance){distance=d;centre=h;}}
  if(distance<=R.alarmMeters)contacts.push({foe,centre,distance});
 }
 return contacts.sort((a,b)=>a.distance-b.distance);
}
const freeDefender=(u:Unit)=>!u.demobilizing&&!u.conflictIntent&&u.pillage<0&&!u.attackDestination&&u.massRaidTarget===undefined&&!u.stationOnArrival&&!u.jobLock&&!u.emergency&&!u.recalled&&!u.escortId&&!hasTaskCommitment(u);
function intercept(g:Game,c:Clock,contacts:RaidContact[],team=0){
 // Recheck our own orders each second. A manual attack sets pillage, even on
 // the same target. Never cancel a new order or chase a fleeing party into fog.
 const leash=DEFENSE_RULES.localMobilizationMetres;
 const local=contacts.filter(r=>r.distance<=leash);
 const nearby=(u:Unit,r:RaidContact)=>Math.hypot(u.x-r.centre.x,u.z-r.centre.z)<=leash;
 for(const [u,foe] of c.intercepts){
  if(u.hp>0&&u.order==='attack'&&u.target===foe&&freeDefender(u)){
   if(local.some(r=>r.foe===foe)&&foe.hp>0&&!foe.prisoner&&!foe.boat&&g.isFoe(u.team,foe.team)&&seenNow(g,u.team,foe.x,foe.z)&&g.workBoard.connected(g,u.x,u.z,foe.x,foe.z)&&(u.standingGuard||Math.hypot(u.x-foe.x,u.z-foe.z)<140))continue;
   u.target=null;u.order='hold';u.workReason='Guarding the village';g.invalidateRoute(u);
  }
  c.intercepts.delete(u);
 }
 if(!local.length)return;
 for(const guard of g.state.units){
  if(guard.team!==team||guard.hp<=0||guard.hp<guard.maxHp*DEFENSE_RULES.healthyFraction||!armed(guard)||guard.type==='leader'||isDependent(g,guard)||
   guard.standingGuard||dutyOf(g,guard)||guard.job||guard.foodRole||guard.target||!freeDefender(guard)||!availableToPlanner(guard)||guard.order==='gather')continue;
  const raid=local.find(r=>nearby(guard,r)&&g.workBoard.connected(g,guard.x,guard.z,r.foe.x,r.foe.z));
  if(!raid)continue;
  guard.order='attack';guard.target=raid.foe;guard.tx=raid.foe.x;guard.tz=raid.foe.z;
  guard.workReason='Intercepting raiders near the village';g.invalidateRoute(guard);c.intercepts.set(guard,raid.foe);
 }
}

/** 0 quiet, 1 wary (a neighbour is probing or a standing guard is due), 2 at war (declared, hosts marching), 3 a host is at the gates. */
export type DefenceThreat={level:0|1|2|3;host:number;nearest:number;foes:number[]};
/** Pure read. `host` is the largest force known to be coming (a marching army's living men, else the rival's likely levy); `nearest` the metres from the hall to the closest marching fighter. */
export function defenceThreat(g:Game,team=0,contacts=localRaiders(g,team)):DefenceThreat{
 const camps=campaignsAgainst(g,team),T=invasionTuning(g);let level:0|1|2|3=0,host=0,nearest=Infinity;
 const halls=g.state.buildings.filter(b=>b.team===team&&b.type==='townhall'&&b.hp>0&&g.finished(b));
 for(const c of camps){
  const raiders=g.state.units.filter(u=>c.armyIds.includes(u.id)&&u.hp>0&&u.team===c.team&&!u.prisoner);
  const likely=Math.max(4,Math.ceil(adultsOf(g,c.team).length*T.force));
  host=Math.max(host,raiders.length||likely);
  if(c.phase==='scouting'||c.phase==='demand')level=Math.max(level,1) as 0|1|2|3;
  else{level=Math.max(level,2) as 0|1|2|3;
   for(const u of raiders)if(team!==0||g.visibleAt(u.x,u.z))for(const h of halls)nearest=Math.min(nearest,Math.hypot(u.x-h.x,u.z-h.z));
   if(nearest<=R.alarmMeters)level=3;}
 }
 const foes:number[]=[];
 for(const t of g.state.tribes)if(isRivalTeam(t.id)&&t.alive&&g.isFoe(team,t.id)&&!!knownSettlementSite(g,t.id,team)){foes.push(t.id);level=Math.max(level,1) as 0|1|2|3;host=Math.max(host,Math.ceil(adultsOf(g,t.id).length*T.force));}
 if(contacts.length){
  host=Math.max(host,contacts.length);nearest=Math.min(nearest,contacts[0].distance);
  level=contacts[0].distance<=DEFENSE_RULES.localMobilizationMetres?3:Math.max(level,2) as 2|3;
 }
 return {level,host,nearest,foes};
}
/** How many armed adults this village wants now: nothing while it is small, young or starving; a standing guard in proportion to its adults once a neighbour could march;
 * and, under a war threat, enough to meet the host the rival can send (never more than most of the village). */
export function wantedArmed(g:Game,team=0,threat=defenceThreat(g,team)):number{
 const A=adultsOf(g,team).length,T=invasionTuning(g),exposed=T.enabled&&g.state.conflict!=='quiet';
 const guardDue=exposed&&g.state.time>=T.first*R.guardFromShare;
 const domestic=team===0&&(unrestOf(g,0)?.value??0)>=50&&A>=8?Math.min(8,Math.max(2,Math.ceil(A*.12))):0;
 if(A<R.minAdults||threat.level===0&&(!guardDue||A<R.guardAdults)){
  // One sentry before the first campaign, only under village stewardship, and only when he is one of ten or more. In a camp of five he was a fifth
  // of all hands standing still for years; there everyone works with a tool or a bow at hand and answers together (megafauna.ts, defense.ts).
  return Math.max(domestic,team===0&&g.state.fullAutonomy&&g.state.autoWorkEnabled&&exposed&&A>=R.guardAdults&&reserveSeconds(g,team)>=R.minReserve?1:0);
 }
 const base=A>=R.guardAdults&&guardDue?Math.min(reserveSeconds(g,team)>=R.fedReserve?Math.max(R.baseMax,Math.ceil(A*R.fedShare)):R.baseMax,Math.max(3,Math.ceil(A*R.baseShare))):threat.level>0?2:0;
 if(threat.level<2){if(reserveSeconds(g,team)<R.minReserve)return domestic;return threat.level===1?Math.max(domestic,base,Math.min(Math.ceil(A*R.wariness),Math.ceil(threat.host*.6))):Math.max(domestic,base);}
 return Math.max(base,Math.min(Math.ceil(A*R.warShare),Math.ceil(threat.host*R.hostMargin)));
}
/** How many Auto keeps under arms just now. */
export const autoGuardWanted=(g:Game)=>Math.max(wantedArmed(g,0),standingGuardTarget(g,0));
const armedNow=(g:Game,team:number)=>g.state.units.filter(u=>u.team===team&&u.hp>0&&!u.prisoner&&armed(u)&&u.type!=='leader'&&!isDependent(g,u)).length;
const count=(g:Game,team:number,type:BldType,finishedOnly=false)=>g.state.buildings.filter(b=>b.team===team&&b.type===type&&b.hp>0&&(!finishedOnly||g.finished(b))).length;

/** AUTO4 (BT7-1): can this society raise a barracks roof yet? With the forces layer a clear span beyond the widest roof it can raise (6 m post and thatch;
 * barracks is 8.2 m) is refused outright, so Auto work asked for a building that never got a site for 9000 s. Pure read. */
export function barracksRaisable(g:Game,team:number):boolean{
 if(g.state.forces===undefined||!CLEAR_SPAN_TYPES.has('barracks')||g.state.forces.aisled===1)return true; // aisled worlds raise it on interior posts
 return spanCapacity(g,team).metres/clearSpan(BUILDINGS.barracks)>=FORCES.structure.strained;
}
/** AUTO6: extra palisade sections wanted as building practice: while the best-suited builder is under the mastery build.lookout needs. Shared-routes worlds with Auto work on. */
const practiceSectionsWanted=(g:Game,team=0)=>{const pb=pickPracticeBuilder(g,undefined,team),d=methodDef(R.lookoutMethod);return pb&&d&&personMastery(g,pb,d.skill)<d.minMastery&&adultsOf(g,team).length>=R.practiceAdults&&reserveSeconds(g,team)>=R.practiceReserve&&g.popCap(team)-g.popNow(team)>R.practiceSpareBeds&&(g.tribe(0).wood||0)>=R.practiceWood?R.practiceSections:0;};
/** HOUSE1 (BT12-5): AUTO7's unpaidTowerOk only ever ran for a tower this list had already named, and the list still waited for the whole 50 stone, so a village that never held 50 stone (it sat at 5-82 with one far quarry)
 * never laid one out. A shared-routes Auto village now names the tower once an outcrop is known to dig; the open site raises the stone floor. */
const towerUnpaidOk=(g:Game,team:number)=>sharedAuto(g,team)&&!!nearestOutcrop(g,team,STONE_SUPPLY_RULES.farRange,undefined,true);
/** Buildings defence wants, most useful first. Read by autoGrowthWants so the one open-site/affordability rule covers them too. */
export function autoDefenceBuildWants(g:Game,team=0):BldType[]{
 const out:BldType[]=[];if(team!==0&&!sharedAuto(g,team))return out;
 const A=adultsOf(g,team).length;
 // HOUSE2 (BT13-3): a village of 7-8 adults never got a tower (the whole list waited for 8 adults and the tower for 14). A shared-routes Auto village names its first watchtower from 6 adults once guarding is due; the barracks keeps its 8.
 const flowAuto=sharedAuto(g,team);
 if(A<(flowAuto?R.minAdults:R.barracksAdults))return out;
 const threat=defenceThreat(g,team),T=invasionTuning(g);
 if(threat.level===0&&!(T.enabled&&g.state.time>=T.first*R.guardFromShare))return out;
 const t=g.tribe(team),age=t?.age??0;
 if(A>=R.barracksAdults&&!count(g,team,'barracks')&&BUILDINGS.barracks.age<=age){
  if(barracksRaisable(g,team))out.push('barracks');
  // AUTO4: not yet. A palisade section (6 wood, age 0) is the real evidence 'build.lookout' (timber frame) asks for; tickAutoDefence starts the trial.
  else if(methodsOn(g)&&teamTracked(g,team)&&!methodWorking(g,team,R.lookoutMethod)&&count(g,team,'palisade')<R.lookoutSections+practiceSectionsWanted(g,team)&&!g.state.buildings.some(b=>b.team===team&&b.type==='palisade'&&b.hp>0&&!g.finished(b)))out.push('palisade');
 }
 const towers=count(g,team,'watchtower'),wantTowers=Math.min(R.maxTowers,Math.max(flowAuto?1:0,threat.level>=2?1+Math.floor(A/10):Math.floor(A/R.towerAdults)));
 if(towers<wantTowers&&BUILDINGS.watchtower.age<=age&&((t.stone||0)>=BUILDINGS.watchtower.stone||towerUnpaidOk(g,team))&&!g.state.buildings.some(b=>b.team===team&&b.type==='watchtower'&&b.hp>0&&!g.finished(b)))out.push('watchtower');
 return out;
}

// No planner may exchange a meal in progress, a player's post or paid work for a spear.
export const spareHand=(g:Game,u:Unit)=>u.type==='worker'&&!u.militia&&!isDependent(g,u)&&!u.haulage&&u.enslavedFrom===undefined&&
 u.hp>=u.maxHp*DEFENSE_RULES.healthyFraction&&u.job!=='food'&&!u.foodRole&&!u.target&&freeDefender(u)&&availableToPlanner(u);
function craftWeapons(g:Game,team:number,want:number,urgent:boolean){
 const c=clock(g,team);if(g.state.time<(c.craft.get(team)??-Infinity)||!urgent&&breadFirst(g,team))return;
 const t=g.tribe(team),have=armedNow(g,team)+weaponStockTotal(g,team),making=g.state.units.filter(u=>u.team===team&&u.hp>0&&u.weaponWork).length;
 const queued=team===0?g.state.equipmentOrders?.filter(o=>o.kind==='spear'||o.kind==='bow'||o.kind==='blade').length??0:0;
 if(have+making+queued>=want||making>=(urgent?2:1))return;
 c.craft.set(team,g.state.time+R.craftSeconds);
 const kind=(['spear','bow'] as const).find(k=>(t.wood||0)>=WEAPONS[k].wood+(urgent?0:R.craftWoodSlack)&&(t.stone||0)>=WEAPONS[k].stone);if(!kind)return;
 if(!g.state.buildings.some(b=>b.team===team&&g.finished(b)&&['townhall','barracks','workshop','hearth'].includes(b.type)))return;
 const free=(u:Unit)=>spareHand(g,u);
 if(g.state.units.some(u=>u.team===team&&u.hp>0&&free(u)))beginWeaponWork(g,kind,team,undefined,free);
}
function armAdults(g:Game,team:number,want:number){
 const stock=weaponStockTotal(g,team);if(stock<=0||armingCallStatus(g,team).waiting>0)return;
 const gap=want-armedNow(g,team);if(gap<=0)return;
 // never pull the last hands off food: keep at least half the adults at work unless the host is already marching
 const waiting=g.state.armingCall;
 const pool=g.state.units.filter(u=>armEligible(g,u,team,false)&&spareHand(g,u)&&!u.selected&&(!waiting||waiting.until<=g.state.time||waiting.team===team||nearStores(g,u)));
 if(!pool.length)return;
 // Fill local deficiencies before raising a general levy.
 const preferred=new Set<Unit>(), eligible=new Set(pool);
 for(const row of standingGuardDistricts(g,team)){
  const missing=Math.max(0,row.want-row.adults.filter(armed).length);
  for(const u of row.adults.filter(u=>eligible.has(u)).sort((a,b)=>Math.hypot(a.x-row.hall.x,a.z-row.hall.z)-Math.hypot(b.x-row.hall.x,b.z-row.hall.z)).slice(0,missing))preferred.add(u);
 }
 g.callToArms(team,Math.min(stock,gap),[...preferred,...pool.filter(u=>!preferred.has(u))]);
}
function drill(g:Game,team:number){
 const t=g.tribe(team);if(!t||t.age<1||reserveSeconds(g,team)<R.drillReserve||!g.state.buildings.some(b=>b.team===team&&b.type==='barracks'&&g.finished(b)))return;
 const hall=g.state.buildings.find(b=>b.team===team&&b.type==='barracks'&&g.finished(b))!;
 if(g.state.units.filter(u=>u.team===team&&u.hp>0&&u.drill!=null).length>=R.maxDrill)return;
 const u=g.state.units.find(p=>p.team===team&&p.hp>0&&spareHand(g,p)&&p.order!=='gather'&&!isDependent(g,p)&&!!g.interactionSpot(p,hall));
 if(u)u.drill=0;
}
/** Diplomacy first: a ceasefire with a neighbour that has begun to eye the village (rivalInvasion vetoes a campaign while a signed peace holds), peace for any who are at war with us. */
function diplomacy(g:Game,team:number,threat:DefenceThreat,defenders:number){
 const c=clock(g,team);
 const sendPeace=(id:number)=>{
  const carrier=tradeCarrier(g,true);
  return !!carrier&&g.sendDelegation(id,'peace',carrier,'whitePeace');
 };
 // A council that has resolved on a war does not sue for peace with the same people behind its own host's back.
 const war=team===0?warUnderWay(g.state,0)?.target:undefined,mind=team===0&&governsItself(g.state,0)?strategyOf(g.state,0):undefined,meant=(id:number)=>id===war||mind?.course[id]==='take';
 for(const id of threat.foes){
  if(meant(id)&&defenders>=threat.host)continue;
  if(g.state.time<(c.peace.get(id)??0)||peaceOfferIssue(g,id))continue;
  // Sue for peace whenever the war is not already won: always while their host outnumbers our guard, otherwise only on the first try.
  if(defenders>=threat.host*1.5&&c.peace.has(id))continue;
  c.peace.set(id,g.state.time+R.peaceSeconds);
  if(sendPeace(id)&&threat.level>=2)g.banner(`Auto work sent a peace messenger to ${g.tribe(id).name}.`,6);
 }
 if(threat.level===0&&g.state.time<invasionTuning(g).first*R.guardFromShare)return;
 // Self-governing and unthreatened: whether to bind itself to peace is its ruler's choice, not a habit.
 if(mind?.steps.length&&threat.level===0)return;
 for(const t of g.state.tribes){
  if(!isRivalTeam(t.id)||!t.alive||t.hostile||meant(t.id)||!knownSettlement(g,t.id))continue;
  if(g.state.time<(c.ceasefire.get(t.id)??0)||!ceasefireEligible(g,t.id)||peaceOfferIssue(g,t.id))continue;
  c.ceasefire.set(t.id,g.state.time+R.ceasefireSeconds);sendPeace(t.id);
 }
}
/** AUTO4 (BT7-1): with a barracks wanted but its roof beyond reach, practise toward timber frame by the normal route (a palisade section gives the evidence, daily skill
 * practice the insight) and, once the method offers a paid trial, run it. No research yield; the trial costs real wood and stone and can fail. */
function pursueTimberFrame(g:Game,team:number,threat:DefenceThreat){
 const c=clock(g,team);if(g.state.time<c.trial||!methodsOn(g)||!teamTracked(g,team)||methodWorking(g,team,R.lookoutMethod)||barracksRaisable(g,team))return;
 if(adultsOf(g,team).length<R.barracksAdults||threat.level===0&&g.state.time<invasionTuning(g).first*R.guardFromShare)return;
 if(methodTrialIssue(g,team,R.lookoutMethod)!==null)return;
 c.trial=g.state.time+60;beginMethodTrial(g,team,R.lookoutMethod);
}
/** CROP1 (BT8-4): 7-8 militia sat on hold for thousands of seconds while a third of the village had no job. Between threats (none at war) armed hands that are doing nothing hunt for
 * the village (the player's own Hunt order: huntOnly, food job); when a campaign is marching they are released back to their post. Remembered by id in the clock (not saved). */
function labourMilitia(g:Game,team:number,threat:DefenceThreat,want:number){
 // AUTO6: an armed hand left on 'idle' (a stale order from before it was armed) is on no work list and on no post: put it back on hold so it can be sent to hunt or called to the wall (shared-routes worlds)
 if(g.state.worldOptions?.flowFieldVersion===1)for(const u of g.state.units){
  if(u.team!==team||u.hp<=0||!u.militia||u.prisoner||u.order!=='idle'||u.job||u.jobLock||u.node||u.target||u.huntOnly||u.drill!=null||u.demobilizing||u.emergency||u.recalled||u.expedition||u.envoy||u.visit||u.scout||u.carry>0||hasTaskCommitment(u)||isDependent(g,u))continue;
  u.order='hold';u.workReason='Armed civilian — ready to defend or raid';
 }
 if(threat.level>=2){
  for(const u of g.state.units){if(u.team===team&&u.autoDefenseHunt&&u.hp>0&&u.militia&&u.huntOnly&&u.job==='food'&&!u.carry&&!u.stationOnArrival&&!u.emergency&&!hasTaskCommitment(u)&&(u.order==='idle'||u.order==='gather')){delete u.autoDefenseHunt;u.huntOnly=false;u.job=null;u.jobLock=false;u.node=null;u.target=null;u.order='hold';u.workReason='Armed civilian — ready to defend or raid';}}
  return;
 }
 if(reserveSeconds(g,team)>=R.labourReserve)return;
 let sent=false,keepWatch=!!g.state.fullAutonomy&&want>0;
 for(const u of g.state.units){
  if(u.team!==team||u.hp<=0||!u.militia||u.standingGuard||u.prisoner||dutyOf(g,u)||u.order!=='hold'||u.stationOnArrival||u.job||u.jobLock||u.huntOnly||u.drill!=null||u.demobilizing||u.emergency||u.recalled||u.expedition||u.envoy||u.visit||u.scout||u.weaponWork||u.carry>0||hasTaskCommitment(u)||isDependent(g,u))continue;
  if(keepWatch){keepWatch=false;continue;}
  u.job='food';u.jobLock=true;u.huntOnly=true;u.node=null;u.target=null;u.order='idle';u.workCheckAt=0;u.workReason='Armed civilian hunting for the village between threats';u.autoDefenseHunt=true;sent=true;
 }
 if(sent)g.workBoard.reset();
}
/** Once per second from the main step (like planAutoGrowth); reviews every few seconds. Team 0 with Auto work on only. */
export function tickAutoDefence(g:Game,team=0){
 if((team===0?g.state.autoWorkEnabled!==true&&g.state.advisors?.military!=='auto':!sharedAuto(g,team))||g.state.ended||!g.tribe(team)?.alive||!g.started)return false;
 const c=clock(g,team),contacts=localRaiders(g,team);
 if(g.state.time<c.review){if(contacts.length||c.intercepts.size)intercept(g,c,contacts,team);return false;}
 c.review=g.state.time+R.reviewSeconds;
 const threat=defenceThreat(g,team,contacts),want=Math.max(wantedArmed(g,team,threat),standingGuardTarget(g,team)),have=armedNow(g,team);
 // Between raids a village that is fed lays in spears and bows, so that whoever is home when the horn sounds has something better than a hoe to take up.
 const pressure=raidPressure(g),A=adultsOf(g,team).length;
 if(pressure>0&&A>=R.minAdults&&seasonSafe(g,team,450))craftWeapons(g,team,Math.max(want,Math.ceil(A*Math.min(.75,.35*pressure))),pressure>=1.3); // where raids are hard two sit at the bench, and the last logs go to spears
 // Looking ahead, spears may be the best use of the next hands even before anybody has come (mind/ahead.ts).
 if(A>=4&&placeInPlan(g,team,'arms')>=0&&mayLeave(g,team,A<FIRST_YEARS.hands?FIRST_YEARS.larder:240,1,40))craftWeapons(g,team,have+weaponStockTotal(g,team)+2,false);
 // Another people's standing force, its peace and its wars are its ruler's (rivalOperations.ts, strategy). What every village does alike: arm against a host that is coming,
 // meet raiders, sound the alarm, and let its best hand learn to build.
 if(team!==0){
  if(threat.level>=2&&want>0){craftWeapons(g,team,want,true);armAdults(g,team,want);}
  intercept(g,c,contacts,team);if(seasonSafe(g,team,180))pursueTimberFrame(g,team,threat);routeConstruction(g,team);
  if(threat.level===3&&g.state.time>=c.alarm){c.alarm=g.state.time+R.alarmSeconds;
   for(const hall of g.state.buildings){if(hall.type!=='townhall'||hall.team!==team||hall.hp<=0||!g.finished(hall))continue;
    const foes=g.state.units.filter(u=>u.hp>0&&!u.prisoner&&u.type!=='worker'&&g.isFoe(team,u.team)&&Math.hypot(u.x-hall.x,u.z-hall.z)<R.alarmMeters&&seenNow(g,team,u.x,u.z));
    if(foes.length)callVillageDefense(g,hall,foes,false,team);}}
  return true;
 }
 const stock=g.tribe(team).survival;
 const waterEmergency=g.state.autoWorkEnabled===true&&g.state.survivalVersion===1&&!!stock&&
  stock.waterLiters<collectedWaterDemand(g,team)*SURVIVAL_RULES.waterWarningSeconds;
 if(want>0&&(threat.level>=2||!waterEmergency&&reserveSeconds(g,team)>=180)){craftWeapons(g,team,want,threat.level>=2);armAdults(g,team,want);if(threat.level>=1&&have>=1)drill(g,team);}
 if(team===0&&(unrestOf(g,0)?.value??0)>=50){
  const hall=g.state.buildings.find(b=>b.team===team&&b.type==='townhall'&&b.hp>0&&g.finished(b));
  if(hall){const guards=g.state.units.filter(u=>u.team===team&&u.hp>0&&u.militia&&dutyOf(g,u));
   if(guards.length<Math.min(want,Math.max(1,Math.ceil(adultsOf(g,team).length*.12)))){const w=g.state.units.find(u=>u.team===team&&u.hp>0&&u.militia&&!u.selected&&!u.jobLock&&!u.huntOnly&&['idle','hold'].includes(u.order)&&!dutyOf(g,u)&&freeDefender(u)&&!u.expedition);if(w)assignGuardDuty(g,w.id,'post',hall.x,hall.z);}}
 }
 intercept(g,c,contacts,team);
 const reserve=reserveSeconds(g,team);
 // In a food crisis, release spare hands before the hunting planner locks
 // them to hunting. Keep permanent guards, active defenders and player orders.
 if(g.state.autoWorkEnabled&&(reserve<R.minReserve/2||waterEmergency)&&threat.level<2){
  const adults=adultsOf(g,team);
  const waterHands=waterEmergency?Math.max(0,Math.ceil(adults.length/5)-adults.filter(u=>emergencyWaterHand(g,u)).length):0;
  let spare=Math.max(waterHands,reserve<R.minReserve/2?have-want:0)-g.state.units.filter(u=>u.team===team&&u.demobilizing&&u.hp>0).length;
  for(const u of g.state.units){
   if(spare<=0)break;
   if(u.team!==team||!u.militia||u.hp<=0||u.prisoner||u.standingGuard||dutyOf(g,u)||u.selected||u.target||u.emergency||u.demobilizing)continue;
   if(u.autoDefenseHunt&&u.huntOnly&&u.job==='food'&&!u.carry&&!u.node&&u.order==='idle'&&!hasTaskCommitment(u)){
    u.jobLock=false;u.huntOnly=false;u.job=null;delete u.autoDefenseHunt;
   }
   if(!freeDefender(u)||!availableToPlanner(u))continue;
   queueStandDown(g,u);spare--;
  }
 }
 if(reserve>=180)pursueTimberFrame(g,team,threat);
 labourMilitia(g,team,threat,want);routeConstruction(g,team);
 if(threat.level>=1||g.state.time>=invasionTuning(g).first*R.guardFromShare)diplomacy(g,team,threat,have);
 // a host at the gates: sound the alarm on the nearest hall so every adult answers (children and the hurt go to shelter), and keep sounding it while they are near
 if(threat.level===3&&campaignsAgainst(g,team).length&&g.state.time>=c.alarm){
  c.alarm=g.state.time+R.alarmSeconds;
  for(const hall of g.state.buildings){
   if(hall.type!=='townhall'||hall.team!==team||hall.hp<=0||!g.finished(hall))continue;
   const foes=g.state.units.filter(u=>u.team!==3&&u.hp>0&&!u.prisoner&&g.isFoe(team,u.team)&&Math.hypot(u.x-hall.x,u.z-hall.z)<R.alarmMeters&&g.visibleAt(u.x,u.z));
   if(foes.length){callVillageDefense(g,hall,foes,false,team);}}
 }
 // peace again for long enough: return surplus weapons to the stores so the hands go back to work
 // AUTO4 (BT7-4): a surplus guard is only stood down after it has stayed surplus for standDownHold seconds (a thin larder or one lost adult flipped 8 -> 0 -> 8)
 // ; a famine (reserve under half the gate) releases hands at once.
 // PLAY1 (BT10-7): shared-routes worlds judge 'surplus' against the largest guard asked for in the last standHoldWindow seconds: want fell to 0 whenever the larder dipped under the gate for one review
 // (reserve < minReserve) and the whole guard was stood down, then re-armed from scratch. A famine still releases hands at once.
 let held=want;if(g.state.worldOptions?.flowFieldVersion===1){c.guardWant.push({t:g.state.time,n:want});while(c.guardWant.length&&g.state.time-c.guardWant[0].t>Math.min(R.standHoldWindow,yearSecondsOf(g.state)))c.guardWant.shift();held=Math.max(want,...c.guardWant.map(r=>r.n));}
 // One armed person too many is nothing to a village of forty and a fifth of the hands of a camp of five; and a watch kept 'a while' is measured against the year people live in.
 const slack=adultsOf(g,team).length<R.guardAdults?0:1,hold=Math.min(R.standDownHold,yearSecondsOf(g.state)*.4),calmFor=Math.min(R.standDownSeconds,yearSecondsOf(g.state)*.2);
 if(have<=Math.max(held,0)+slack)c.surplusSince=-Infinity;else if(c.surplusSince===-Infinity)c.surplusSince=g.state.time;
 const famine=reserveSeconds(g,team)<R.minReserve/2;
 if(threat.level>0)c.quiet=g.state.time;
 else if(g.state.time-c.quiet>calmFor&&have>Math.max(held,0)+slack&&(famine||g.state.time-c.surplusSince>=hold)){
  let extra=have-Math.max(held,0);
  for(const u of g.state.units){if(extra<=0)break;if(u.team===team&&u.militia&&!u.standingGuard&&u.hp>0&&!u.prisoner&&!u.demobilizing&&availableToPlanner(u)){queueStandDown(g,u);extra--;}}
 }
 return true;
}

// AUTO6: the practice builder for timber frame (see autoLabour.ts PRACTICE_BUILDER_RULES). The pick is sticky (kept while still eligible) so the practice is not split between two near-equal hands.
const practiceIds=new WeakMap<Game['state'],Map<number,number>>();
function pickPracticeBuilder(g:Game,crew?:CrewCount,team=0):Unit|null{
 if(!sharedAuto(g,team)||!methodsOn(g)||!teamTracked(g,team)||methodWorking(g,team,PRACTICE_BUILDER_RULES.method))return null;
 const d=methodDef(PRACTICE_BUILDER_RULES.method);if(!d)return null;
 let best:Unit|null=null,bm=-1,adults=0,kept:Unit|null=null,keptMastery=0;
 let ids=practiceIds.get(g.state);if(!ids)practiceIds.set(g.state,ids=new Map());
 const keep=ids.get(team),trained=skillsEnabled(g);
 for(const p of g.state.units){
  if(p.team!==team||p.hp<=0||p.type!=='worker'||p.militia||isDependent(g,p))continue;
  // Material crews and trainees have different eligibility. Count ordinary
  // gatherers before applying any of the builder-specific exclusions.
  if(crew)countMaterialWorker(crew,p);
  if(p.prisoner)continue;
  adults++;
  if(p.emergency||p.expedition||p.envoy||p.visit||p.scout||p.hp<p.maxHp*.5)continue;
  // Most adults have never practised building. Missing or zero XP means
  // zero mastery only in skill worlds. Legacy worlds use the method fallback.
  const m=trained&&!(p.skills?.x[d.skill]?.[0])?0:personMastery(g,p,d.skill);
  if(p.id===keep){kept=p;keptMastery=m;}
  if(m>bm+1e-9||Math.abs(m-bm)<=1e-9&&best&&p.id<best.id){best=p;bm=m;}
 }
 if(crew)crew.counted=true;
 if(adults<PRACTICE_BUILDER_RULES.minAdults||!best||bm>=d.minMastery+.02)return null;
 const pick=kept&&keptMastery>=bm-.03?kept:best;
 ids.set(team,pick.id);
 return pick;
}
registerPracticeBuilderPicker(pickPracticeBuilder);
/** AUTO6: route construction to the practice builder. Between reviews the work board hands a new site to whoever stands nearest; a site with nobody on it is given to the practice builder
 * (when free and the larder is safe) through the ordinary build order, so one pair of hands does the building and learns it. Shared-routes worlds, Auto work on. */
function routeConstruction(g:Game,team:number){
 const u=pickPracticeBuilder(g,undefined,team);if(!u||!availableToPlanner(u))return;
 if(reserveSeconds(g,team)<PRACTICE_BUILDER_RULES.minReserve)return;
 let best:typeof g.state.buildings[number]|undefined,bd=Infinity;
 for(const b of g.state.buildings){
  if(b.team!==team||b.hp<=0||g.finished(b)||b.type==='farm'||b.type==='bridge'||b.type==='trench'||b.planPaused||b.plannedCost||b.renovation||b.expansion||pendingSitePreparation(b))continue;
  if(g.state.units.some(w=>w!==u&&w.hp>0&&w.team===team&&(w.buildOrder===b.id||w.order==='build'&&w.node===b)))continue;
  const d=Math.hypot(b.x-u.x,b.z-u.z);if(d>=bd||d>PRACTICE_BUILDER_RULES.maxMetres||!g.interactionSpot(u,b)||!g.workBoard.connected(g,u.x,u.z,b.x,b.z))continue;best=b;bd=d;
 }
 if(best)orderConstruction(g,best,[u]);
}

/** Mature districts maintain a resident watch rather than drawing every soldier
 * from a capital. Unassigned residents use the physically nearest hall, never
 * multiple halls, and absent civilians cannot create fictitious local demand. */
type GuardDistrict={hall:Building;adults:Unit[];want:number};
export function standingGuardDistricts(g:Game,team=0):GuardDistrict[]{
 const halls=g.state.buildings.filter(b=>b.team===team&&b.type==='townhall'&&b.hp>0&&g.finished(b));
 const rows=halls.map(hall=>({hall,adults:[] as Unit[],want:0}));
 const byHall=new Map(rows.map(r=>[r.hall.id,r]));
 for(const u of adultsOf(g,team)){
  const post=u.standingGuard?dutyOf(g,u):undefined;
  const home=byHall.get(u.homeHall??-1)??byHall.get(territoryHall(halls,post??u)?.id??-1);
  if(home&&(u.standingGuard||Math.hypot(u.x-home.hall.x,u.z-home.hall.z)<=90))home.adults.push(u);
 }
 if(team===0&&g.state.advisors?.military==='off')return rows;
 for(const r of rows){const n=r.adults.length;r.want=n>=32?Math.min(7,Math.max(5,Math.floor(n/15))):0;}
 return rows;
}
export function standingGuardTarget(g:Game,team=0){return standingGuardDistricts(g,team).reduce((n,r)=>n+r.want,0);}
function localPatrol(g:Game,u:Unit,hall:Building,blockers:Building[]){
 // Keep the patrol on dry, reachable, unobstructed ground; avoid the roof
 // centre and split sentries between different loops around the hall.
 const points:{x:number;z:number}[]=[];
 for(let i=0;i<4;i++){
  const a=u.id*2.399963+i*Math.PI*.5;
  for(const r of [24,32,16]){
   const p={x:hall.x+Math.cos(a)*r,z:hall.z+Math.sin(a)*r};
   if(!g.walkable(p.x,p.z)||blockers.some(b=>Math.abs(p.x-b.x)<b.w*.4+u.r&&Math.abs(p.z-b.z)<b.d*.4+u.r)||!g.workBoard.connected(g,u.x,u.z,p.x,p.z))continue;
   points.push(p);break;
  }
 }
 if(points.length>=2){
  if(assignGuardDuty(g,u.id,'patrol',hall.x,hall.z).accepted){const d=dutyOf(g,u)!;d.route=points;d.radius=30;return true;}
 }else{
  const spot=points[0]??g.interactionSpot(u,hall);
  if(spot&&g.walkable(spot.x,spot.z)&&g.workBoard.connected(g,u.x,u.z,spot.x,spot.z))return assignGuardDuty(g,u.id,'post',spot.x,spot.z).accepted;
 }
 return false;
}
function dismissStanding(g:Game,u:Unit){
 delete u.standingGuard;releaseGuardDuty(g,u.id);
 if(u.drill!=null){delete u.drill;delete u.drillHall;delete u.drillField;u.jobLock=false;}
 if(!u.emergency&&!u.target){u.stationOnArrival=false;u.order='hold';u.workReason='Armed civilian — ready to defend or raid';}
}
const guardReview=new WeakMap<Game['state'],number>();
export function reviewStandingGuard(g:Game){
 const s=g.state;if(!g.started||s.ended||(guardReview.get(s)??-Infinity)>s.time)return;
 guardReview.set(s,s.time+12);
 const blockers=s.buildings.filter(b=>g.solidBuilding(b));
 for(const t of s.tribes){
  if(!t.alive||t.id===3)continue;const team=t.id;
  const districts=standingGuardDistricts(g,team),halls=districts.map(d=>d.hall);
  const assigned=new Set(districts.flatMap(d=>d.adults));
  for(const u of s.units)if(u.team===team&&u.standingGuard&&!assigned.has(u)&&!u.emergency)dismissStanding(g,u);
  if(!districts.length)continue;
  const ready=reserveSeconds(g,team);
  const free=(u:Unit)=>!u.selected&&!u.target&&!u.demobilizing&&freeDefender(u)&&availableToPlanner(u);
  const kit=s.buildings.filter(b=>b.team===team&&b.hp>0&&g.finished(b)&&['watchtower','barracks','tailor'].includes(b.type));
  let missing=0;
  for(const {hall,adults:local,want} of districts){
   let all=local.filter(u=>u.standingGuard);
   if(!want){for(const u of all)dismissStanding(g,u);continue;}
   enableCombatDoctrine(g,{guardDuty:true});
   const nearby=(u:Unit)=>Math.hypot(u.x-hall.x,u.z-hall.z)<=90;
   const rank=(u:Unit)=>Math.hypot(u.x-hall.x,u.z-hall.z)-(u.combatXP??0)*.5-(u.packAnimal?.species==='horse'?60:0);
   const danger=s.units.filter(e=>Math.hypot(e.x-hall.x,e.z-hall.z)<70&&guardThreat(g,team,e));
   // Release surplus only in peace (e.g. a district lost residents), never on
   // contact with an attacker. Retain the experienced guards.
   if(!danger.length&&all.length>want){all=all.sort((a,b)=>rank(a)-rank(b));for(const u of all.slice(want))dismissStanding(g,u);all=all.slice(0,want);}
   const recruit=(u:Unit)=>{u.standingGuard=true;u.profession='fighting';all.push(u);};
   if(ready>=180&&all.length<want){
    // Do not appropriate player-authored guard duties, postings, journeys or
    // essential food work. Former hunters can rejoin only with ample reserves.
    const candidates=local.filter(u=>u.militia&&u.type!=='worker'&&!u.standingGuard&&!dutyOf(g,u)&&nearby(u)&&free(u)&&!u.foodRole&&u.job!=='food').sort((a,b)=>rank(a)-rank(b));
    for(const u of candidates.slice(0,want-all.length))recruit(u);
    if(ready>=R.labourReserve&&all.length<want){
     for(const u of local.filter(u=>u.militia&&u.type!=='worker'&&!u.standingGuard&&!dutyOf(g,u)&&nearby(u)&&u.huntOnly&&!u.carry&&!u.selected&&!u.target&&!u.emergency&&!hasTaskCommitment(u)&&!u.stationOnArrival).slice(0,want-all.length)){
      delete u.autoDefenseHunt;u.huntOnly=false;u.job=null;u.jobLock=false;u.foodRole=undefined;u.node=null;u.order='hold';recruit(u);
     }
    }
    const gap=want-all.length;
    if(gap>0){
     const waiting=s.armingCall;
     const pool=local.filter(u=>nearby(u)&&armEligible(g,u,team,false)&&free(u)&&spareHand(g,u)&&(!waiting||waiting.until<=s.time||nearStores(g,u))).sort((a,b)=>rank(a)-rank(b));
     if(pool.length&&weaponStockTotal(g,team))g.callToArms(team,Math.min(gap,weaponStockTotal(g,team)),pool);
     // Immediately promote those who really reached the stores; walkers are
     // only counted following actual arming by the existing call.
     for(const u of pool.filter(u=>u.militia&&u.type!=='worker').slice(0,gap))recruit(u);
     missing+=Math.max(0,want-all.length);
    }
   }
   const localKit=kit.filter(b=>Math.hypot(b.x-hall.x,b.z-hall.z)<=100&&territoryHall(halls,b)===hall);
   const towers=localKit.filter(b=>b.type==='watchtower'),barracks=localKit.filter(b=>b.type==='barracks');
   const liveGuards=all.filter(u=>u.militia&&u.type!=='worker');
   let training=liveGuards.filter(u=>u.drill!=null).length;
   for(const u of liveGuards){
    if(danger.length&&u.drill!=null){delete u.drill;delete u.drillHall;delete u.drillField;u.jobLock=false;u.order='hold';training--;}
    if(u.emergency||u.target||u.resting||u.recalled||u.drill!=null||hasTaskCommitment(u)||u.selected||u.jobLock||u.carry)continue;
    // Old empire saves may have every standing guard assigned to the capital.
    // Re-home only their automatic standing watch; manually assigned posts
    // are never promoted into this group by the new recruitment rules.
    const previous=dutyOf(g,u);
    if(previous&&(Math.hypot(previous.x-hall.x,previous.z-hall.z)>100||previous.kind==='patrol'&&!previous.route?.length))releaseGuardDuty(g,u.id);
    if(u.packAnimal?.species==='horse'&&!mountIssue(g,u))mountRider(g,u.id);
    if(!wornArmor(g,u)){const has=bodyArmor(g,u),a=s.armor?.assets.find(a=>a.team===team&&a.holder.kind==='cache'&&(!has||ARMOR_BY_KIND[a.kind].protection>ARMOR_BY_KIND[has.kind].protection)&&!armorEquipIssue(g,u.id,a.id));if(a)equipArmor(g,u.id,a.id);}
    // Never erase the post on contact: it is the persisted return leash.
    if(danger.length&&nearby(u)&&dutyOf(g,u)?.kind!=='tower'){
     const enemy=danger.filter(e=>g.workBoard.connected(g,u.x,u.z,e.x,e.z)).sort((a,b)=>Math.hypot(a.x-u.x,a.z-u.z)-Math.hypot(b.x-u.x,b.z-u.z))[0];
     if(enemy&&(dutyOf(g,u)||localPatrol(g,u,hall,blockers))){u.target=enemy;u.order='attack';u.workReason='District guard · intercepting attackers';g.invalidateRoute(u);continue;}
    }
    if(dutyOf(g,u))continue;
    const tower=towers.find(b=>!s.guardDuties?.some(d=>d.kind==='tower'&&d.buildingId===b.id)&&!!g.interactionSpot(u,b));
    if(tower&&liveGuards.filter(p=>dutyOf(g,p)?.kind==='tower').length<Math.max(1,liveGuards.length-2)&&assignTowerGuard(g,u.id,tower.id).accepted)continue;
    // Then the gates, one each, while enough are left to walk the rounds.
    const post=liveGuards.filter(p=>dutyOf(g,p)?.kind==='post').length<Math.max(1,liveGuards.length-2)?gatePosts(g,team,hall,90).find(p=>g.workBoard.connected(g,u.x,u.z,p.x,p.z)):undefined;
    if(post&&assignGuardDuty(g,u.id,'post',post.x,post.z).accepted){dutyOf(g,u)!.gate=post.gate;u.workReason='Watching the gate';continue;}
    const yard=barracks.find(b=>!!g.interactionSpot(u,b));
    if(!danger.length&&ready>=180&&yard&&training<2){u.drill=0;u.drillHall=yard.id;u.order='hold';u.jobLock=true;u.workReason='District guard · training';training++;continue;}
    localPatrol(g,u,hall,blockers);
   }
   // Rotate patrols through real local barracks without pulling tower crews.
   if(!danger.length&&ready>=180&&training<2&&barracks.length&&liveGuards.length>=4){
    const trainee=liveGuards.filter(u=>dutyOf(g,u)?.kind==='patrol'&&!u.selected&&!u.target&&!u.emergency&&!u.resting&&!u.jobLock&&!hasTaskCommitment(u)&&!u.carry&&u.drill==null).sort((a,b)=>(a.combatXP??0)-(b.combatXP??0)||a.id-b.id)[0];
    if(trainee){const yard=barracks.find(b=>!!g.interactionSpot(trainee,b));if(yard){releaseGuardDuty(g,trainee.id);trainee.drill=0;trainee.drillHall=yard.id;trainee.order='hold';trainee.jobLock=true;}}
   }
   const wants=(u:Unit)=>{if(wornArmor(g,u))return false;const has=bodyArmor(g,u);return !has||ARMOR_BY_KIND[ARMOR_MAKES[armorMakers(g,u).recipe].kind].protection>ARMOR_BY_KIND[has.kind].protection;};
   if(ready>=240&&liveGuards.some(u=>wants(u))&&!s.production?.projects.some(p=>p.team===team&&isArmorRecipe(p.recipe)&&!['complete','lost'].includes(p.phase))){
    const make=armorMakers(g,liveGuards.find(u=>wants(u))!),site=make.places.find(b=>Math.hypot(b.x-hall.x,b.z-hall.z)<=100);if(site){const hand=local.find(u=>u.type==='worker'&&!u.standingGuard&&free(u)&&u.job!=='food'&&!u.foodRole&&!productionIssue(g,make.recipe,site.id,u.id));if(hand)beginProduction(g,make.recipe,site.id,hand.id);}
   }
  }
  if(missing&&ready>=180)craftWeapons(g,team,armedNow(g,team)+missing,false);
 }
}
