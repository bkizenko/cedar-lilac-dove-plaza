// AUTO3 (BT6-3): Auto work defends the village. BT6's unattended Auto run reached year 3 with a hall, huts and fields and no armed person at all: two rivals
// declared war "for weakness" (rivalInvasion.ts scores a target with <=5 armed adults as an opportunity) and an 8-man army marched on a village that had never
// made a weapon. This planner is the defence counterpart of autoGrowth.ts: with Auto work on it measures the threat (live campaigns against the village, hostile
// neighbours, how long until the first invasion is possible), keeps an armed share proportional to the village and the threat, builds a barracks and watchtowers,
// has weapons crafted, arms adults at the stores, sounds the alarm when a host closes in, and uses the ordinary diplomacy (ceasefire, then peace) rather than
// wait to be burned out. Everything goes through the existing commands (beginWeaponWork, callToArms, proposePeace, callVillageDefense); it spends only real
// stock and never while the larder is in famine. Optional state: none (the review clock and per-neighbour cooldowns live in WeakMaps).
import type {Game} from './sim';
import type {BldType} from './types';
import {isDependent,reserveSeconds,nearestOutcrop,STONE_SUPPLY_RULES} from './settlement';
import {BUILDINGS} from './constants';
import {WEAPONS,beginWeaponWork} from './warfare';
import {armEligible,weaponStockTotal,armingCallStatus} from './armingCall';
import {callVillageDefense} from './defense';
import {campaignsAgainst,invasionTuning} from './rivalInvasion';
import {peaceOfferIssue,ceasefireEligible} from './peace';
import {knownSettlement} from './barter';
import {isRivalTeam} from './factions';
import {queueStandDown} from './demobilization';
import {spanCapacity} from './forces/buildings';
import {hasTaskCommitment} from './workCommitments';
import {FORCES} from './forces/rules';
import {CLEAR_SPAN_TYPES,clearSpan} from './buildingTraits';
import {methodsOn,teamTracked,methodWorking,personMastery} from './methods/state';
import {methodDef} from './methods/defs';
import {PRACTICE_BUILDER_RULES} from './autoLabour';
import {registerPracticeBuilderPicker} from './practiceBuilderRegistry';
import type {Unit} from './types';
import {sharedRoutes} from './entrances';
import {orderConstruction} from './construction';
import {pendingSitePreparation} from './sitePreparation';
import {methodTrialIssue,beginMethodTrial} from './methods/trial';

export const AUTO_DEFENCE_RULES={reviewSeconds:10,/** share of the first-invasion time after which the village keeps a standing guard */guardFromShare:.4,minAdults:6,guardAdults:10,baseShare:.3,baseMax:8,
 warShare:.6,/** the most of the adults a mere probe or a hostile neighbour calls up */wariness:.4,hostMargin:.9,minReserve:240,craftSeconds:20,craftWoodSlack:12,barracksAdults:8,towerAdults:14,towerStone:30,maxTowers:3,alarmMeters:140,alarmSeconds:8,
 peaceSeconds:150,ceasefireSeconds:420,standDownSeconds:600,/** AUTO4 (BT7-4): a guard stays up this long after it first looks surplus before anyone is stood down (it flipped 8 -> 0 -> 8 every few hundred seconds) */standDownHold:900,/** PLAY1: window over which the largest recent guard request keeps a standing guard up */standHoldWindow:2400,/** AUTO4: the method that lets a society raise a hall wider than 6 m (timber frame); learnt by building a palisade, then a paid trial */lookoutMethod:'build.lookout',/** CROP1 (BT8-4): palisade sections Auto raises while practising toward timber frame (each finished section feeds the method's insight, see methods timberPractice) */lookoutSections:3,/** AUTO6: more sections, one at a time, while the practice builder is still short of the mastery timber frame asks for (a section is 6 logs and 12 s of building: the cheapest real practice there is) */practiceSections:7,/** AUTO6: practice sections wait for a village this big with this much ready food (ten sections at t1200 cost a pop-11 village its harvest hands) */practiceAdults:14,practiceReserve:480,/** AUTO6: and only with beds to spare and logs in hand (a cheap section placed first starved the hut of its logs) */practiceSpareBeds:3,practiceWood:60,/** CROP1: armed hands with no threat about hunt for the village while the larder is under this many seconds */labourReserve:2400,drillReserve:1400,maxDrill:2} as const;
