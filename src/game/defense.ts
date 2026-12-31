import {assignedField} from './fieldTransit';
import {resumeFieldAfterDefense} from './fieldWork';
import {inStep,onceAStep} from './practiceBuilderRegistry';
import {workOf} from './calledUp';
import {standDownKeepArms,takeUpArms} from './soldierLife';
import {calledToFight,uponMe} from './muster';
import {hornTarget,hornWatch,noteEnemySeen,onTheWay,soundHorn} from './horn';
import {weaponDamage,materialBladeDamage} from './weaponGrades';
import {buildingHousingPlaces} from './buildingFabric';
import {completeWeaponKit,interruptArmingPickup,weaponStockTotal} from './armingCall';
import {gunsReady,issueGun} from './arms/issueGun';
import {defenseNeighbors} from './defenseNeighbors';
import {hasActiveRustling} from './rustling';
import {hasPrisonerGuardDuty,livePrisonerGuardIds} from './prisonerGuardQueries';
import {contactYieldingTo} from './encounters';
import {passiveRaidScout,peacefulVisit,unarmedCampCarrier} from './defenseVisitors';
import {isSocietyPeaceMessengerFor,isSocietyRaidActorFor} from './rivalActivity';
import {peacefulTraderFor} from './traderInteraction';
import {missionMayTargetCivilian,occupationProtectsCivilian} from './conflictIntent';
import type {Game} from './sim';
import type {Unit,Building} from './types';
import {UNITS,AGE_STAT,BUILDINGS} from './constants';
import {supplyDrops,supplyApproach,supplyReached,type SupplyDrop} from './campAnchor';
import {isDependent,reserveSeconds} from './settlement';
import {snatchUp,timeFor} from './snatch';
import {queueStandDown,withdrawingRaider,withdrawingFromDefense,canReturnAfterDefense} from './demobilization';

import {deferConstructionForDefense} from './constructionQueue';
import {assignFormation,formationOf} from './combatDoctrine';
import {isLeaving} from './battleState';
import {chaseHook} from './pursuitHook';
import {standsAndFights} from './fightOrFlight';
import {toolArm} from './toolWeapons';
import {equipWorkTool} from './workTools';

export const DEFENSE_RULES={localMobilizationMetres:70,/** closer than this even an enemy who cannot reach us keeps people on guard */acrossMetres:12,standOffSeconds:60,nobodySeconds:2.5,calmSeconds:15,intrusionMetres:48,raiderSightMetres:32,reviewSeconds:.5,manualAlarmSeconds:40,healthyFraction:.5,/** children and the weak hide from an armed enemy this near, or a striking one */hideMetres:36,/** and come out again after this long if no blow falls close by */hideSeconds:40,upCloseMetres:16,armingDangerMetres:8,shelterArrivalMetres:1,retreatMetres:8,shelterCapacity:{hut:5,house:BUILDINGS.house.pop,townhall:8,keep:12,barracks:12}} as const;

/** Existing paid loot stays on its carrier. This only admits a short visible
 * land pursuit; it neither grants recovery nor extends the village's leash. */
export function retreatingLootCarrier(e:Unit){return withdrawingRaider(e)&&!e.prisoner&&e.carry>0&&!!e.carryType&&(e.seaRaid?.plan?.metrics.lootTaken??0)>0;}
export function localLootPursuit(g:Game,u:Unit,e:Unit){
 if(chaseHook.of(g,u)===e.id)return true;
 if(!retreatingLootCarrier(e)||u.team!==0||u.hp<=0||u.prisoner||u.recalled||u.demobilizing||protectedDefenseDuty(g,u)||u.boat||e.boat||e.haulage==='canoe'||u.shelterId||e.shelterId||!g.isFoe(u.team,e.team)||!g.visibleAt(e.x,e.z)||Math.hypot(u.x-e.x,u.z-e.z)>=65)return false;
 if(!(u.emergency?.defending||u.militia||!['worker','leader'].includes(u.type))||u.hp<u.maxHp*DEFENSE_RULES.healthyFraction)return false;
 if(!villageCenters(g,u.team).some(c=>Math.hypot(u.x-c.x,u.z-c.z)<=DEFENSE_RULES.localMobilizationMetres&&Math.hypot(e.x-c.x,e.z-c.z)<=DEFENSE_RULES.localMobilizationMetres))return false;
 return g.workBoard.connected(g,u.x,u.z,e.x,e.z);
}
export function hasLocalLootPursuer(g:Game,e:Unit){return retreatingLootCarrier(e)&&g.state.units.some(u=>localLootPursuit(g,u,e));}


const roofs=new WeakMap<Unit,{state:Game['state'];at:number;roof:Building;x:number;z:number;inside?:true}>();
/** Follow the same physical entrance and occupancy contract as ordinary rest.
 * Shelter conceals occupants; its building remains vulnerable to attack. */
function seekEmergencyShelter(g:Game,u:Unit,foes:Unit[],dt:number){
  // Whoever has set out for a roof keeps to it for a moment, and does not weigh every roof in town again at each step.
  const chosen=roofs.get(u),roof=chosen&&chosen.state===g.state&&g.state.time>=chosen.at&&g.state.time-chosen.at<1?chosen.roof:undefined;
  const places=(b:Building)=>Math.max(DEFENSE_RULES.shelterCapacity[b.type as keyof typeof DEFENSE_RULES.shelterCapacity],buildingHousingPlaces(b));
  if(roof&&roof.hp>0&&roof.team===u.team&&g.finished(roof)){
    u.target=null;u.tx=chosen!.x;u.tz=chosen!.z;
    if(Math.hypot(u.x-chosen!.x,u.z-chosen!.z)>DEFENSE_RULES.shelterArrivalMetres){u.order='move';u.workReason='Seeking shelter from invaders';g.steer(u,dt);return true;}
    if(chosen!.inside){u.shelterId=roof.id;u.order='hold';u.workReason='Sheltering inside from invaders';return true;}
  }
  const occupancy=new Map<number,number>();
  for(const resident of g.state.units)if(resident!==u&&resident.hp>0&&resident.shelterId!==undefined)
    occupancy.set(resident.shelterId,(occupancy.get(resident.shelterId)||0)+1);
  const shelters=g.state.buildings.filter(b=>b.team===u.team&&g.finished(b)&&
    b.type in DEFENSE_RULES.shelterCapacity&&(occupancy.get(b.id)||0)<places(b));
  const danger=(x:number,z:number)=>foes.reduce((sum,e)=>sum+Math.max(0,25-Math.hypot(x-e.x,z-e.z))*4,0);
  const cost=new Map(shelters.map(b=>[b,danger(b.x,b.z)+Math.hypot(b.x-u.x,b.z-u.z)]));shelters.sort((a,b)=>cost.get(a)!-cost.get(b)!);
  for(const shelter of shelters){
    const entrance=g.interactionSpot(u,shelter);if(!entrance)continue;
    roofs.set(u,{state:g.state,at:g.state.time,roof:shelter,x:entrance.x,z:entrance.z});
    u.target=null;u.tx=entrance.x;u.tz=entrance.z;
    if(Math.hypot(u.x-entrance.x,u.z-entrance.z)>DEFENSE_RULES.shelterArrivalMetres){
      u.order='move';u.workReason='Seeking shelter from invaders';g.steer(u,dt);
    }else{
      u.shelterId=shelter.id;u.order='hold';u.workReason='Sheltering inside from invaders';
      // Existing pursuers must lose concealed targets, just as acquireTarget
      // ignores resting occupants. Already airborne projectiles still resolve.
      for(const foe of g.state.units)if(foe.target===u)foe.target=null;
      roofs.get(u)!.inside=true;
    }
    return true;
  }
  return false;
}

