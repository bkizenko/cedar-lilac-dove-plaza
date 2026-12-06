/**
 * DEFEND1 (Boris 12-06: "people don't defend the village and die immediately").
 * Opt-in by the new-game option defenseVersion 1 (state.defence = {version:1}, in FULL_HEARTHWILD_FLAGS). Absent = nothing here runs and every
 * seeded default world is bit-identical. Applies to EVERY society as defender (rule 1) and, for the early-raid cap and deterrence, as attacker.
 *
 * Measured before (headless, seed 42, Auto work on, no guards, no stores): 5 unarmed villagers against 3 to 8 spearmen died in 13 to 20 s with no raider
 * falling; a bear or lion that walked into camp killed one person in about 20 s and nobody fought back (no alarm at all). Why: a villager's blow is 4 on a
 * 48 hp body against 12 on 92 hp, the alarm sent each one at the nearest foe separately (they arrived one by one), nobody ever judged the odds, and animals
 * never raised an alarm. The reflex below is a village militia that needs no barracks:
 *
 *  1. Lookouts. A hostile armed band (or a charging beast) within LOOK metres of the village raises one alarm with a visible warning (banner, horn,
 *     direction, count, seconds until it arrives), before the first blow.
 *  2. Improvised weapons. Every healthy adult grabs what is to hand (stick, club, axe, maul, a spear fire-hardened on the spot): a real weapon with no
 *     stock and no bill, kept only while the alarm lasts.
 *  3. Judging the odds. Hit points times damage per second, defenders against attackers (walls and towers add). Fair or better: stand together at the
 *     hearth and take one target at a time (focus fire). Hopeless: nobody dies for the hearth, everyone falls back to the far side of the village and
 *     comes back when the band has gone. Soldiers (real spearmen and archers) always stand.
 *  4. Non-fighters shelter. Children, the badly hurt and the leader go indoors if a building has room, otherwise away from the foe. A fighter who drops
 *     under a third of its hit points breaks off the same way.
 *  5. Deterrence. A band that arrives to find a defence it cannot beat (a clear multiple of its own strength standing together) turns back before blows.
 *  6. Raid size follows the village: while a village is young or small no raid party outnumbers what it could be expected to meet (earlyRaidCap), so there
 *     are no eight raiders against five people in the first years.
 *  7. Beasts. Villagers near a charging animal fight it together if the numbers make it safe, otherwise they scatter.
 *
 * Deterministic: no Math.random, no wall clock. Hard caps on every list. Transient bookkeeping lives in WeakMaps; the saved part is state.defence (stats) and
 * Unit.improvised (so a save made mid-alarm restores weapons).
 */
import type {Game} from './sim';
import type {Unit,Building,Critter,GameState} from './types';
import {registerTickHook,registerStateSanitizer} from './extensions';
import {isDependent} from './settlement';
import {UNITS} from './constants';
import {DEFENSE_RULES} from './defense';
import {withdrawingRaider} from './demobilization';
import {contactYieldingTo} from './encounters';
import {peacefulTraderFor} from './traderInteraction';
import {isSocietyPeaceMessengerFor,returnRivalMission} from './rivalActivity';
import {MIN_RAID_PARTY} from './raidParty';
import {faunaSpec} from './fauna';
import {strikeAnimal} from './hunting';
import {yearSecondsOf} from './calendarPacing';
import {burningBuildings} from './forces/fire';
import {crewUnsafe} from './raidWar';