const R=AUTO_DEFENCE_RULES;
type Clock={guardWant:{t:number;n:number}[];labour:Set<number>;review:number;craft:number;alarm:number;quiet:number;surplusSince:number;trial:number;peace:Map<number,number>;ceasefire:Map<number,number>};
const clocks=new WeakMap<Game['state'],Clock>();
const clock=(g:Game):Clock=>{let c=clocks.get(g.state);if(!c){c={guardWant:[],labour:new Set(),review:-Infinity,craft:-Infinity,alarm:-Infinity,quiet:0,surplusSince:-Infinity,trial:-Infinity,peace:new Map(),ceasefire:new Map()};clocks.set(g.state,c);}return c;};
const armed=(u:{militia?:boolean;type:string})=>!!u.militia||!['worker','leader'].includes(u.type);
const adultsOf=(g:Game,team:number)=>g.state.units.filter(u=>u.team===team&&u.hp>0&&!u.prisoner&&!isDependent(g,u)&&u.type!=='leader');

/** 0 quiet, 1 wary (a neighbour is probing or a standing guard is due), 2 at war (declared, hosts marching), 3 a host is at the gates. */
export type DefenceThreat={level:0|1|2|3;host:number;nearest:number;foes:number[]};
/** Pure read. `host` is the largest force known to be coming (a marching army's living men, else the rival's likely levy); `nearest` the metres from the hall to the closest marching fighter. */
export function defenceThreat(g:Game,team=0):DefenceThreat{
 const camps=campaignsAgainst(g,team),T=invasionTuning(g);let level:0|1|2|3=0,host=0,nearest=Infinity;
 const halls=g.state.buildings.filter(b=>b.team===team&&b.type==='townhall'&&b.hp>0&&g.finished(b));
 for(const c of camps){
  const raiders=g.state.units.filter(u=>c.armyIds.includes(u.id)&&u.hp>0&&u.team===c.team&&!u.prisoner);
  const likely=Math.max(4,Math.ceil(adultsOf(g,c.team).length*T.force));
  host=Math.max(host,raiders.length||likely);
  if(c.phase==='scouting'||c.phase==='demand')level=Math.max(level,1) as 0|1|2|3;
  else{level=Math.max(level,2) as 0|1|2|3;
   for(const u of raiders)for(const h of halls)nearest=Math.min(nearest,Math.hypot(u.x-h.x,u.z-h.z));
   if(nearest<=R.alarmMeters)level=3;}
 }
 const foes:number[]=[];
 for(const t of g.state.tribes)if(isRivalTeam(t.id)&&t.alive&&g.isFoe(team,t.id)&&knownSettlement(g,t.id)){foes.push(t.id);level=Math.max(level,1) as 0|1|2|3;host=Math.max(host,Math.ceil(adultsOf(g,t.id).length*T.force));}
 return {level,host,nearest,foes};
}
/** How many armed adults this village wants now: nothing while it is small, young or starving; a standing guard in proportion to its adults once a neighbour could march;
 * and, under a war threat, enough to meet the host the rival can send (never more than most of the village). */
export function wantedArmed(g:Game,team=0,threat=defenceThreat(g,team)):number{
 const A=adultsOf(g,team).length;if(A<R.minAdults)return 0;
 const T=invasionTuning(g),guardDue=T.enabled&&g.state.time>=T.first*R.guardFromShare;
 if(threat.level===0&&(!guardDue||A<R.guardAdults))return 0;
 const base=A>=R.guardAdults&&guardDue?Math.min(R.baseMax,Math.max(3,Math.ceil(A*R.baseShare))):threat.level>0?2:0;
 if(threat.level<2){if(reserveSeconds(g,team)<R.minReserve)return 0;return threat.level===1?Math.max(base,Math.min(Math.ceil(A*R.wariness),Math.ceil(threat.host*.6))):base;}
 return Math.max(base,Math.min(Math.ceil(A*R.warShare),Math.ceil(threat.host*R.hostMargin)));
}
const armedNow=(g:Game,team:number)=>g.state.units.filter(u=>u.team===team&&u.hp>0&&!u.prisoner&&armed(u)&&u.type!=='leader'&&!isDependent(g,u)).length;
const count=(g:Game,team:number,type:BldType,finishedOnly=false)=>g.state.buildings.filter(b=>b.team===team&&b.type===type&&b.hp>0&&(!finishedOnly||g.finished(b))).length;

/** AUTO4 (BT7-1): can this society raise a barracks roof yet? With the forces layer a clear span beyond the widest roof it can raise (6 m post and thatch;
 * barracks is 8.2 m) is refused outright, so Auto work asked for a building that never got a site for 9000 s. Pure read. */