export type DefenseMobilizationMetrics={hornCalls:number;automaticAlarms:number;residentsAlerted:number;weaponsTaken:number;toolDefenders:number;shelterOrders:number;protectedDuties:number};
const defenseMetrics=new WeakMap<Game,DefenseMobilizationMetrics>();
export function defenseMobilizationStatus(g:Game){let value=defenseMetrics.get(g);if(!value){value={hornCalls:0,automaticAlarms:0,residentsAlerted:0,weaponsTaken:0,toolDefenders:0,shelterOrders:0,protectedDuties:0};defenseMetrics.set(g,value);}return value;}
const weaponAvailable=(g:Game,team:number)=>weaponStockTotal(g,team)>0;
const armTargets=new WeakMap<Unit,{until:number;drop:SupplyDrop;spot:{x:number;z:number}}>();
function armingTarget(g:Game,u:Unit){let cached=armTargets.get(u);if(cached&&g.state.time<cached.until&&('hp' in cached.drop?g.finished(cached.drop):true))return cached;for(const drop of supplyDrops(g,u.team).sort((a,b)=>Math.hypot(a.x-u.x,a.z-u.z)-Math.hypot(b.x-u.x,b.z-u.z))){let spot=supplyApproach(g,u,drop);if(!spot)continue;
 // Spread arrivals along the cache rim instead of queuing behind an armed guard.
 if(drop.kind==='camp'&&Math.hypot(u.x-drop.x,u.z-drop.z)<10){
  const occupied=g.state.units.filter(v=>v!==u&&v.hp>0&&!v.shelterId&&Math.hypot(v.x-drop.x,v.z-drop.z)<drop.radius+2);
  const free=(p:{x:number;z:number})=>occupied.every(v=>Math.hypot(v.x-p.x,v.z-p.z)>v.r+u.r+1);
  if(!free(spot)){
   const a=Math.atan2(u.z-drop.z,u.x-drop.x);
   for(const offset of [1,-1,2,-2,3,-3,4,-4]){
    const angle=a+offset*Math.PI/4,p={x:drop.x+drop.radius*Math.cos(angle),z:drop.z+drop.radius*Math.sin(angle)};
    if(free(p)&&g.walkable(p.x,p.z)&&g.workBoard.connected(g,u.x,u.z,p.x,p.z)){spot=p;break;}
   }
  }
 }
 cached={until:g.state.time+DEFENSE_RULES.reviewSeconds,drop,spot};armTargets.set(u,cached);return cached;}return null;}
function takeLocalDefenseWeapon(g:Game,u:Unit){
 if(!u.emergency?.defending||isDependent(g,u)||u.hp<u.maxHp*DEFENSE_RULES.healthyFraction||u.type!=='worker'||u.militia||u.reserve||!weaponAvailable(g,u.team))return false;
 const local=armingTarget(g,u);
 if(!local||!supplyReached(g,u,local.drop,local.spot))return false;
 const t=g.tribe(u.team),material=(t.items?.steelBlade||0)>0&&t.age>=4?'steelBlade':(t.items?.ironBlade||0)>0?'ironBlade':(t.items?.bronzeBlade||0)>0?'bronzeBlade':undefined;
 if(gunsReady(g,u.team)){const seen=g.observeDefenseKit?.('borrow',u,local.drop);deferConstructionForDefense(g,u);issueGun(g,u);u.emergency.autoArmed=true;defenseMobilizationStatus(g).weaponsTaken++;seen?.();return true;}
 const kind=material||t.blades>0?'swordsman':t.spears>0?'spearman':t.bows>0?'archer':null;
 if(!kind)return false;
 const observed=g.observeDefenseKit?.('borrow',u,local.drop);
 if(material)t.items![material]!--; else if(kind==='swordsman')t.blades--; else if(kind==='spearman')t.spears--; else t.bows--;
 const d=UNITS[kind];
 deferConstructionForDefense(g,u);
 u.type=kind;
 u.militia=true;
 u.range=d.range;
 u.bladeMaterial=material;
 u.dmg=material?materialBladeDamage(t.age,material):weaponDamage(kind,t.age);
 u.rof=d.rof;
 u.emergency.autoArmed=true;
 completeWeaponKit(g,u);
 defenseMobilizationStatus(g).weaponsTaken++;
 observed?.();
 return true;
}
function armForLocalDefense(g:Game,u:Unit,foes:Unit[],dt:number){if(u.type!=='worker'||isDependent(g,u)||u.hp<u.maxHp*DEFENSE_RULES.healthyFraction||!u.emergency?.defending||!weaponAvailable(g,u.team))return false;if(takeLocalDefenseWeapon(g,u))return false;if(u.escortId!==undefined||u.conflictIntent==='occupy'||u.conflictIntent==='capture'||foes.some(e=>Math.hypot(e.x-u.x,e.z-u.z)<DEFENSE_RULES.armingDangerMetres))return false;const target=armingTarget(g,u);if(!target)return false;if(!u.emergency.rush&&u.emergency.rallyHall===undefined)u.target=null;u.order='move';u.tx=target.spot.x;u.tz=target.spot.z;u.workReason='Defense horn — walking to the cache to take an available weapon';g.steer(u,dt);return true;}

/** A village asleep does not stand in arms at once. Other peoples come quietly, not roaring like the bands of the wild; a watch, a tower or the horn cuts the time short, and nobody sleeps on who is struck. The same for every people. */
export const WAKING={/** seconds, from the lightest sleeper to the deepest */asleep:[6,20],watched:[1,5],watchMetres:55,/** peace this long and they lie down again */again:90} as const;
const waking=new WeakMap<Unit,{at:number;until:number;seen:number;hp:number}>();
export function stillAsleep(g:Game,u:Unit):boolean{
 if(g.fieldOnly||!u.emergency||!g.isNight()||u.militia||u.type!=='worker'||u.emergency.horn)return false;
 const now=g.state.time;let w=waking.get(u);
 if(!w||now<w.at||now-w.seen>WAKING.again){
  const near=(o:{x:number;z:number},r:number)=>Math.hypot(o.x-u.x,o.z-u.z)<r;
  if(!g.state.units.some(e=>e.team!==u.team&&e.team!==3&&e.hp>0&&!e.prisoner&&g.isFoe(u.team,e.team)&&near(e,120))||g.state.units.some(e=>e.team===3&&e.hp>0&&near(e,60)&&g.isFoe(u.team,3)))return false;
  const watch=g.state.units.some(o=>o.team===u.team&&o.hp>0&&!o.prisoner&&!o.shelterId&&(o.militia||!['worker','leader'].includes(o.type))&&near(o,WAKING.watchMetres))||g.state.buildings.some(b=>b.team===u.team&&b.type==='watchtower'&&b.hp>0&&g.finished(b)&&near(b,WAKING.watchMetres*1.6)),[a,b]=watch?WAKING.watched:WAKING.asleep,k=((Math.imul(u.id^Math.floor(now/30),0x9e3779b1)>>>9)%1000)/1000;
  waking.set(u,w={at:now,until:now+a+(b-a)*k,seen:now,hp:u.hp});
 }
 w.seen=now;if(u.hp<w.hp)w.until=Math.min(w.until,now);return now<w.until;
}
/** Mobilize once without movement or damage, so impact notifications cannot recurse. */
export function mobilize(g:Game,u:Unit){
  if(u.emergency){u.emergency.defending=!isDependent(g,u)&&u.hp>=u.maxHp*DEFENSE_RULES.healthyFraction;return;}
  const work=workOf(u);
  // An alarm takes over the muster. Remember where the resident's weapon
  // belongs before consuming the old call. Pending walkers carry no loan yet.
  const weaponSource=u.militia?u.called?.weaponSource:undefined;
  interruptArmingPickup(g,u);
  const field=u.order==='gather'||u.order==='return'||u.demobilizing||u.cargoRecoveryId===u.id?assignedField(u):null;
  u.emergency = { until: g.state.time + 10, job: work.job, jobLock: work.jobLock, autoArmed: weaponSource==='stock', defending: !isDependent(g,u)&&u.hp>=u.maxHp*DEFENSE_RULES.healthyFraction,
    ...(field?{fieldId:field.id}:{}),
    // someone standing at a post keeps it, also when they were already striking back or had only just got there
    resume: u.team===0&&!u.called&&u.stationOnArrival&&!u.playerTactical&&u.pillage<0&&!u.attackDestination&&(u.order==='idle'||u.order==='attack')
      ? { order:'hold', tx:u.x, tz:u.z, station:true }
      : u.team === 0 && !u.called && (u.order === "explore" || (u.order === "move" && u.stationOnArrival) || u.order === "hold" || u.order === "trade")
      ? { order: u.order, tx: u.order==='hold'&&u.stationOnArrival?u.x:u.tx, tz: u.order==='hold'&&u.stationOnArrival?u.z:u.tz, station: !!u.stationOnArrival } : undefined };
  if(u.reserve&&u.emergency.defending){takeUpArms(u);u.onCall=true;}
  else if(weaponSource==='reserve'&&!u.demobilizing&&canReturnAfterDefense(g,u))u.onCall=true;
  if(work.foodRole)u.foodRole=work.foodRole;
  delete u.called;
  if(!stillAsleep(g,u))takeLocalDefenseWeapon(g,u);
  u.node = null;
  u.target = null;
  u.shelterId=undefined;
}