export const DEFEND_RULES=Object.freeze({
 version:1,
 /** metres from the village centre at which a band or beast is noticed (lookouts, smoke, dogs, the hearth's watch); towers add */look:110,lookTower:50,
 /** seconds between reviews */review:.5,
 /** seconds without a threat before the alarm stands down */calm:8,
 /** seconds a person takes to grab a weapon after the alarm */grab:1.5,
 /** metres from the hearth toward the foe where the militia gathers */rallyOffset:7,
 /** a fighter this near a foe (m) engages; farther ones wait at the rally */engage:22,
 /** badly hurt: under this share of hit points a fighter breaks off */breakOff:.34,
 /** odds: defenders' score over attackers' score. At or above stand; below flee. Walls and towers multiply the defenders' score */standOdds:.55,wallBonus:.25,towerBonus:.2,
 /** odds at or above which a band turns back before blows */deterOdds:1.7,/** seconds a turned-back band keeps walking home */deterSeconds:90,/** metres from the hearth inside which a band may be deterred (it has not yet engaged) */deterWithin:70,
 /** metres of the retreat from the foe */fleeMetres:38,
 /** fighting together: comrades within `shoulder` m each cut the blows taken by `shoulderShare` (up to shoulderMax of them); on home ground (within homeGround m of the hearth) blows are scaled by homeShare; never below takenFloor */shoulder:5,shoulderShare:.15,shoulderMax:4,homeGround:30,homeShare:.85,takenFloor:.45,
 /** metres from the hearth: raiders inside this ground, or striking any building of the village, are fought by the whole militia */defend:30,
 /** metres: a fire this near is fought by whoever has no foe in reach */fireReach:30,
 /** most people considered for one village alarm */maxPeople:60,
 /** improvised weapons by what the person was doing: damage, reach, seconds per blow */
 weapons:{club:{dmg:7,range:1.9,rof:1.1,label:'a club'},axe:{dmg:10,range:1.8,rof:1.15,label:'an axe'},maul:{dmg:10,range:1.8,rof:1.2,label:'a stone maul'},spear:{dmg:10,range:2.6,rof:1.2,label:'a fire-hardened spear'}} as const,
 /** early-raid cap: a village younger than this many years, or with fewer than this many adults, is only raided by a party no bigger than
  * (adults x share); share rises with the age. Below MIN_RAID_PARTY after the cap no raid is launched. */
 youngYears:3,smallAdults:14,capShare:.55,capShareAge:.1,
 /** stat hit on a beast: a spear blow on the animal scale (see hunting.ts HUNTING_WEAPONS) and seconds between blows */beastBlow:1.5,beastPeriod:.9,
 /** a village lets a beast be fought when the expected damage taken stays under this share of one person's hit points */beastRisk:3,
});
const R=DEFEND_RULES;
export type WeaponKind=keyof typeof R.weapons;
export type DefenceStats={alarms:number;improvised:number;stood:number;fell:number;sheltered:number;deterred:number;capped:number;beastsFought:number;beastsFled:number};
export type DefenceState={version:1;stats:DefenceStats};
const emptyStats=():DefenceStats=>({alarms:0,improvised:0,stood:0,fell:0,sheltered:0,deterred:0,capped:0,beastsFought:0,beastsFled:0});
export const defenseReflexOn=(g:{state:Pick<GameState,'defence'>})=>g.state.defence?.version===1;
export function ensureDefenceState(s:GameState){s.defence??={version:1,stats:emptyStats()};return s.defence;}

type Role='stand'|'shelter'|'flee';
type Alert={team:number;cx:number;cz:number;since:number;lastThreat:number;foes:Unit[];beasts:Critter[];mode:'stand'|'flee';odds:number;rally:{x:number;z:number};flee:{x:number;z:number}|null;roles:Map<number,Role>;warned:boolean;touched:Set<number>;strikes:Map<number,number>};
const alerts=new WeakMap<Game,Map<number,Alert>>();
const alertsOf=(g:Game)=>{let m=alerts.get(g);if(!m)alerts.set(g,m=new Map());return m;};
/** The live alarm of a team, for the HUD and tests. */
export function defenceAlert(g:Game,team:number){const a=alertsOf(g).get(team);return a?{team,since:a.since,mode:a.mode,odds:a.odds,foes:a.foes.length,beasts:a.beasts.length,rally:{...a.rally},roles:Object.fromEntries(a.roles)}:null;}