export function barracksRaisable(g:Game,team:number):boolean{
 if(g.state.forces===undefined||!CLEAR_SPAN_TYPES.has('barracks')||g.state.forces.aisled===1)return true; // aisled worlds raise it on interior posts
 return spanCapacity(g,team).metres/clearSpan(BUILDINGS.barracks)>=FORCES.structure.strained;
}
/** AUTO6: extra palisade sections wanted as building practice: while the best-suited builder is under the mastery build.lookout needs. Shared-routes worlds with Auto work on. */
const practiceSectionsWanted=(g:Game)=>{const pb=pickPracticeBuilder(g),d=methodDef(R.lookoutMethod);return pb&&d&&personMastery(g,pb,d.skill)<d.minMastery&&adultsOf(g,0).length>=R.practiceAdults&&reserveSeconds(g,0)>=R.practiceReserve&&g.popCap(0)-g.popNow(0)>R.practiceSpareBeds&&(g.tribe(0).wood||0)>=R.practiceWood?R.practiceSections:0;};
/** HOUSE1 (BT12-5): AUTO7's unpaidTowerOk only ever ran for a tower this list had already named, and the list still waited for the whole 50 stone, so a village that never held 50 stone (it sat at 5-82 with one far quarry)
 * never laid one out. A shared-routes Auto village now names the tower once an outcrop is known to dig; the open site raises the stone floor. */
const towerUnpaidOk=(g:Game,team:number)=>team===0&&g.state.worldOptions?.flowFieldVersion===1&&g.state.autoWorkEnabled===true&&!!nearestOutcrop(g,0,STONE_SUPPLY_RULES.farRange,undefined,true);
/** Buildings defence wants, most useful first. Read by autoGrowthWants so the one open-site/affordability rule covers them too. */
export function autoDefenceBuildWants(g:Game,team=0):BldType[]{
 const out:BldType[]=[];if(team!==0)return out;
 const A=adultsOf(g,team).length;
 // HOUSE2 (BT13-3): a village of 7-8 adults never got a tower (the whole list waited for 8 adults and the tower for 14). A shared-routes Auto village names its first watchtower from 6 adults once guarding is due; the barracks keeps its 8.
 const flowAuto=g.state.worldOptions?.flowFieldVersion===1&&g.state.autoWorkEnabled===true;
 if(A<(flowAuto?R.minAdults:R.barracksAdults))return out;
 const threat=defenceThreat(g,team),T=invasionTuning(g);
 if(threat.level===0&&!(T.enabled&&g.state.time>=T.first*R.guardFromShare))return out;
 const t=g.tribe(team),age=t?.age??0;
 if(A>=R.barracksAdults&&!count(g,team,'barracks')&&BUILDINGS.barracks.age<=age){
  if(barracksRaisable(g,team))out.push('barracks');
  // AUTO4: not yet. A palisade section (6 wood, age 0) is the real evidence 'build.lookout' (timber frame) asks for; tickAutoDefence starts the trial.
  else if(methodsOn(g)&&teamTracked(g,team)&&!methodWorking(g,team,R.lookoutMethod)&&count(g,team,'palisade')<R.lookoutSections+practiceSectionsWanted(g)&&!g.state.buildings.some(b=>b.team===team&&b.type==='palisade'&&b.hp>0&&!g.finished(b)))out.push('palisade');
 }
 const towers=count(g,team,'watchtower'),wantTowers=Math.min(R.maxTowers,Math.max(flowAuto?1:0,threat.level>=2?1+Math.floor(A/10):Math.floor(A/R.towerAdults)));
 if(towers<wantTowers&&BUILDINGS.watchtower.age<=age&&((t.stone||0)>=BUILDINGS.watchtower.stone||towerUnpaidOk(g,team))&&!g.state.buildings.some(b=>b.team===team&&b.type==='watchtower'&&b.hp>0&&!g.finished(b)))out.push('watchtower');
 return out;
}