/** The alarm interrupted an assigned post, and did not issue the weapon. */
export function hasSavedDefensePost(u:Unit):boolean{
  const alarm=u.emergency;
  const post=alarm?.resume;
  return !!alarm&&!alarm.autoArmed&&!u.demobilizing&&!!post?.station&&(post.order==='hold'||post.order==='move');
}

const able=(g:Game,u:Unit)=>!isDependent(g,u)&&u.hp>=u.maxHp*DEFENSE_RULES.healthyFraction;
const calm=new WeakMap<Unit,number>(),byHorn=new WeakSet<Unit>();
/** Who is worth dropping the work for: raiders and anyone armed or striking. Not the herders, builders and wounded of a hostile village next door going about their day, nor its guards standing at their own hall. */
export function threatens(g:Game,e:Unit,team:number,center:{x:number;z:number}):boolean{
 if(activeRaider(g,e,team))return true;const strikes=e.order==='attack'||e.order==='attackmove';
 if(isLeaving(e)&&!strikes)return false;if(e.type==='worker'&&!e.militia&&!strikes)return false;if(strikes&&e.target?.team===team)return true;
 const away=Math.hypot(e.x-center.x,e.z-center.z);
 return !g.state.buildings.some(b=>b.type==='townhall'&&b.team===e.team&&b.hp>0&&Math.hypot(b.x-e.x,b.z-e.z)<Math.min(45,away));
}
/** An enemy who hangs about near the village without striking anyone does not hold every hand under arms for a season: after a while people go back to work and keep an eye on them.
 *  A blow, or coming close, raises the alarm again at once. */
const hanging=new WeakMap<Unit,{since:number;seen:number}>();
function loiters(g:Game,e:Unit,note=false){
 const now=g.state.time;let h=hanging.get(e);if(note){if(!h||now-h.seen>30||h.since>now)hanging.set(e,h={since:now,seen:now});h.seen=now;}
 return !!h&&now>=h.since&&now-h.since>DEFENSE_RULES.standOffSeconds;
}
/** Already facing someone who fights, close by: one more blow elsewhere in the line is no reason to turn to another. */
function hasFight(g:Game,u:Unit):boolean{
 const t=u.target;
 return u.order==='attack'&&t?.kind==='unit'&&t.hp>0&&!t.prisoner&&!isLeaving(t)&&g.isFoe(u.team,t.team)&&Math.hypot(t.x-u.x,t.z-u.z)<=Math.max(9,u.range+2);
}
/** In a small fight every blow is a cry. In a battle blows fall by the hundred. The first at a spot calls the neighbourhood; for half a second after it, one more blow there concerns only the one struck. */
const ALARM_SPOT_METRES=10,ALARM_QUIET_SECONDS=.5,/** people in the world from which a fight can be that large */ALARM_CROWD=160,alarms=new WeakMap<Game,Map<string,number>>(),sentAt=new WeakMap<Unit,number>();
function alreadyCalled(g:Game,victim:Unit|Building,attackerTeam:number):boolean{
 if(g.state.units.length<ALARM_CROWD)return false;
 let m=alarms.get(g);if(!m)alarms.set(g,m=new Map());
 const key=`${victim.team}:${attackerTeam}:${Math.floor(victim.x/ALARM_SPOT_METRES)}:${Math.floor(victim.z/ALARM_SPOT_METRES)}`,last=m.get(key),now=g.state.time;
 if(last!==undefined&&now>=last&&now-last<ALARM_QUIET_SECONDS)return true;
 if(m.size>400)m.clear();m.set(key,now);return false;
}
/** A real hit is a local alarm, including attacks during recall, work or sleep. */
export function raiseAttackAlarm(g:Game,victim:Unit|Building,attackerTeam:number){
 if(g.fieldOnly&&!g.state.buildings.some(b=>b.type==='townhall'&&b.team===victim.team&&b.hp>0))return; // no town of theirs here to alarm: those who came to take one fight on
  if(victim.kind==='unit')victim.contactSurrender=undefined;
  if(victim.team===3)return;
  const called=alreadyCalled(g,victim,attackerTeam);
  if(called){
    if(victim.kind!=='unit')return;
    // Already trading blows with these people: nothing to decide.
    if(victim.hp<=0||victim.prisoner||isLeaving(victim)||!victim.emergency&&explicitArmedOrder(g,victim))return;
    if(victim.emergency&&!isDependent(g,victim)&&victim.hp>=victim.maxHp*DEFENSE_RULES.healthyFraction&&victim.target?.team===attackerTeam&&hasFight(g,victim)){
      victim.emergency.until=Math.max(victim.emergency.until,g.state.time+10);victim.workReason='Alarm — defending the tribe';return;
    }
  }
  const attackers=g.state.units.filter(e=>e.hp>0&&e.team===attackerTeam&&!withdrawingFromDefense(e)&&Math.hypot(e.x-victim.x,e.z-victim.z)<60&&!peacefulTraderFor(g,e,victim.team)&&
    (victim.team!==0||g.visibleAt(e.x,e.z)))
    .sort((a,b)=>Math.hypot(a.x-victim.x,a.z-victim.z)-Math.hypot(b.x-victim.x,b.z-victim.z));
  for(const e of attackers)hanging.delete(e);
  if(!called)for(const center of villageCenters(g,victim.team))if(Math.hypot(victim.x-center.x,victim.z-center.z)<=DEFENSE_RULES.localMobilizationMetres&&attackers.length)automaticVillageCall(g,center,attackers,victim.team);
  let custodyGuards:Set<number>|undefined;
  for(const u of called?[victim as Unit]:g.state.units){
    if(u.team!==victim.team||u.hp<=0||u.prisoner||Math.hypot(u.x-victim.x,u.z-victim.z)>45||(u.envoy?.kind==='peace'||g.state.rivalMissions?.some(m=>m.id===u.societyMissionId&&m.kind!=='raid'&&['outbound','contact','returning'].includes(m.phase))))continue;
    if(u.visit&&u!==victim&&attackers.every(e=>isNonAttackingHost(u,e)))continue;
    if(isLeaving(u))continue; // broken or falling back: an alarm does not turn them round
    if(!u.emergency&&explicitArmedOrder(g,u))continue;
    // A distant blow can call ordinary residents. Someone with live
    // custody answers only if struck or threatened nearby.
    if(u!==victim&&!attackers.some(e=>Math.hypot(e.x-u.x,e.z-u.z)<35)&&
       (hasActiveRustling(g,u)||(custodyGuards??=livePrisonerGuardIds(g.state.units)).has(u.id)))continue;
    // Outside the village call, a struck custody guard still needs an alarm
    // to pause the custody executor and let the guard answer the attack.
    const struckCustodyGuard=u===victim&&attackers.length>0&&hasPrisonerGuardDuty(g,u.id);
    if(u.type==='worker'||u.militia||struckCustodyGuard){
      if(u!==victim&&(canKeepWorking(g,u,attackers)||able(g,u)&&!calledToFight(g,u,attackers)))continue;
      if(u!==victim&&!u.emergency&&(calm.get(u)??0)>g.state.time&&(calm.get(u)??0)<=g.state.time+DEFENSE_RULES.calmSeconds&&!attackers.some(e=>Math.hypot(e.x-u.x,e.z-u.z)<25))continue;
      mobilize(g,u);u.emergency!.until=Math.max(u.emergency!.until,g.state.time+10);
      if(!(g.fieldOnly&&u.militia)&&(isDependent(g,u)||u.hp<u.maxHp*DEFENSE_RULES.healthyFraction&&!engagedFighter(u,attackers))){
        u.order='move';u.workReason='Alarm — seeking shelter';continue;
      }
    }
    if(hasFight(g,u)){u.workReason='Alarm — defending the tribe';continue;}
    // Sent at someone a moment ago by another cry close by: they are on their way.
    const sent=g.state.units.length<ALARM_CROWD?undefined:sentAt.get(u);if(u!==victim&&sent!==undefined&&g.state.time>=sent&&g.state.time-sent<ALARM_QUIET_SECONDS&&u.order==='attack'&&u.target?.kind==='unit'&&u.target.hp>0&&!u.target.prisoner){u.workReason='Alarm — defending the tribe';continue;}
    sentAt.set(u,g.state.time);
    if(attackers[0]){
      // Each to the enemy nearest themselves, not all to the one who struck.
      let foe=attackers[0],near=Infinity;
      if(u.militia||u.type!=='worker'){
        u.order='attack';
        const best=g.acquireTarget(u,45);
        // General combat targeting can pursue a retreat. An automatic alarm answers an active threat.
        if(best?.kind==='unit'&&!withdrawingFromDefense(best)&&!isNonAttackingHost(u,best)){foe=best;near=-1;}
      }
      if(near>0)for(const e of attackers){if(u!==victim&&isNonAttackingHost(u,e))continue;const d=(e.x-u.x)**2+(e.z-u.z)**2;if(d<near){near=d;foe=e;}}
      u.target=foe;u.order='attack';u.tx=foe.x;u.tz=foe.z;}
    else u.order='hold';
    u.workReason='Alarm — defending the tribe';
  }
}