const dist=(a:{x:number;z:number},b:{x:number;z:number})=>Math.hypot(a.x-b.x,a.z-b.z);
const isSoldier=(u:Unit)=>!['worker','leader'].includes(u.type)||u.militia===true;
/** Where a society's hearth is: its finished town hall, else its camp. */
export function villageCentre(g:Game,team:number):{x:number;z:number}{
 const hall=g.state.buildings.find(b=>b.team===team&&b.type==='townhall'&&b.hp>0&&g.finished(b));return hall?{x:hall.x,z:hall.z}:g.campOf(team);
}
const towerCount=(g:Game,team:number)=>g.state.buildings.filter(b=>b.team===team&&b.hp>0&&['watchtower','keep'].includes(b.type)&&g.finished(b)).length;
const wallCount=(g:Game,team:number,c:{x:number;z:number})=>g.state.buildings.filter(b=>b.team===team&&b.hp>0&&['palisade','wall','gate','stonewall','fence'].includes(b.type as string)&&dist(b,c)<60).length;
function protectedDuty(u:Unit){return !!u.contactDemand||u.contactAttackTargetId!==undefined||u.massRaidTarget!==undefined||u.pillage>=0&&!!u.attackDestination||u.escortId!==undefined||u.conflictIntent==='occupy'||u.conflictIntent==='capture'||!!(u.expedition||u.scout||u.visit||u.trade||u.envoy||u.foundingJourney||u.tributeJourney||u.boat);}
const dps=(u:Unit)=>Math.max(.1,u.dmg)/Math.max(.4,u.rof);
/** Score of a group in a fight: total hit points times total damage per second (Lanchester's square law, no side given a bonus). */
function score(units:readonly {hp:number;dmg:number;rof:number}[]){let hp=0,d=0;for(const u of units){hp+=u.hp;d+=Math.max(.1,u.dmg)/Math.max(.4,u.rof);}return hp*d;}

// ------------------------------------------------------------------------------------------------------------------------------ weapons
function pickWeapon(u:Unit):WeaponKind{
 const job=String(u.job??'');
 if(job==='wood'||u.workReason?.toLowerCase().includes('fell'))return 'axe';
 if(job==='stone'||job==='copper'||job==='iron'||job==='tin')return 'maul';
 if(job==='food'||u.huntOnly)return 'spear';
 return 'club';
}
/** Grab what is to hand. Records the earlier stats so the alarm's end can put the tool down. */
function grab(g:Game,u:Unit,t:number){
 if(u.type!=='worker'||u.improvised||u.militia)return;
 const kind=pickWeapon(u),w=R.weapons[kind];
 u.improvised={kind,dmg0:u.dmg,range0:u.range,rof0:u.rof,at:t+R.grab};
 u.workReason=`Grabbing ${w.label}`;
 g.state.defence!.stats.improvised++;
}
/** The weapon takes effect once its grab time has passed. */
function applyWeapon(u:Unit,t:number){
 const im=u.improvised;if(!im||t<im.at||u.dmg>=R.weapons[im.kind].dmg&&u.range>=R.weapons[im.kind].range)return;
 const w=R.weapons[im.kind];u.dmg=Math.max(u.dmg,w.dmg);u.range=Math.max(u.range,w.range);u.rof=Math.min(u.rof,w.rof);
}
function putDown(u:Unit){
 const im=u.improvised;if(!im)return;
 if(u.type==='worker'){u.dmg=im.dmg0;u.range=im.range0;u.rof=im.rof0;}
 u.improvised=undefined;
}
/** Any improvised weapon counts as armed for the megafauna courage rule and hunting weapon choice. */
export const hasImprovised=(u:Unit)=>u.improvised!==undefined;

// ------------------------------------------------------------------------------------------------------------------------------ threats
function foesOf(g:Game,team:number,c:{x:number;z:number},look:number):Unit[]{
 const out:Unit[]=[];
 for(const e of g.state.units){
  if(e.hp<=0||e.team===team||e.shelterId||e.prisoner||e.boat||deterred.get(g)?.has(e.id))continue;
  if(Math.abs(e.x-c.x)>look||Math.abs(e.z-c.z)>look||dist(e,c)>look)continue;
  if(isSoldier(e)===false&&e.team!==3)continue; // a rival's workers walking by are not a band
  if(e.team!==3&&e.type==='leader')continue;
  if(!g.isFoe(team,e.team))continue;
  if(withdrawingRaider(e)||contactYieldingTo(g,e,team)||isSocietyPeaceMessengerFor(g,e,team)||peacefulTraderFor(g,e,team))continue;
  // marching on someone, or already fighting: not a hunter or trader going home
  const hostile=e.team===3||e.pillage>=0||e.order==='attack'||e.order==='attackmove'||e.conflictIntent!==undefined||e.target?.team===team;
  if(!hostile)continue;
  out.push(e);
 }
 return out;
}
function beastsOf(g:Game,team:number,c:{x:number;z:number}):Critter[]{
 const st=g.state.megafauna;if(!st)return[];
 const out:Critter[]=[];
 for(const [key,ch] of Object.entries(st.charges)){
  const a=g.state.wildlife.find(w=>w.id===Number(key));if(!a||a.hp<=0)continue;
  const victim=g.state.units.find(p=>p.id===ch.t);if(!victim||victim.team!==team||victim.hp<=0)continue;
  if(dist(a,c)<R.look)out.push(a);
 }
 return out;
}
const dirWord=(dx:number,dz:number)=>{const a=Math.atan2(dx,-dz)*180/Math.PI,i=Math.round(((a+360)%360)/45)%8;return['north','north-east','east','south-east','south','south-west','west','north-west'][i];};