function craftWeapons(g:Game,team:number,want:number,urgent:boolean){
 const c=clock(g);if(g.state.time<c.craft)return;
 const t=g.tribe(team),have=armedNow(g,team)+weaponStockTotal(g,team),making=g.state.units.filter(u=>u.team===team&&u.hp>0&&u.weaponWork).length;
 if(have+making>=want||making>=(urgent?2:1))return;
 c.craft=g.state.time+R.craftSeconds;
 const kind=(['spear','bow'] as const).find(k=>(t.wood||0)>=WEAPONS[k].wood+(urgent?0:R.craftWoodSlack)&&(t.stone||0)>=WEAPONS[k].stone);if(!kind)return;
 if(!g.state.buildings.some(b=>b.team===team&&g.finished(b)&&['townhall','barracks','workshop','hearth'].includes(b.type)))return;
 beginWeaponWork(g,kind,team);
}
function armAdults(g:Game,team:number,want:number){
 const stock=weaponStockTotal(g,team);if(stock<=0||armingCallStatus(g,team).waiting>0)return;
 const gap=want-armedNow(g,team);if(gap<=0)return;
 // never pull the last hands off food: keep at least half the adults at work unless the host is already marching
 const pool=g.state.units.filter(u=>armEligible(g,u,team,false));if(!pool.length)return;
 g.callToArms(team,Math.min(stock,gap),pool);
}
function drill(g:Game,team:number){
 const t=g.tribe(team);if(!t||t.age<1||reserveSeconds(g,team)<R.drillReserve||!g.state.buildings.some(b=>b.team===team&&b.type==='barracks'&&g.finished(b)))return;
 const hall=g.state.buildings.find(b=>b.team===team&&b.type==='barracks'&&g.finished(b))!;
 if(g.state.units.filter(u=>u.team===team&&u.hp>0&&u.drill!=null).length>=R.maxDrill)return;
 const u=g.state.units.find(p=>p.team===team&&p.hp>0&&p.type==='worker'&&!p.militia&&['idle','hold'].includes(p.order)&&p.drill==null&&!p.jobLock&&!p.scout&&!p.visit&&!p.foundingJourney&&!p.expedition&&!p.envoy&&!p.emergency&&!p.haulageWork&&!p.farmToolWork&&!p.weaponWork&&!p.waterWork&&p.carry===0&&!isDependent(g,p)&&!!g.interactionSpot(p,hall));
 if(u)u.drill=0;
}
/** Diplomacy first: a ceasefire with a neighbour that has begun to eye the village (rivalInvasion vetoes a campaign while a signed peace holds), peace for any who are at war with us. */
function diplomacy(g:Game,team:number,threat:DefenceThreat,defenders:number){
 const c=clock(g);
 for(const id of threat.foes){
  if(g.state.time<(c.peace.get(id)??0)||peaceOfferIssue(g,id))continue;
  // Sue for peace whenever the war is not already won: always while their host outnumbers our guard, otherwise only on the first try.
  if(defenders>=threat.host*1.5&&c.peace.has(id))continue;
  c.peace.set(id,g.state.time+R.peaceSeconds);
  if(g.proposePeace(id,'whitePeace')&&threat.level>=2)g.banner(`Auto work sent a peace messenger to ${g.tribe(id).name}.`,6);
 }
 if(threat.level===0&&g.state.time<invasionTuning(g).first*R.guardFromShare)return;
 for(const t of g.state.tribes){
  if(!isRivalTeam(t.id)||!t.alive||t.hostile||!knownSettlement(g,t.id))continue;
  if(g.state.time<(c.ceasefire.get(t.id)??0)||!ceasefireEligible(g,t.id)||peaceOfferIssue(g,t.id))continue;
  c.ceasefire.set(t.id,g.state.time+R.ceasefireSeconds);g.proposePeace(t.id,'whitePeace');
 }
}
/** AUTO4 (BT7-1): with a barracks wanted but its roof beyond reach, practise toward timber frame by the normal route (a palisade section gives the evidence, daily skill
 * practice the insight) and, once the method offers a paid trial, run it. No research yield; the trial costs real wood and stone and can fail. */
function pursueTimberFrame(g:Game,team:number,threat:DefenceThreat){
 const c=clock(g);if(g.state.time<c.trial||!methodsOn(g)||!teamTracked(g,team)||methodWorking(g,team,R.lookoutMethod)||barracksRaisable(g,team))return;
 if(adultsOf(g,team).length<R.barracksAdults||threat.level===0&&g.state.time<invasionTuning(g).first*R.guardFromShare)return;
 if(methodTrialIssue(g,team,R.lookoutMethod)!==null)return;
 c.trial=g.state.time+60;beginMethodTrial(g,team,R.lookoutMethod);
}
/** CROP1 (BT8-4): 7-8 militia sat on hold for thousands of seconds while a third of the village had no job. Between threats (none at war) armed hands that are doing nothing hunt for
 * the village (the player's own Hunt order: huntOnly, food job); when a campaign is marching they are released back to their post. Remembered by id in the clock (not saved). */