/** A new armed movement/combat command remains authoritative while healthy.
 * Manual horn calls can replace it; periodic automatic alarms cannot. */
/** Someone ordered to attack or raid a foreign place keeps fighting there even when wounded: the village alarm's
 * "seek shelter" is for people defending home, not for a party that marched out on the player's command. */
export function onOffensiveOrder(u:Unit){return u.hp>0&&(!!u.assault||!!u.townGoal&&u.pillage>=0)||u.hp>0&&u.team===0&&u.pillage>=0&&(u.order==='attack'||u.order==='attackmove')&&(u.militia||!['worker','leader'].includes(u.type));}
/** An armed adult with a foe in melee-ish reach keeps fighting however hurt; only the player's order withdraws them. */
/** Someone already in the fight goes on with it, hurt or not; but whoever was struck down and got up again gets away. */
export function engagedFighter(u:Unit,foes:readonly Unit[]){return u.hp>u.maxHp*.16&&(u.militia||!['worker','leader'].includes(u.type))&&foes.some(e=>e.hp>0&&Math.hypot(e.x-u.x,e.z-u.z)<20);}
export function explicitArmedOrder(g:Game,u:Unit){return onOffensiveOrder(u)||u.hp>0&&!isDependent(g,u)&&u.hp>=u.maxHp*DEFENSE_RULES.healthyFraction&&(u.militia||!['worker','leader'].includes(u.type))&&(((u.order==='move'||u.order==='hold')&&u.stationOnArrival)||(u.order==='attack'&&!!u.target)||u.order==='attackmove');}
function villageAlarmTarget(g:Game,u:Unit,e:Unit){if(!u.emergency?.defending||u.target!==e)return false;const rally=u.emergency.rallyHall;if(rally!==undefined&&g.state.buildings.some(b=>b.id===rally&&b.team===u.team&&b.hp>0&&g.finished(b)&&Math.hypot(e.x-b.x,e.z-b.z)<=DEFENSE_RULES.localMobilizationMetres))return true;return villageCenters(g,u.team).some(c=>Math.hypot(u.x-c.x,u.z-c.z)<=DEFENSE_RULES.localMobilizationMetres&&Math.hypot(e.x-c.x,e.z-c.z)<=(u.emergency?.rush?DEFENSE_RULES.localMobilizationMetres:DEFENSE_RULES.intrusionMetres));}

/** Automatic response is local; commanded expeditions are not recalled across the map. */
export function activeRaider(g:Game,e:Unit,team=0){
 return !unarmedCampCarrier(e)&&e.team!==team&&e.hp>0&&!e.prisoner&&!e.shelterId&&!e.hullRecovery&&e.boat?.phase!=='aboard'&&g.isFoe(team,e.team)&&!withdrawingFromDefense(e)&&!peacefulTraderFor(g,e,team)&&!contactYieldingTo(g,e,team)&&(e.team===3||isSocietyRaidActorFor(g,e,team));
}
// Recompute this small relief party on each defence review. Never pull a
// lone casualty out of cover. Full Auto can split a locally superior force against a small raiding party.
const relief=new WeakMap<Unit,Unit>();
function coverAgainstRaid(g:Game,center:{x:number;z:number},intruders:Unit[]){
 if(!intruders.length||intruders.length>4||reserveSeconds(g,0)>=120)return;
 if(intruders.length>1&&(!g.state.fullAutonomy||intruders.some(e=>e.team!==3)))return;
 if(intruders.some(e=>!activeRaider(g,e)||passiveRaidScout(e)))return;
 const assigned=new Map<Unit,Unit>();
 for(const enemy of intruders){
 const nearby=g.state.units.filter(u=>!assigned.has(u)&&!relief.has(u)&&u.team===0&&u.hp>u.maxHp*.25&&!u.prisoner&&!u.recalled&&
  !u.boat&&!u.demobilizing&&!isDependent(g,u)&&!protectedDefenseDuty(g,u)&&
  !!u.emergency&&u.emergency.rallyHall===undefined&&Math.hypot(u.x-center.x,u.z-center.z)<=DEFENSE_RULES.localMobilizationMetres&&
  Math.hypot(u.x-enemy.x,u.z-enemy.z)<=32&&g.workBoard.connected(g,u.x,u.z,enemy.x,enemy.z));
 if(nearby.length<4)return;
 const score=(u:Unit)=>Number(u.hp>=u.maxHp*.5)*100+Number(u.militia||u.type!=='worker')*40+
   u.hp/u.maxHp*20-Math.hypot(u.x-enemy.x,u.z-enemy.z);
 for(const u of nearby.sort((a,b)=>score(b)-score(a)||a.id-b.id).slice(0,4)){
  assigned.set(u,enemy);
 }
 }
 // Commit only when every attacker has four reachable adults.
 for(const [u,enemy] of assigned){
  if(u.hp>=u.maxHp*.5)continue;
  relief.set(u,enemy);
  u.target=enemy;
  u.emergency!.rush=true;
 }
}
// A village-wide alarm starts the response. Once defenders have made
// contact, a small threat must not keep workers on the safe side idle.
// Only count armed responders actually fighting that specific attacker.
function canKeepWorking(g:Game,u:Unit,foes:readonly Unit[]){
 if(!foes.length||u.type!=='worker'||u.militia||u.standingGuard||isDependent(g,u)||u.hp<u.maxHp*.25||
    u.emergency?.rallyHall!==undefined||protectedDefenseDuty(g,u))return false;
 if(foes.some(e=>e.target===u||Math.hypot(e.x-u.x,e.z-u.z)<=Math.max(20,e.range+6)))return false;
 if(reserveSeconds(g,u.team)>=120)return false;
 // Moderately wounded adults can work away from combat instead of hiding.
 if(u.hp<u.maxHp*DEFENSE_RULES.healthyFraction)return true;
 if((u.emergency?.job??u.job)!=='food'&&!u.waterWork)return false;
 return foes.every(e=>{
  let count=0;
  for(const v of g.state.units){
   if(v.team===u.team&&v.hp>=v.maxHp*.5&&!v.prisoner&&!v.boat&&!v.shelterId&&
      (v.militia||v.type!=='worker'&&v.type!=='leader')&&v.target===e&&v.order==='attack'&&
      Math.hypot(v.x-e.x,v.z-e.z)<=v.range+e.r+1&&++count>=2)return true;
  }
  return false;
 });
}