/** Adults who can fight for this alarm: healthy grown people of the team near the hearth, not on a protected errand. */
function villagers(g:Game,team:number,c:{x:number;z:number}){
 const out:Unit[]=[];
 for(const u of g.state.units){
  if(u.team!==team||u.hp<=0||u.prisoner||u.boat||u.shelterId!==undefined&&false)continue;
  if(dist(u,c)>R.look+20||protectedDuty(u))continue;
  out.push(u);if(out.length>=R.maxPeople)break;
 }
 return out;
}

/** Early-raid cap: the most raiders a party may number against this village now. Infinity with the flag off. */
export function earlyRaidCap(g:Game,victimTeam:number):number{
 if(!defenseReflexOn(g))return Infinity;
 const t=g.tribe(victimTeam);if(!t)return Infinity;
 const adults=g.state.units.filter(u=>u.team===victimTeam&&u.hp>0&&!isDependent(g,u)&&u.type!=='leader').length;
 const young=g.state.time<R.youngYears*yearSecondsOf(g.state);
 if(!young&&adults>=R.smallAdults)return Infinity;
 return Math.max(0,Math.floor(adults*(R.capShare+R.capShareAge*(t.age||0))));
}
/** For callers that clip a party: how many of `n` may go, counting the stat. */
export function capRaidParty(g:Game,victimTeam:number,n:number):number{
 const cap=earlyRaidCap(g,victimTeam);if(cap>=n)return n;
 g.state.defence!.stats.capped++;return cap<MIN_RAID_PARTY?0:cap;
}

// ------------------------------------------------------------------------------------------------------------------------------ alarm
function beastDanger(g:Game,beasts:readonly Critter[],fighters:number){
 // Expected damage on the one it chases while `fighters` kill the beasts one by one, against the share of a body we accept.
 let taken=0,hits=0;
 for(const b of beasts){const s=faunaSpec(b.species);if(!s)continue;hits+=Math.ceil(b.hp/R.beastBlow);taken+=s.damage/Math.max(.5,s.cooldown);}
 if(!fighters)return Infinity;
 const seconds=hits*R.beastPeriod/fighters;return taken*seconds/(UNITS.worker.hp);
}
function endAlert(g:Game,a:Alert){
 alertsOf(g).delete(a.team);
 for(const u of g.state.units){
  if(u.team!==a.team)continue;
  if(u.improvised)putDown(u);
  if(a.touched.has(u.id)&&u.hp>0){
   u.shelterId=undefined;u.target=null;
   if(u.emergency)u.emergency.until=Math.min(u.emergency.until,g.state.time);
   u.order=u.carry>0?'return':'idle';u.workReason='Danger passed — back to the village work';
  }
 }
}
function raise(g:Game,team:number,c:{x:number;z:number},foes:Unit[],beasts:Critter[]):Alert{
 const t=g.state.time,a:Alert={team,cx:c.x,cz:c.z,since:t,lastThreat:t,foes,beasts,mode:'stand',odds:1,rally:{x:c.x,z:c.z},flee:null,roles:new Map(),warned:false,touched:new Set(),strikes:new Map()};
 alertsOf(g).set(team,a);g.state.defence!.stats.alarms++;return a;
}
function warn(g:Game,a:Alert,c:{x:number;z:number}){
 if(a.warned)return;a.warned=true;
 if(a.team!==0)return;
 const lead=a.foes.length?a.foes.reduce((m,e)=>dist(e,c)<dist(m,c)?e:m):null,b=a.beasts[0];
 if(lead){
  const d=dist(lead,c),eta=Math.max(0,Math.round((d-25)/Math.max(3,UNITS.spearman.speed)));
  g.banner(`Raiders sighted to the ${dirWord(lead.x-c.x,lead.z-c.z)}: ${a.foes.length} armed ${a.foes.length===1?'stranger':'strangers'}, about ${eta} s away — everyone to the hearth`,6);
  g.onSfx('pillage');
 }else if(b){
  g.banner(`A ${faunaSpec(b.species)?.label.toLowerCase()??'beast'} is charging into the village from the ${dirWord(b.x-c.x,b.z-c.z)}`,5);g.onSfx('pillage');
 }
}