function labourMilitia(g:Game,team:number,threat:DefenceThreat){
 const c=clock(g);
 // AUTO6: an armed hand left on 'idle' (a stale order from before it was armed) is on no work list and on no post: put it back on hold so it can be sent to hunt or called to the wall (shared-routes worlds)
 if(g.state.worldOptions?.flowFieldVersion===1)for(const u of g.state.units){
  if(u.team!==team||u.hp<=0||!u.militia||u.prisoner||u.order!=='idle'||u.job||u.jobLock||u.node||u.target||u.huntOnly||u.drill!=null||u.demobilizing||u.emergency||u.recalled||u.expedition||u.envoy||u.visit||u.scout||u.carry>0||hasTaskCommitment(u)||isDependent(g,u))continue;
  u.order='hold';u.workReason='Armed civilian — ready to defend or raid';
 }
 if(threat.level>=2){
  for(const id of c.labour){const u=g.state.units.find(p=>p.id===id);if(u&&u.hp>0&&u.militia&&u.huntOnly){u.huntOnly=false;u.job=null;u.jobLock=false;u.node=null;u.target=null;u.order='hold';u.workReason='Armed civilian — ready to defend or raid';}}
  c.labour.clear();return;
 }
 if(reserveSeconds(g,team)>=R.labourReserve)return;
 let sent=false;
 for(const u of g.state.units){
  if(u.team!==team||u.hp<=0||!u.militia||u.prisoner||u.order!=='hold'||u.job||u.jobLock||u.huntOnly||u.drill!=null||u.demobilizing||u.emergency||u.recalled||u.expedition||u.envoy||u.visit||u.scout||u.weaponWork||u.carry>0||hasTaskCommitment(u)||isDependent(g,u))continue;
  u.job='food';u.jobLock=true;u.huntOnly=true;u.node=null;u.target=null;u.order='idle';u.workCheckAt=0;u.workReason='Armed civilian hunting for the village between threats';c.labour.add(u.id);sent=true;
 }
 if(sent)g.workBoard.reset();
}
/** Once per second from the main step (like planAutoGrowth); reviews every few seconds. Team 0 with Auto work on only. */
export function tickAutoDefence(g:Game,team=0){
 if(g.state.autoWorkEnabled!==true||g.state.ended||!g.tribe(team)?.alive||!g.started)return false;
 const c=clock(g);if(g.state.time<c.review)return false;c.review=g.state.time+R.reviewSeconds;
 const threat=defenceThreat(g,team),want=wantedArmed(g,team,threat),have=armedNow(g,team);
 if(want>0){craftWeapons(g,team,want,threat.level>=2);armAdults(g,team,want);if(threat.level>=1&&have>=1)drill(g,team);}
 pursueTimberFrame(g,team,threat);labourMilitia(g,team,threat);routeConstruction(g,team);
 if(threat.level>=1||g.state.time>=invasionTuning(g).first*R.guardFromShare)diplomacy(g,team,threat,have);
 // a host at the gates: sound the alarm on the nearest hall so every adult answers (children and the hurt go to shelter), and keep sounding it while they are near
 if(threat.level===3&&g.state.time>=c.alarm){
  c.alarm=g.state.time+R.alarmSeconds;
  const hall=g.state.buildings.filter(b=>b.team===team&&b.type==='townhall'&&b.hp>0&&g.finished(b)).sort((a,b)=>0)[0];
  if(hall){const foes=g.state.units.filter(u=>u.hp>0&&!u.prisoner&&g.isFoe(team,u.team)&&Math.hypot(u.x-hall.x,u.z-hall.z)<R.alarmMeters&&g.visibleAt(u.x,u.z));
   if(foes.length){callVillageDefense(g,hall,foes,false,team);}}
 }
 // peace again for long enough: return surplus weapons to the stores so the hands go back to work
 // AUTO4 (BT7-4): a surplus guard is only stood down after it has stayed surplus for standDownHold seconds (a thin larder or one lost adult flipped 8 -> 0 -> 8)
 // ; a famine (reserve under half the gate) releases hands at once.
 // PLAY1 (BT10-7): shared-routes worlds judge 'surplus' against the largest guard asked for in the last standHoldWindow seconds: want fell to 0 whenever the larder dipped under the gate for one review
 // (reserve < minReserve) and the whole guard was stood down, then re-armed from scratch. A famine still releases hands at once.
 let held=want;if(g.state.worldOptions?.flowFieldVersion===1){c.guardWant.push({t:g.state.time,n:want});while(c.guardWant.length&&g.state.time-c.guardWant[0].t>R.standHoldWindow)c.guardWant.shift();held=Math.max(want,...c.guardWant.map(r=>r.n));}
 if(have<=Math.max(held,0)+1)c.surplusSince=-Infinity;else if(c.surplusSince===-Infinity)c.surplusSince=g.state.time;
 const famine=reserveSeconds(g,team)<R.minReserve/2;
 if(threat.level>0)c.quiet=g.state.time;
 else if(g.state.time-c.quiet>R.standDownSeconds&&have>Math.max(held,0)+1&&(famine||g.state.time-c.surplusSince>=R.standDownHold)){
  let extra=have-Math.max(held,0);
  for(const u of g.state.units){if(extra<=0)break;if(u.team===team&&u.militia&&u.hp>0&&!u.prisoner&&!u.demobilizing){queueStandDown(g,u);extra--;}}
 }
 return true;
}