const hidSince=new WeakMap<Unit,number>();
/** Nobody hides for a season from people who only pass, or stays under the bed once the danger has gone. */
function mustHide(g:Game,u:Unit,foes:readonly Unit[]):boolean{
 const R=DEFENSE_RULES,now=g.state.time;let near=Infinity,struck=false;
 for(const e of foes){
  const d=Math.hypot(e.x-u.x,e.z-u.z);if(d>R.hideMetres)continue;
  const strikes=e.order==='attack'&&!!e.target&&e.target.team===u.team;if(strikes)struck=true;
  if(strikes||activeRaider(g,e,u.team)||e.militia||e.type!=='worker')near=Math.min(near,d);
 }
 if(near===Infinity){hidSince.delete(u);return false;}
 const since=hidSince.get(u);if(since===undefined||since>now){hidSince.set(u,now);return true;}
 return struck||near<=R.upCloseMetres||now-since<R.hideSeconds;
}
/** The living enemies of a people, listed once a step in the order of the world's people, so that each person asks only about enemies and not about every neighbour.
 * What does not depend on who asks is answered once for each. Health, custody and place are read afresh by every asker. */
type Hostile={e:Unit;n:number;spared?:boolean;raider?:boolean};
type Hostiles={all:Hostile[];cells?:Map<number,Hostile[]>};
const DANGER_CELL=75; // nobody reacts beyond 65 m, and within a step nobody runs ten
function hostilesTo(g:Game,team:number):Hostiles{
 return onceAStep(g,'hostiles',team,()=>{const foe=new Map<number,boolean>(),out:Hostile[]=[];
  for(const e of g.state.units){if(e.team===team||!(e.hp>0))continue;let is=foe.get(e.team);if(is===undefined)foe.set(e.team,is=g.isFoe(team,e.team));if(is)out.push({e,n:out.length});}
  if(out.length<24||!inStep(g))return {all:out};
  const cells=new Map<number,Hostile[]>();for(const h of out){const k=dangerKey(Math.floor(h.e.x/DANGER_CELL),Math.floor(h.e.z/DANGER_CELL)),c=cells.get(k);if(c)c.push(h);else cells.set(k,[h]);}
  return {all:out,cells};});
}
const dangerKey=(i:number,j:number)=>(i+4096)*8192+j+4096;
/** Those close enough to matter to this person, and whoever they are already set upon, in the order of the list. */
function hostilesNear(g:Game,u:Unit):readonly Hostile[]{
 const {all,cells}=hostilesTo(g,u.team);if(!cells)return all;
 const i=Math.floor(u.x/DANGER_CELL),j=Math.floor(u.z/DANGER_CELL),out:Hostile[]=[];let mixed=0;
 for(let a=i-1;a<=i+1;a++)for(let b=j-1;b<=j+1;b++){const c=cells.get(dangerKey(a,b));if(c){for(const h of c)out.push(h);mixed++;}}
 const t=u.target;if(t?.kind==='unit'&&!out.some(h=>h.e===t)){const h=all.find(h=>h.e===t);if(h){out.push(h);mixed++;}}
 return mixed>1?out.sort((a,b)=>a.n-b.n):out;
}
/** On their way home beaten, on an errand of peace or trade: nobody to take up arms against. */
const spared=(g:Game,h:Hostile,team:number)=>h.spared??=peacefulVisit(g,h.e,team);
const raids=(g:Game,h:Hostile,team:number)=>h.raider??=activeRaider(g,h.e,team);
const LOOK_SECONDS=.2,lookedAt=new WeakMap<Unit,{state:Game['state'];at:number;assigned:Unit|null;foes:Unit[]}>(),unthreatened=new WeakMap<Unit,number>();
function raiderClose(g:Game,u:Unit):boolean{
 const now=g.state.time,until=unthreatened.get(u);if(until!==undefined&&now<until&&until-now<=LOOK_SECONDS)return false;
 if(hostilesNear(g,u).some(h=>h.e.hp>0&&Math.hypot(h.e.x-u.x,h.e.z-u.z)<DEFENSE_RULES.raiderSightMetres&&(u.team!==0||g.visibleAt(h.e.x,h.e.z))&&raids(g,h,u.team)))return true;
 unthreatened.set(u,now+LOOK_SECONDS);return false;
}
const stoodSince=new WeakMap<Unit,number>(),clearFor=new WeakMap<Unit,number>();
// A trading visit is not a deployment. Hostility elsewhere must not make
// a visiting carrier strike the receiving village on sight. A direct attack
// on the carrier, or a third party such as a raider, still warrants defense.
function isNonAttackingHost(u:Unit,e:Unit){
 return !!u.visit&&(u.visit.team??0)===e.team&&
  !(e.target===u&&(e.order==='attack'||e.order==='attackmove'));
}
export function emergencyResponse(g: Game, u: Unit, dt: number): boolean {
  if (u.team === 3 || u.prisoner ||u.contactSurrender&&u.contactSurrender.until>g.state.time&&!u.emergency) return false;
  // A fresh movement order takes precedence. Posted guards rejoin once there.
  if(!u.emergency&&u.order==='move'&&u.stationOnArrival&&explicitArmedOrder(g,u))return false;
  // Explicit adult combat orders take precedence over automatic shelter behavior.
  if(!u.emergency&&explicitArmedOrder(g,u)&&!raiderClose(g,u))return false;
  if ((u.team === 0 || u.militia) && (u.type === "worker" || u.militia) && !u.emergency && !isDependent(g, u) &&
      (u.order === "attack" || u.order === "attackmove")) return false;
  if(u.envoy?.kind==="peace"||g.state.rivalMissions?.some(m=>m.kind!=='raid'&&m.id===u.societyMissionId&&m.phase!=='completed'&&m.phase!=='lost'))return false;
  // A visible attack on a nearby workplace raises the village alarm as well as
  // personal danger. Already armed civilians must answer it even while holding.
  let defendedSites:Building[]|null=null;
  // A worker may have visited a cache, or another reinforcement may have
  // defeated the first foe. Keep the assigned hall as the rally objective.
  if(u.emergency?.rallyHall!==undefined&&(!u.target||u.target.hp<=0||u.target.kind!=='unit')){
    const hall=g.state.buildings.find(b=>b.id===u.emergency?.rallyHall&&b.hp>0&&b.team===u.team&&g.finished(b));
    if(hall){const next=hallThreats(g,hall).filter(e=>g.workBoard.connected(g,u.x,u.z,e.x,e.z)).sort((a,b)=>Math.hypot(u.x-a.x,u.z-a.z)-Math.hypot(u.x-b.x,u.z-b.z))[0];if(next)u.target=next;else delete u.emergency.rallyHall;}
    else delete u.emergency.rallyHall;
  }
  if(u.emergency&&stillAsleep(g,u)){u.order='hold';u.workReason='Waking up';return true;}
  const horn=u.emergency?.horn;if(horn)hornTarget(g,u);
  const assigned=u.emergency&&u.target?.kind==='unit'?u.target:null;
  // At ordinary speed a step is a thirtieth of a second. Nobody looks all round that often: what was seen a moment ago still holds, less those who have fallen since.
  const foes:Unit[]=[],now=g.state.time,last=lookedAt.get(u);
  if(!u.visit&&last&&last.state===g.state&&now>=last.at&&now-last.at<LOOK_SECONDS&&last.assigned===assigned){for(const e of last.foes)if(e.hp>0&&!e.prisoner&&!e.shelterId)foes.push(e);}
  else{for(const h of hostilesNear(g,u))if(isDanger(h))foes.push(h.e);lookedAt.set(u,{state:g.state,at:now,assigned,foes:foes.slice()});}
  function isDanger(h:Hostile):boolean{
    const e=h.e;
    // isFoe(a, a) is always false; own residents need no distance calculation.
    if(!(e.hp>0)||e.prisoner||e.boat?.phase==='aboard'||e.shelterId||e.hullRecovery||e.team===u.team)return false;
    const distance=Math.hypot(e.x-u.x,e.z-u.z);
    if(isNonAttackingHost(u,e))return false;
    if(distance>=65&&assigned!==e&&u.target!==e)return false; // too far for any of the reasons below
    if(withdrawingFromDefense(e)&&!localLootPursuit(g,u,e))return false;
    if(passiveRaidScout(e)&&assigned!==e&&!u.emergency?.rush)return false;
    // Ordinary reactions stay local. A horn-assigned target may be farther
    // away only while both bodies remain inside the village alarm bounds.
    const villageThreat=assigned===e&&(!!horn||distance<=DEFENSE_RULES.localMobilizationMetres)||villageAlarmTarget(g,u,e)||localLootPursuit(g,u,e);
    // Combat drops unseen targets immediately. Renewing the alarm for one
    // would pin the defender in place at the edge of sight.
    if(distance>=65&&!villageThreat||
      (u.team===0&&!g.visibleAt(e.x,e.z))||spared(g,h,u.team)||occupationProtectsCivilian(g,u,e)||!missionMayTargetCivilian(g,u,e))return false;
    if(villageThreat||distance<(e.team===3?DEFENSE_RULES.raiderSightMetres:17)||(u.emergency&&u.target===e&&distance<65))return true;
    if(distance>=45)return false;
    // Armed people called out do not turn for home with armed enemies still before them.
    if(u.emergency&&(u.militia||u.type!=='worker')&&(e.militia||e.type!=='worker')&&threatens(g,e,u.team,u))return true;
    defendedSites??=g.state.buildings.filter(b=>b.team===u.team&&
      Math.hypot(b.x-u.x,b.z-u.z)<40&&g.finished(b));
    return defendedSites.some(b=>Math.hypot(b.x-e.x,b.z-e.z)<20);
  }
  // Nobody stands idle for months facing people across a river or beyond a shut gate: out of reach both ways, the village carries on, and watches.
  if(foes.length){
    const near=foes.filter(e=>assigned===e&&u.emergency?.rush||Math.hypot(e.x-u.x,e.z-u.z)<=Math.max(DEFENSE_RULES.acrossMetres,(e.range||0)+6)||!loiters(g,e)&&g.workBoard.connected(g,u.x,u.z,e.x,e.z));
    if(near.length)stoodSince.delete(u);
    else{const since=stoodSince.get(u);if(since===undefined)stoodSince.set(u,g.state.time);if(!u.militia&&u.type==='worker'||since!==undefined&&g.state.time-since>DEFENSE_RULES.standOffSeconds)foes.length=0;}
  }else stoodSince.delete(u);
  // As many as the danger needs; the others go on working and only answer an enemy upon them.
  if(foes.length&&!horn&&u.emergency?.rallyHall===undefined&&able(g,u)&&!relief.has(u)&&!calledToFight(g,u,foes))foes.splice(0,foes.length,...foes.filter(e=>uponMe(u,e)));
  const reliefTarget=relief.get(u);
  const support=!!reliefTarget&&foes.includes(reliefTarget)&&u.hp>u.maxHp*.25&&!isDependent(g,u)&&
    (foes.length===1||g.state.fullAutonomy&&foes.length<=4&&foes.every(e=>e.team===3&&activeRaider(g,e)&&!passiveRaidScout(e)));
  if(support&&reliefTarget)foes.splice(0,foes.length,reliefTarget);
  if(!support&&!horn&&canKeepWorking(g,u,foes))foes.length=0;
  // Fighting is the rule; running is for children, the badly hurt and the hopelessly outnumbered, and only from a danger that is really upon them.
  const fights=support||(!isDependent(g,u)&&u.hp>=u.maxHp*DEFENSE_RULES.healthyFraction&&(!!horn||u.militia||u.type!=='worker'||standsAndFights(g,u,foes)));
  if(foes.length&&!fights&&!mustHide(g,u,foes))foes.length=0;
  if (foes.length && !u.emergency) {
    mobilize(g,u);
  }

  if (!u.emergency) return false;
  // Re-evaluate recovery and coming of age even outside the hall radius.
  u.emergency.defending=fights;
  if(u.emergency.defending&&foes.length&&u.type==='worker'&&!u.militia&&toolArm(u)?.kind==='hands'){
    // A weapon from the store if there is time to fetch it; else a tool that is at hand there; else whatever lies about.
    const near=foes.reduce((n,e)=>Math.min(n,Math.hypot(e.x-u.x,e.z-u.z)),Infinity),rack=weaponAvailable(g,u.team)&&near>=DEFENSE_RULES.armingDangerMetres?armingTarget(g,u):null;
    if(!rack||!timeFor(Math.hypot(rack.spot.x-u.x,rack.spot.z-u.z),near)){
      void (equipWorkTool(g,u,'axe')??equipWorkTool(g,u,'pickaxe'));
      if(toolArm(u)?.kind==='hands'&&snatchUp(g,u,foes,dt))return true;
    }
  }
  if (foes.length) {u.emergency.until = g.state.time + 10;clearFor.delete(u);}
  // Called out, but there is nobody here to fight: after a breath the person goes back to work, and is not called out again at once for a scuffle elsewhere.
  else if(!byHorn.has(u)&&!horn&&u.emergency.until-g.state.time<=10&&u.emergency.rallyHall===undefined){
    const since=clearFor.get(u)??g.state.time;clearFor.set(u,since);
    if(g.state.time-since>=DEFENSE_RULES.nobodySeconds||since>g.state.time){u.emergency.until=g.state.time;clearFor.delete(u);calm.set(u,g.state.time+DEFENSE_RULES.calmSeconds);}
  }
  if (g.state.time >= u.emergency.until) {
    // A raid can already owe kit to the cache before its first stand-down
    // turn. A renewed alarm must keep that custody through Continue.
    if((u.demobilizing||u.returnAfterCombat)&&canReturnAfterDefense(g,u)){
      u.emergency.autoArmed=true;
      delete u.onCall;
    }
    // The alarm can reach a hunter before the defense planner sees the raid.
    // Release only its temporary lock. Keep player hunting and permanent posts.
    if(u.autoDefenseHunt&&u.huntOnly&&u.emergency.job==='food'&&!u.standingGuard){
      delete u.autoDefenseHunt;
      u.huntOnly=false;
      u.emergency.job=null;
      u.emergency.jobLock=false;
    }
    // Those the player had placed, or holds selected, stay under arms; others who came armed to the horn keep the weapon at home.
    const placed=hasSavedDefensePost(u)||!!horn&&!u.emergency.autoArmed&&!!u.selected;
    if(horn&&!placed&&!u.emergency.autoArmed&&canReturnAfterDefense(g,u))u.onCall=true;
    // Someone who keeps arms at home hangs them up again and goes back to the same work.
    const field=g.state.buildings.find(b=>b.id===u.emergency?.fieldId&&b.team===u.team&&b.type==='farm')??null;
    const guarding=hasPrisonerGuardDuty(g,u.id);
    if(u.onCall&&!guarding){const e=u.emergency;delete u.onCall;u.emergency=undefined;u.shelterId=undefined;u.target=null;standDownKeepArms(g,[u],true);u.job=e.job;u.jobLock=e.jobLock;resumeFieldAfterDefense(g,u,field);return false;}
    // A local temporary defender must physically return borrowed weapons.
    // Enemy societies only return workers armed by this emergency, not their
    // existing army. Designated guards keep their posts on both paths.
    const returnToWork=!placed&&(u.team===0||u.emergency.autoArmed)&&canReturnAfterDefense(g,u);
    const resume = u.emergency.resume;
    u.job = u.emergency.job;
    u.jobLock = u.emergency.jobLock;
    u.emergency = undefined;
    u.shelterId=undefined;
    u.target = null;
    u.node = null;
    u.order = u.carry > 0 ? "return" : "idle";
    // The custody turn already skipped this guard during the alarm.
    // Keep the shared escort marker for the next custody turn.
    if(guarding)return true;
    u.workReason = "Returning to village work";
    if(returnToWork){const queuedExplore=u.exploreAfterDelivery;u.node=field;queueStandDown(g,u,true);if(queuedExplore)u.exploreAfterDelivery=true;return false;}
    if(!resume&&resumeFieldAfterDefense(g,u,field))return false;
    if (resume && (u.carry === 0 || resume.order==='trade'&&u.trade)) {
      u.order = resume.station&&resume.order==='hold'?'move':resume.order;
      u.tx = resume.tx; u.tz = resume.tz;
      u.stationOnArrival = resume.station;
      u.stuckT = 0;
      u.workReason = "Danger passed — resuming your expedition orders";
    }
    return false;
  }
  if(!u.emergency.rush&&(!horn||horn.fetch)&&armForLocalDefense(g,u,foes,dt))return true;
  if(horn?.fetch&&(u.militia||!weaponAvailable(g,u.team))){delete horn.fetch;if(u.militia&&!foes.length){u.order='hold';return true;}}
  if(u.emergency.rush&&u.type==='worker'&&!u.militia&&u.emergency.defending&&weaponAvailable(g,u.team)){
    // Rush orders can collect a nearby weapon without diverting distant workers.
    const near=armingTarget(g,u);
    if(near&&(Math.hypot(near.spot.x-u.x,near.spot.z-u.z)<=5||!!horn&&onTheWay(u,near.spot))&&
       !foes.some(e=>Math.hypot(e.x-u.x,e.z-u.z)<DEFENSE_RULES.armingDangerMetres)&&
       armForLocalDefense(g,u,foes,dt))return true;
  }
  if (!isDependent(g,u) && (support||u.hp>=u.maxHp*DEFENSE_RULES.healthyFraction||engagedFighter(u,foes)) && (u.emergency.autoArmed || u.militia || u.emergency.defending)) {
    u.workReason = u.militia ? "Militia defending the settlement" : "Defending the tribe with work tools";
    let foe:Unit|undefined,best=Infinity;const held=hasFight(g,u)?u.target:null; // keep to the one in hand
    for(const e of foes){const d=(e.x-u.x)**2+(e.z-u.z)**2+(e===held?-1e3:0);if(d>=best)continue;if(g.attackDistance(u,e)<=u.range+e.r+.35||g.workBoard.connected(g,u.x,u.z,e.x,e.z)){foe=e;best=d;}}
    // the beaten are run down (pursuit.ts)
    if(!foe&&!horn){const id=chaseHook.of?.(g,u);if(id!==undefined)foe=g.state.units.find(e=>e.id===id&&e.hp>0&&!e.prisoner);}
    if (foe) {
      u.target = foe;
      u.order = "attack";
      // The local defense check has already selected a reachable threat or a deliberate pursuit.
      g.combatAI(u, dt, false);
    } else if(horn)hornWatch(g,u,dt);
    else {u.target=null;u.order='hold';u.workReason=foes.length?'Defending from dry ground — waiting for the enemy to come within reach':'Watching for more of them';}
    return true;
  }
  if(seekEmergencyShelter(g,u,foes,dt))return true;
  u.target=null;u.shelterId=undefined;u.order='move';
  if(foes.length){
    const nearest=foes.reduce((best,e)=>Math.hypot(e.x-u.x,e.z-u.z)<Math.hypot(best.x-u.x,best.z-u.z)?e:best);
    const away=Math.atan2(u.z-nearest.z,u.x-nearest.x),options=[];
    for(const offset of [0,.5,-.5,1,-1,1.5,-1.5,Math.PI]){
      const x=u.x+Math.cos(away+offset)*DEFENSE_RULES.retreatMetres,z=u.z+Math.sin(away+offset)*DEFENSE_RULES.retreatMetres;
      if(!g.walkable(x,z)||!g.workBoard.connected(g,u.x,u.z,x,z))continue;
      options.push({x,z,safety:Math.min(...foes.map(e=>Math.hypot(x-e.x,z-e.z)))});
    }
    options.sort((a,b)=>b.safety-a.safety);
    if(options[0]){u.tx=options[0].x;u.tz=options[0].z;u.workReason='No reachable shelter — escaping invaders';g.steer(u,dt);}
    else {u.order='hold';u.workReason='Escape blocked — clear a route or defend this resident';}
  }else {u.order='hold';u.workReason='Waiting for the local alarm to clear';}
  return true;
}