function review(g:Game){
 const st=g.state.defence;if(!st)return;
 keepWithdrawn(g);
 const t=g.state.time;
 for(const tr of g.state.tribes){
  const team=tr.id;if(team===3||tr.alive===false)continue;
  const c=villageCentre(g,team),look=R.look+R.lookTower*Math.min(2,towerCount(g,team));
  const foes=foesOf(g,team,c,look),beasts=beastsOf(g,team,c);
  let a=alertsOf(g).get(team);
  if(!foes.length&&!beasts.length){if(a&&t-a.lastThreat>=R.calm)endAlert(g,a);else if(a){a.foes=[];a.beasts=[];}continue;}
  if(!a)a=raise(g,team,c,foes,beasts);
  a.foes=foes;a.beasts=beasts;a.lastThreat=t;a.cx=c.x;a.cz=c.z;
  warn(g,a,c);
  // rally point: a few metres from the hearth toward the nearest foe
  const lead=foes.length?foes.reduce((m,e)=>dist(e,c)<dist(m,c)?e:m):beasts[0],ang=Math.atan2(lead.z-c.z,lead.x-c.x);
  a.rally={x:c.x+Math.cos(ang)*R.rallyOffset,z:c.z+Math.sin(ang)*R.rallyOffset};
  // odds
  const people=villagers(g,team,c),adults=people.filter(u=>!isDependent(g,u)&&u.type!=='leader'&&u.hp>=u.maxHp*R.breakOff&&dist(u,c)<look);
  const mine=adults.map(u=>{const w=u.type==='worker'&&!u.militia?R.weapons[pickWeapon(u)]:null;return {hp:u.hp,dmg:w?Math.max(u.dmg,w.dmg):u.dmg,rof:w?Math.min(u.rof,w.rof):u.rof};});
  let bonus=1+(wallCount(g,team,c)>=4?R.wallBonus:0)+R.towerBonus*Math.min(2,towerCount(g,team));
  if(foes.length){
   a.odds=score(mine)*bonus/Math.max(1,score(foes));
   a.mode=a.mode==='flee'?(a.odds>=R.standOdds*1.4?'stand':'flee'):(a.odds>=R.standOdds||adults.some(u=>isSoldier(u))&&a.odds>=R.standOdds*.6?'stand':'flee');
   // a society's real soldiers never abandon the hearth: they alone make 'stand' hold when any soldier is there and odds are not hopeless
  }else a.mode=adults.length>=2&&beastDanger(g,beasts,adults.length)<=R.beastRisk?'stand':'flee'; // a beast outruns a person: running alone only delays it, so a group stands
  // deterrence: the band meets a standing defence it cannot beat, before blows
  if(foes.length&&a.mode==='stand'&&t-a.since>=R.grab+1&&a.odds>=R.deterOdds)deter(g,a,c);
  if(a.mode==='flee'&&!a.flee){
   const away=foes.length?Math.atan2(c.z-lead.z,c.x-lead.x):Math.atan2(c.z-lead.z,c.x-lead.x);
   const probe=g.state.units.find(u=>u.team===team&&u.hp>0)??null;
   const spot=probe?g.nearestWalk(probe,c.x+Math.cos(away)*R.fleeMetres,c.z+Math.sin(away)*R.fleeMetres):{x:c.x+Math.cos(away)*R.fleeMetres,z:c.z+Math.sin(away)*R.fleeMetres};
   a.flee={x:spot.x,z:spot.z};
  }else if(a.mode==='stand')a.flee=null;
  // roles
  for(const u of people){
   if(dist(u,c)>look)continue;
   const prev=a.roles.get(u.id);
   let role:Role;
   if(u.type==='leader'||isDependent(g,u))role='shelter';
   else if(prev==='shelter'&&u.hp<u.maxHp*(R.breakOff+.2))role='shelter';
   else if(u.hp<u.maxHp*R.breakOff&&!isSoldier(u))role='shelter';
   else if(a.mode==='flee'&&!isSoldier(u))role='flee';
   else role='stand';
   if(role==='shelter'&&prev!=='shelter'&&prev==='stand'&&!isDependent(g,u)&&u.type!=='leader')g.state.defence!.stats.fell++;
   a.roles.set(u.id,role);
   if(role==='stand'&&u.type==='worker'&&!u.improvised)grab(g,u,t);
  }
 }
}