// AUTO6: the practice builder for timber frame (see autoLabour.ts PRACTICE_BUILDER_RULES). The pick is sticky (kept while still eligible) so the practice is not split between two near-equal hands.
const practiceIds=new WeakMap<Game['state'],number>();
function pickPracticeBuilder(g:Game):Unit|null{
 if(g.state.autoWorkEnabled!==true||!sharedRoutes(g)||!methodsOn(g)||!teamTracked(g,0)||methodWorking(g,0,PRACTICE_BUILDER_RULES.method))return null;
 const d=methodDef(PRACTICE_BUILDER_RULES.method);if(!d)return null;
 let best:Unit|null=null,bm=-1,adults=0,kept:Unit|null=null;const keep=practiceIds.get(g.state);
 for(const p of g.state.units){
  if(p.team!==0||p.hp<=0||p.type!=='worker'||p.militia||p.prisoner||isDependent(g,p))continue;adults++;
  if(p.emergency||p.expedition||p.envoy||p.visit||p.scout||p.hp<p.maxHp*.5)continue;
  if(p.id===keep)kept=p;
  const m=personMastery(g,p,d.skill);if(m>bm+1e-9||Math.abs(m-bm)<=1e-9&&best&&p.id<best.id){best=p;bm=m;}
 }
 if(adults<PRACTICE_BUILDER_RULES.minAdults||!best||bm>=d.minMastery+.02)return null;
 const pick=kept&&personMastery(g,kept,d.skill)>=bm-.03?kept:best;practiceIds.set(g.state,pick.id);return pick;
}
registerPracticeBuilderPicker(pickPracticeBuilder);
/** AUTO6: route construction to the practice builder. Between reviews the work board hands a new site to whoever stands nearest; a site with nobody on it is given to the practice builder
 * (when free and the larder is safe) through the ordinary build order, so one pair of hands does the building and learns it. Shared-routes worlds, Auto work on. */
function routeConstruction(g:Game,team:number){
 if(team!==0)return;const u=pickPracticeBuilder(g);if(!u||u.jobLock||u.buildOrder!==undefined||u.order==='build'||u.carry>0||u.constructionQueue||u.resting||u.shelterId||u.recalled||u.stationOnArrival||u.drill!=null||u.escortId!==undefined||hasTaskCommitment(u))return;
 if(!['idle','gather','hold'].includes(u.order)||reserveSeconds(g,team)<PRACTICE_BUILDER_RULES.minReserve)return;
 let best:typeof g.state.buildings[number]|undefined,bd=Infinity;
 for(const b of g.state.buildings){
  if(b.team!==team||b.hp<=0||g.finished(b)||b.type==='farm'||b.type==='bridge'||b.type==='trench'||b.planPaused||b.plannedCost||b.renovation||b.expansion||pendingSitePreparation(b))continue;
  if(g.state.units.some(w=>w!==u&&w.hp>0&&w.team===team&&(w.buildOrder===b.id||w.order==='build'&&w.node===b)))continue;
  const d=Math.hypot(b.x-u.x,b.z-u.z);if(d>=bd||d>PRACTICE_BUILDER_RULES.maxMetres||!g.interactionSpot(u,b)||!g.workBoard.connected(g,u.x,u.z,b.x,b.z))continue;best=b;bd=d;
 }
 if(best)orderConstruction(g,best,[u]);
}