export function villageCenters(g:Game,team:number){const halls=g.state.buildings.filter(b=>b.team===team&&b.type==='townhall'&&b.hp>0&&g.finished(b));return halls.length?halls:[g.campOf(team)];}
export function protectedDefenseDuty(g:Game,u:Unit){return hasActiveRustling(g,u)||!!u.contactDemand||u.contactAttackTargetId!==undefined||u.massRaidTarget!==undefined||u.host!==undefined||u.pillage>=0&&!!u.attackDestination||u.escortId!==undefined||u.conflictIntent==='occupy'||u.conflictIntent==='capture'||!!(u.expedition||u.scout||u.visit||u.trade||u.envoy||u.foundingJourney||u.tributeJourney||u.boat);}
/** One bounded local call. It never interrupts a distant expedition or turns
 * a prisoner into labor; the existing emergency owns temporary defense only. */
export function callVillageDefense(g:Game,center:{x:number;z:number},intruders:Unit[]=[],manual=true,team=0,centres:readonly {x:number;z:number}[]=[center]){if(!manual){intruders=intruders.filter(e=>threatens(g,e,team,center));if(!intruders.length)return {ready:0,vulnerable:0,protected:0};}const custodyGuards=livePrisonerGuardIds(g.state.units);const metrics=defenseMobilizationStatus(g);if(manual)metrics.hornCalls++;let ready=0,vulnerable=0,protectedCount=0,newlyAlerted=0;for(const u of g.state.units){if(u.team!==team||u.hp<=0||u.prisoner||u.boat||!centres.some(c=>Math.hypot(u.x-c.x,u.z-c.z)<=DEFENSE_RULES.localMobilizationMetres))continue;if(!manual&&(u.envoy?.kind==='peace'||g.state.rivalMissions?.some(m=>m.id===u.societyMissionId&&m.kind!=='raid'&&m.phase!=='completed'&&m.phase!=='lost'))){protectedCount++;continue;}if(!manual&&!u.emergency&&explicitArmedOrder(g,u)&&!(u.order==='hold'&&u.stationOnArrival&&!onOffensiveOrder(u)&&intruders.some(e=>activeRaider(g,e,team))))continue;if(!manual&&u.visit&&intruders.every(e=>isNonAttackingHost(u,e))){protectedCount++;continue;}
 const nearbyIntruder=intruders.some(e=>!withdrawingFromDefense(e)&&Math.hypot(e.x-u.x,e.z-u.z)<35);if(!nearbyIntruder&&(protectedDefenseDuty(g,u)||custodyGuards.has(u.id))){protectedCount++;continue;}if(!manual&&(canKeepWorking(g,u,intruders)||able(g,u)&&u.emergency?.rallyHall===undefined&&!u.emergency?.horn&&!calledToFight(g,u,intruders))){protectedCount++;continue;}if(manual)byHorn.add(u);else{byHorn.delete(u);if(!u.emergency&&(calm.get(u)??0)>g.state.time&&(calm.get(u)??0)<=g.state.time+DEFENSE_RULES.calmSeconds&&!nearbyIntruder)continue;}const wasEmergency=!!u.emergency;mobilize(g,u);u.emergency!.until=Math.max(u.emergency!.until,g.state.time+(manual?DEFENSE_RULES.manualAlarmSeconds:10));if(u.emergency!.defending){const target=intruders.filter(e=>(manual||!isNonAttackingHost(u,e))&&e.hp>0&&!e.shelterId&&(!withdrawingFromDefense(e)||localLootPursuit(g,u,e))&&g.isFoe(team,e.team)&&(team!==0||g.visibleAt(e.x,e.z))&&!contactYieldingTo(g,e,team)&&!isSocietyPeaceMessengerFor(g,e,team)).sort((a,b)=>Math.hypot(a.x-u.x,a.z-u.z)-Math.hypot(b.x-u.x,b.z-u.z))[0];if(target&&(manual||u.emergency!.rallyHall===undefined)){
  u.target=target;
  // Local defenders take weapons within reach on mobilization. Do not send
  // the whole workforce back to the same cache while raiders advance.
  if(!manual&&team===0&&activeRaider(g,target)&&!passiveRaidScout(target)){
    u.emergency!.rush=true;
    u.order='attack';
  }
 }ready++;}else vulnerable++;if(!wasEmergency){newlyAlerted++;metrics.residentsAlerted++;if(!u.emergency!.defending)metrics.shelterOrders++;else if(!u.militia&&!weaponAvailable(g,team))metrics.toolDefenders++;}u.workReason=u.emergency!.defending?'Defense horn — arm at the cache or defend with work tools':'Defense horn — children and injured residents seek shelter';}if(!manual&&newlyAlerted)metrics.automaticAlarms++;metrics.protectedDuties+=protectedCount;if(manual)g.banner(`${ready} defenders · ${vulnerable} sheltering`,5);return {ready,vulnerable,protected:protectedCount};}