/** Share of a blow a defender standing with the militia takes: comrades at the shoulder and the home ground each blunt it (never below TAKEN_FLOOR). */
export function defendersTakenFactor(g:Game,u:Unit):number{
 const a=alerts.get(g)?.get(u.team);if(!a||a.roles.get(u.id)!=='stand')return 1;
 let mates=0;for(const p of g.state.units){if(p===u||p.team!==u.team||p.hp<=0||a.roles.get(p.id)!=='stand')continue;if(Math.hypot(p.x-u.x,p.z-u.z)<R.shoulder)mates++;}
 const home=Math.hypot(u.x-a.cx,u.z-a.cz)<R.homeGround?R.homeShare:1;
 return Math.max(R.takenFloor,home/(1+R.shoulderShare*Math.min(R.shoulderMax,mates)));
}
/** True when the reflex has given this person a role in a live alarm (the older per-hit alarm leaves them alone). */
export const defenseRoleOf=(g:Game,u:Unit)=>alerts.get(g)?.get(u.team)?.roles.get(u.id);
const deterred=new WeakMap<Game,Map<number,{until:number;hp:number}>>();
const deterredOf=(g:Game)=>{let m=deterred.get(g);if(!m)deterred.set(g,m=new Map());return m;};
/** Turned-back raiders keep walking home (and stop counting as a threat) until they are struck again or the time is up. */
function keepWithdrawn(g:Game){
 const m=deterred.get(g);if(!m||!m.size)return;
 for(const [id,d] of m){
  const e=g.state.units.find(x=>x.id===id);
  if(!e||e.hp<=0||e.hp<d.hp-.01||g.state.time>=d.until){m.delete(id);continue;}
  const home=g.campOf(e.team);if(e.seaRaid||e.societyMissionId!==undefined)continue;
  e.pillage=-1;e.target=null;e.attackDestination=null;e.order='move';e.tx=home.x;e.tz=home.z;e.workReason='Turning back from a defended village';
 }
}
/** A band that sees a defence far stronger than itself turns back. */
function deter(g:Game,a:Alert,c:{x:number;z:number}){
 const band=a.foes.filter(e=>dist(e,c)<R.deterWithin&&e.pillage!==undefined&&e.conflictIntent!=='occupy'&&e.seaRaid?.plan?.intent!=='annihilation');
 if(!band.length||band.length<a.foes.length*.8)return; // only a clear, whole band; stragglers or part-engaged bands keep going
 if(band.some(e=>e.target?.kind==='unit'&&dist(e,e.target)<4))return; // blows are already being traded
 let turned=0;
 for(const e of band){
  const mission=e.societyMissionId!==undefined?g.state.rivalMissions?.find(m=>m.id===e.societyMissionId):undefined;
  if(mission){returnRivalMission(g,mission,'The village stood ready in numbers — the party turns back');turned++;continue;}
  if(e.team===3&&e.seaRaid){e.seaRaid.phase='retreat';if(e.seaRaid.plan)e.seaRaid.plan.reason='Withdrawing: the village stands ready';e.target=null;e.order='hold';turned++;continue;}
  const home=g.campOf(e.team);e.pillage=-1;e.target=null;e.attackDestination=null;e.order='move';e.tx=home.x;e.tz=home.z;e.workReason='Turning back from a defended village';deterredOf(g).set(e.id,{until:g.state.time+R.deterSeconds,hp:e.hp});turned++;
 }
 if(turned){g.state.defence!.stats.deterred++;if(a.team===0)g.banner('The raiders saw the village standing ready and turned back',5);}
}