const villageCallTimes=new WeakMap<Game,Map<string,number>>();
function automaticVillageCall(g:Game,center:{x:number;z:number},intruders:Unit[],team:number){let calls=villageCallTimes.get(g);if(!calls){calls=new Map();villageCallTimes.set(g,calls);}const key=team+':'+center.x+':'+center.z,due=calls.get(key)||0;if(g.state.time<due&&due-g.state.time<=DEFENSE_RULES.reviewSeconds)return;calls.set(key,g.state.time+DEFENSE_RULES.reviewSeconds);callVillageDefense(g,center,intruders,false,team);}
const defenseReview=new WeakMap<Game,number>();
export function tickVillageDefense(g:Game){
 if(g.state.time<(defenseReview.get(g)||0))return;
 defenseReview.set(g,g.state.time+DEFENSE_RULES.reviewSeconds);
 for(const u of g.state.units)relief.delete(u);
 const foes=g.state.units.filter(e=>e.hp>0&&!e.prisoner&&!e.shelterId&&!e.hullRecovery&&g.isFoe(0,e.team)&&
  g.visibleAt(e.x,e.z)&&!passiveRaidScout(e)&&(!withdrawingFromDefense(e)||hasLocalLootPursuer(g,e))&&
  !peacefulVisit(g,e,0));
 if(!foes.length)return;
 for(const center of villageCenters(g,0)){
  noteEnemySeen(g,center,foes);
  const intruders=foes.filter(e=>{
   const d=Math.hypot(e.x-center.x,e.z-center.z);
   return d<DEFENSE_RULES.intrusionMetres||e.team===3&&!e.boat&&!e.seaRaidReturn&&e.homeCamp===undefined&&g.walkable(e.x,e.z)&&e.seaRaid?.phase!=='retreat'&&d<=DEFENSE_RULES.localMobilizationMetres||retreatingLootCarrier(e)&&d<=DEFENSE_RULES.localMobilizationMetres;
  }).filter(e=>!loiters(g,e,true));
  if(intruders.length){automaticVillageCall(g,center,intruders,0);coverAgainstRaid(g,center,intruders);}
 }
}
/** Visible hostile actors actually threatening a hall. Naval passers-by are not
 * reachable land targets, but a boat with disembarked attackers is. */