// ------------------------------------------------------------------------------------------------------------------------------ per-person
function goShelter(g:Game,u:Unit,a:Alert,dt:number):boolean{
 const occupancy=new Map<number,number>();
 for(const r of g.state.units)if(r!==u&&r.hp>0&&r.shelterId!==undefined)occupancy.set(r.shelterId,(occupancy.get(r.shelterId)||0)+1);
 const foes=a.foes;
 const danger=(p:{x:number;z:number})=>foes.reduce((s,e)=>s+Math.max(0,25-dist(p,e))*4,0);
 const list=g.state.buildings.filter(b=>b.team===u.team&&b.hp>0&&g.finished(b)&&b.type in DEFENSE_RULES.shelterCapacity&&(occupancy.get(b.id)||0)<DEFENSE_RULES.shelterCapacity[b.type as keyof typeof DEFENSE_RULES.shelterCapacity])
  .sort((p,q)=>danger(p)+dist(p,u)-danger(q)-dist(q,u));
 for(const b of list){
  const at=g.interactionSpot(u,b);if(!at)continue;
  u.target=null;u.tx=at.x;u.tz=at.z;
  if(dist(u,at)>DEFENSE_RULES.shelterArrivalMetres){u.order='move';u.workReason='Alarm — seeking shelter';g.steer(u,dt);}
  else{u.shelterId=b.id;u.order='hold';u.workReason='Sheltering from the raiders';g.state.defence!.stats.sheltered++;for(const f of g.state.units)if(f.target===u)f.target=null;}
  return true;
 }
 return false;
}
function runTo(g:Game,u:Unit,p:{x:number;z:number},dt:number,why:string){
 u.target=null;u.node=null;u.tx=p.x;u.tz=p.z;u.order='move';u.workReason=why;
 if(dist(u,p)>2)g.steer(u,dt);else u.order='hold';
}

/** Bucket duty: a person with no foe at hand who is next to a burning building of the village, and the fire is not in a melee, leaves the fire to the crew logic. */
function fireDuty(g:Game,u:Unit,a:Alert):boolean{
 if(!g.state.fires)return false;
 for(const f of burningBuildings(g)){
  const b=g.state.buildings.find(x=>x.id===f.bid);if(!b||b.team!==u.team||b.hp<=0||dist(b,u)>R.fireReach)continue;
  if(crewUnsafe(g,b)||a.foes.some(e=>dist(e,u)<R.engage))continue;
  return true;
 }
 return false;
}
/** Per-unit hook, called before the older emergency response. Returns true when it took this person's turn. */
export function defenseReflexAI(g:Game,u:Unit,dt:number):boolean{
 if(!g.state.defence)return false;
 const m=alerts.get(g);if(!m||!m.size)return false;
 const a=m.get(u.team);if(!a)return false;
 const role=a.roles.get(u.id);if(!role||u.hp<=0||u.prisoner||u.boat||protectedDuty(u))return false;
 const t=g.state.time;
 a.touched.add(u.id);
 if(u.emergency){u.emergency.until=t+5;}
 if(role==='shelter'){
  u.improvised&&putDown(u);
  if(goShelter(g,u,a,dt))return true;
  const p=a.flee??a.rally;runTo(g,u,a.flee??{x:a.cx-(a.rally.x-a.cx)*4,z:a.cz-(a.rally.z-a.cz)*4},dt,'Alarm — keeping clear of the raiders');void p;return true;
 }
 if(role==='flee'){
  u.improvised&&putDown(u);
  if(fireDuty(g,u,a)){if(u.order!=='move'||u.workReason!=='Fighting the fire')u.order='idle';return false;}
  if(a.flee)runTo(g,u,a.flee,dt,'Falling back — the raiders are too many to stand against');
  return true;
 }
 // stand
 if(u.type==='worker'&&!u.militia&&!u.improvised)grab(g,u,t);
 applyWeapon(u,t);
 if(u.improvised&&t<u.improvised.at){u.order='hold';u.target=null;return true;}
 if(a.beasts.length&&!a.foes.length)return beastFight(g,u,a,dt);
 // one target for the whole group: the foe nearest to the militia's centre of mass
 let foe:Unit|null=null;
 // the group moves as one: it is cohesive when most of the militia is within 18 m of its centre of mass
 const standers=g.state.units.filter(p=>p.team===u.team&&p.hp>0&&a.roles.get(p.id)==='stand');
 let gx=0,gz=0;for(const p of standers){gx+=p.x;gz+=p.z;}gx/=Math.max(1,standers.length);gz/=Math.max(1,standers.length);
 const cohesive=standers.filter(p=>Math.hypot(p.x-gx,p.z-gz)<18).length>=Math.ceil(standers.length*.6);
 // foes in reach of this person, or anywhere inside the village's own ground (raiders at the pen are the militia's business too)
 let near=a.foes.filter(e=>e.hp>0&&(dist(e,u)<R.engage+(isSoldier(u)?10:0)||Math.hypot(e.x-a.cx,e.z-a.cz)<R.defend||e.target?.kind==='building'&&e.target.team===u.team&&dist(e,e.target)<9));
 if(near.length){
  // nobody wades in alone: engage when a foe is on top of you, or when the militia is closed up
  const onTop=near.some(e=>dist(e,u)<7);
  if(!cohesive&&!onTop)near=[];
 }
 if(near.length){
  const mine=standers;
  let mx=0,mz=0;for(const p of mine){mx+=p.x;mz+=p.z;}mx/=Math.max(1,mine.length);mz/=Math.max(1,mine.length);
  foe=near.reduce((best,e)=>{const d=Math.hypot(e.x-mx,e.z-mz),db=Math.hypot(best.x-mx,best.z-mz);return d<db-.01||Math.abs(d-db)<=.01&&e.id<best.id?e:best;});
  // keep a foe that is already being fought if it is near enough (no target flicker)
  if(u.target&&u.target.kind==='unit'&&near.includes(u.target as Unit)&&dist(u.target,u)<6)foe=u.target as Unit;
 }
 if(foe){g.state.defence.stats.stood++;u.target=foe;u.order='attack';u.tx=foe.x;u.tz=foe.z;u.workReason=u.improvised?`Fighting with ${R.weapons[u.improvised.kind].label}`:'Defending the hearth';g.combatAI(u,dt);return true;}
 // no one in reach yet: gather at the rally point and wait for the foe to come
 u.workReason='Standing together at the hearth';
 if(dist(u,a.rally)>4+Math.min(8,a.roles.size*.4))runTo(g,u,spread(u,a),dt,u.workReason);else{u.order='hold';u.target=null;}
 return true;
}
/** A stable spot around the rally point so a group does not pile on one cell. */
function spread(u:Unit,a:Alert){const k=u.id*2.399963,r=1.5+(u.id%5)*.7;return{x:a.rally.x+Math.cos(k)*r,z:a.rally.z+Math.sin(k)*r};}

function beastFight(g:Game,u:Unit,a:Alert,dt:number):boolean{
 const b=a.beasts.reduce((m,x)=>dist(x,u)<dist(m,u)?x:m);
 if(u.improvised&&u.type==='worker')u.workReason=`Fighting a ${faunaSpec(b.species)?.label.toLowerCase()??'beast'} together`;
 const reach=u.improvised?Math.max(2.2,u.range)+b.scale*.6:2.6+b.scale*.6;
 if(dist(u,b)>reach){u.order='move';u.target=null;u.tx=b.x;u.tz=b.z;g.steer(u,dt);return true;}
 u.order='hold';u.target=null;u.facing=Math.atan2(b.x-u.x,b.z-u.z);
 const at=a.strikes.get(u.id)??0;
 if(t0(g)>=at){strikeAnimal(g,b,R.beastBlow,u);a.strikes.set(u.id,t0(g)+R.beastPeriod);if(b.hp<=0)g.state.defence!.stats.beastsFought++;}
 return true;
}
const t0=(g:Game)=>g.state.time;

registerTickHook('defence:review',(g)=>{
 if(!g.state.defence)return;
 const t=g.state.time,last=lastReview.get(g)??-1;if(t<last+R.review&&t>=last)return;lastReview.set(g,t);
 review(g);
});
const lastReview=new WeakMap<Game,number>();
registerStateSanitizer('defence:schema',(s:GameState)=>{
 const d=s.defence;if(d===undefined)return;
 if(typeof d!=='object'||d===null||d.version!==1){delete s.defence;return;}
 d.stats={...emptyStats(),...(typeof d.stats==='object'&&d.stats?d.stats:{})};
 for(const u of s.units){
  const im=u.improvised;if(im===undefined)continue;
  if(typeof im!=='object'||im===null||!(im.kind in R.weapons)||![im.dmg0,im.range0,im.rof0,im.at].every(Number.isFinite)){u.improvised=undefined;continue;}
  // a save made mid-alarm: the alarm is rebuilt on the next review, so put the tool down now
  if(u.type==='worker'){u.dmg=im.dmg0;u.range=im.range0;u.rof=im.rof0;}u.improvised=undefined;
 }
});
void (null as unknown as Building);