export function visibleLandDefenseThreat(g:Game,e:Unit){
 return e.hp>0&&!e.prisoner&&!e.shelterId&&e.boat?.phase!=='aboard'&&!e.hullRecovery&&g.isFoe(0,e.team)&&g.visibleAt(e.x,e.z)&&(!withdrawingFromDefense(e)||hasLocalLootPursuer(g,e))&&!peacefulVisit(g,e,0);
}
export function hallThreats(g:Game,center:{x:number;z:number}){
 return g.state.units.filter(e=>Math.hypot(e.x-center.x,e.z-center.z)<=DEFENSE_RULES.localMobilizationMetres&&visibleLandDefenseThreat(g,e));
}
export function soundDefenseHorn(g:Game,hallId?:number){
 const selected=hallId===undefined?g.state.selBld:g.state.buildings.find(b=>b.id===hallId&&b.team===0&&['townhall','barracks'].includes(b.type)&&b.hp>0&&g.finished(b));
 const center=selected&&selected.team===0&&['townhall','barracks'].includes(selected.type)&&g.finished(selected)?selected:g.campOf(0);
 return soundHorn(g,[center],false);
}
/** Directly repel a visible raiding party, not an unrelated neutral visitor.
 * Healthy local residents fight immediately, vulnerable residents shelter, and
 * existing standing troops receive a formation rather than a civilian mob. */
export function repelRaider(g:Game,id:number){return repelRaiders(g,[id]);}
/** A drag-selected group is a single horn call, even if the raiders have
 * split into several parties. Only living, visible hostile land targets
 * count; residents answer the nearest local threat, not an arbitrary first ID. */
export function repelRaiders(g:Game,ids:readonly number[]){
 const requested=new Set(ids),visible=g.state.units.filter(e=>activeRaider(g,e)&&g.visibleAt(e.x,e.z));
 const targets=visible.filter(e=>requested.has(e.id));if(!targets.length)return null;
 const foes=visible.filter(e=>targets.some(t=>Math.hypot(e.x-t.x,e.z-t.z)<=32));
 const result=callVillageDefense(g,targets[0],foes,true,0,targets);
 advanceHornDefenders(g,targets,targets,foes);
 g.onSfx('horn');g.banner(`${targets.length} raider${targets.length===1?'':'s'} selected · ${result.ready} defenders · ${result.vulnerable} sheltering`,5);
 return result;
}
/** The same immediate, unorganized militia charge serves either the hall's
 * horn or a selected-raider horn. A horn without visible attackers retains
 * physical arming and sheltering instead of inventing a target. */
export function advanceHornDefenders(g:Game,rallyCentres:readonly {x:number;z:number}[],targets:Unit[],foes:Unit[]){
 const close=(u:Unit)=>rallyCentres.some(t=>Math.hypot(u.x-t.x,u.z-t.z)<=DEFENSE_RULES.localMobilizationMetres);
 for(const u of g.state.units)if(u.team===0&&u.emergency?.defending&&u.target?.kind==='unit'&&foes.includes(u.target)&&close(u)){u.emergency.rush=true;u.order='attack';u.workReason='Repelling the raiding party';}
 // Separate distant fronts; a guard is assigned to one formation only.
 const centres:Unit[]=[];for(const target of targets)if(!centres.some(c=>Math.hypot(c.x-target.x,c.z-target.z)<=32))centres.push(target);
 const guards=new Map<number,Unit[]>();
 for(const u of g.state.units)if(u.team===0&&u.hp>0&&u.standingGuard&&u.emergency?.defending&&close(u)&&!formationOf(g,u)){
  const c=centres.reduce((a,b)=>Math.hypot(u.x-a.x,u.z-a.z)<=Math.hypot(u.x-b.x,u.z-b.z)?a:b);const group=guards.get(c.id)??[];group.push(u);guards.set(c.id,group);
 }
 for(const c of centres){const guard=guards.get(c.id)??[];if(guard.length>=3)assignFormation(g,guard,c.x,c.z);}
}
/** The horn of the whole realm: everyone able goes for the nearest enemy they can reach. */
export function armTownDefense(g:Game,hall:Building,empire=false){return empire?soundHorn(g,villageCenters(g,0),true):soundDefenseHorn(g,hall.id);}

export function resetDefenseMobilization(g:Game){defenseReview.delete(g);defenseMetrics.delete(g);villageCallTimes.delete(g);}
