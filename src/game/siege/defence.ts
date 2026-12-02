/**
 * SIEGE1 effects against walls, defensive responses, garrisons, breaches and the quest link.
 *
 * Effects are real damage through Game.applyCombatDamage: rams strike a wall or gate, throwing engines spend real stone for each shot,
 * ladders and towers put climbers on the wall where they fight the guards and, once the wall top is clear for a while, take the section
 * (a gate is opened, other walls are weakened). Defence is also real: armed defenders beside a device wreck it in a sally and shoot its crew
 * (hides and roofs turn missiles), the workers of the besieged society patch walls from their own timber, and a breach rallies idle
 * militia to it. A violent cult's keepers (the quest kind) fight harder. A siege record per stronghold keeps the garrison peak and the
 * breaches, and credits an open put-down quest once, through the quests ambition ledger.
 */
import type {Game} from '../sim';
import type {Building,Unit} from '../types';
import {recordPractice,skillsEnabled} from '../skillRuntime';
import {award} from '../glory';
import {cultName,keepsCult} from '../quests/runtime';
import {SIEGE_RULES as R,DEVICE_DEFS} from './rules';
import {statsOf,damageDevice,crewOf,isLive,FORT_TYPES,type Note} from './devices';
import {perform} from './rules';
import {hash01} from './riding';
import type {SiegeState,SiegeDevice,SiegeRecord} from './state';

const dist=(a:{x:number;z:number},b:{x:number;z:number})=>Math.hypot(a.x-b.x,a.z-b.z);
const armed=(u:Unit)=>!!u.militia||!['worker','leader'].includes(u.type);
const teamName=(g:Game,t:number)=>g.state.tribes[t]?.name??`society ${t}`;

/** The stronghold a wall belongs to: the nearest hall (or raider camp) of its owner within reach, else the building itself. */
export function anchorOf(g:Game,b:Building):Building{
 let best:Building|undefined,bd=90;
 for(const o of g.state.buildings){if(o.team!==b.team||o.hp<=0||!(o.type==='townhall'||o.raiderCamp))continue;const d=dist(o,b);if(d<bd){bd=d;best=o;}}
 return best??b;
}
export function garrisonOf(g:Game,anchor:Building){return g.state.units.filter(u=>u.team===anchor.team&&u.hp>0&&!u.prisoner&&armed(u)&&dist(u,anchor)<=40);}
export const isCultAnchor=(g:Game,a:Building)=>(a.team===3&&!!a.raiderCamp||a.type==='townhall'&&a.team>=1&&a.team!==3&&a.team!==0)&&keepsCult(g.state.seed|0,a.id);

export function siegeRecord(g:Game,s:SiegeState,attacker:number,anchor:Building):SiegeRecord{
 let r=s.sieges.find(x=>x.anchor===anchor.id&&x.attacker===attacker);if(r)return r;
 if(s.sieges.length>=R.maxSieges)s.sieges.shift();
 const q=g.state.quests?.open.find(x=>(x.kind==='putDownCamp'||x.kind==='putDownCult')&&x.target===anchor.id);
 r={anchor:anchor.id,attacker,defender:anchor.team,since:g.state.time,lastAt:g.state.time,breaches:0,credited:false,peakDefenders:0,
  ...(isCultAnchor(g,anchor)?{cult:cultName(g.state.seed|0,anchor.id)}:{}),...(q?{questId:q.id}:{})};
 s.sieges.push(r);return r;
}
function recordBreach(g:Game,s:SiegeState,d:SiegeDevice,b:Building,note:Note){
 const anchor=anchorOf(g,b),rec=siegeRecord(g,s,d.team,anchor);rec.breaches++;rec.lastAt=g.state.time;s.stats.breaches++;
 if(s.breaches.length>=R.maxBreaches)s.breaches.shift();
 s.breaches.push({id:g.id(),building:b.id,type:b.type,team:b.team,by:d.kind,x:b.x,z:b.z,at:g.state.time,anchor:anchor.id});
 note(`${teamName(g,d.team)}'s ${DEVICE_DEFS[d.kind].name.toLowerCase()} broke a ${b.type==='gate'?'gate':'wall'} of ${teamName(g,b.team)}${rec.cult?` (${rec.cult})`:''}`,d.team===0||b.team===0);
 // quest link: the first breach of a put-down target counts once toward the ambition ledger
 if(!rec.credited&&d.team===0&&g.state.quests&&rec.questId!==undefined&&g.state.quests.open.some(q=>q.id===rec.questId)){
  rec.credited=true;g.state.quests.ledger=award(g.state.quests.ledger,'battleWon',rec.cult?1:.5);note(`The stronghold is breached${rec.cult?`: ${rec.cult} is on the back foot`:''}`,true);}
 // rally: idle armed defenders gather behind the breach
 const rallied:Unit[]=g.state.units.filter(u=>u.team===b.team&&u.hp>0&&armed(u)&&!u.prisoner&&u.order==='idle'&&dist(u,b)<=160).sort((p,q)=>p.id-q.id).slice(0,R.defence.breachRally);
 for(const u of rallied){const a=Math.atan2(anchor.x-b.x,anchor.z-b.z);u.order='move';u.tx=b.x+Math.sin(a)*R.defence.rallyMetres;u.tz=b.z+Math.cos(a)*R.defence.rallyMetres;u.node=null;u.target=null;}
}
function strike(g:Game,s:SiegeState,d:SiegeDevice,b:Building,dmg:number,note:Note){
 const was=b.hp;g.applyCombatDamage(d.team,b,dmg,d.id,'dominate');d.impacts++;s.stats.impacts++;
 siegeRecord(g,s,d.team,anchorOf(g,b)).lastAt=g.state.time;
 if(was>0&&b.hp<=0&&(FORT_TYPES.includes(b.type)||b.type==='townhall'||b.raiderCamp))recordBreach(g,s,d,b,note);
}
function fightingFactor(g:Game,crew:Unit[]){return crew.length?Math.min(1.3,.7+crew.length*.1):0;}

/** What an engaged device does this second. */
export function deviceEffect(g:Game,s:SiegeState,d:SiegeDevice,dt:number,note:Note){
 const b=g.state.buildings.find(x=>x.id===d.target),def=DEVICE_DEFS[d.kind];if(!b||b.hp<=0||d.phase!=='engaged')return;
 const der=statsOf(g,d),eff=perform(der.state),crew=crewOf(g,d);if(eff<=0||!crew.length)return;
 for(const u of crew)recordPractice(g,u,'building',dt*.5);
 const crewF=fightingFactor(g,crew);d.charge+=dt*eff;
 if(def.role==='breach'){
  if(d.charge<R.effect.ramSeconds)return;d.charge=0;strike(g,s,d,b,R.effect.ramDamage*der.power*crewF*eff,note);return;
 }
 if(def.role==='missile'){
  const sec=R.effect.missileSeconds[d.kind],stone=R.effect.stonePerShot[d.kind],t=g.tribe(d.team);
  if(d.charge<sec)return;
  if(t.stone<stone){d.blocked=`No stone for the ${def.name.toLowerCase()}`;d.charge=sec;return;}
  d.blocked='';d.charge=0;t.stone-=stone;d.shots++;s.stats.shots++;
  const miss=hash01(g.state.seed|0,d.id,d.shots)<.18*(1-Math.min(1,crew.length/def.maxCrew)*.5);
  const dmg=R.effect.missileDamage[d.kind]*crewF*eff*(miss?.35:1);strike(g,s,d,b,dmg,note);
  const r=R.effect.splashRadius[d.kind];
  for(const u of g.state.units)if(u.hp>0&&g.isFoe(d.team,u.team)&&dist(u,b)<=r)g.applyCombatDamage(d.team,u,R.effect.splash[d.kind]*eff,d.id,'dominate');
  return;
 }
 // escalade: climbers fight the wall guards; with the wall top clear for takeSeconds the section is taken
 const guards=g.state.units.filter(u=>u.team===b.team&&u.hp>0&&!u.prisoner&&armed(u)&&dist(u,b)<=R.defence.sallyRange);
 const storeyBonus=1+R.effect.wallBonusPerStorey*der.storeys;
 if(guards.length){
  d.blockedFor=0;
  if(d.charge>=R.effect.climbSeconds){d.charge=0;const foe=guards.sort((a,c)=>dist(a,b)-dist(c,b)||a.id-c.id)[0];
   g.applyCombatDamage(d.team,foe,R.effect.climbDamage*crew.length*storeyBonus*eff,d.id,'dominate');}
 }else{
  d.blockedFor+=dt*eff*storeyBonus;d.charge=0;
  if(d.blockedFor>=R.effect.takeSeconds){d.blockedFor=0;s.stats.wallsTaken++;
   strike(g,s,d,b,b.type==='gate'?b.maxHp+1:b.maxHp*R.effect.takeShare,note);note(`${teamName(g,d.team)} took a wall section of ${teamName(g,b.team)}`,d.team===0||b.team===0);}
 }
}

/** Defenders beside a device act on it and its crew; the besieged society's workers patch the wall. */
export function defenceResponse(g:Game,s:SiegeState,d:SiegeDevice,dt:number,note:Note){
 const b=g.state.buildings.find(x=>x.id===d.target);if(!b||b.hp<=0||!isLive(d)||(d.phase!=='engaged'&&d.phase!=='moving'))return;
 const anchor=anchorOf(g,b),rec=siegeRecord(g,s,d.team,anchor),cult=rec.cult?R.defence.cult:1,der=statsOf(g,d);
 const defenders=g.state.units.filter(u=>u.team===b.team&&u.hp>0&&!u.prisoner&&armed(u)&&dist(u,d)<=R.defence.reach);
 rec.peakDefenders=Math.max(rec.peakDefenders,garrisonOf(g,anchor).length);rec.lastAt=g.state.time;
 const crew=crewOf(g,d);
 const sally=defenders.filter(u=>dist(u,d)<=R.defence.sallyRange);
 if(sally.length){const dmg=sally.length*R.defence.sallyDamage*dt*cult;damageDevice(g,s,d,dmg,note);s.stats.sallies++;}
 const archers=defenders.filter(u=>u.range>6&&dist(u,d)<=R.defence.missileRange);
 if(archers.length&&der.cover<1){
  damageDevice(g,s,d,archers.length*R.defence.missileDamage*dt*(1-der.cover)*cult,note);
  const tick=Math.floor(g.state.time/R.defence.crewHitSeconds),prev=Math.floor((g.state.time-dt)/R.defence.crewHitSeconds);
  if(tick!==prev&&crew.length){const v=crew[Math.floor(hash01(g.state.seed|0,d.id,tick)*crew.length)];
   g.applyCombatDamage(b.team,v,R.defence.crewHit*(1-der.cover)*cult,undefined,undefined);s.stats.crewHurt++;}
 }
 // patching: the besieged society's own workers near the wall restore it from its timber
 const rtick=Math.floor(g.state.time/R.defence.repairSeconds),rprev=Math.floor((g.state.time-dt)/R.defence.repairSeconds);
 if(rtick!==rprev&&FORT_TYPES.includes(b.type)&&b.hp<b.maxHp){
  const fixers=g.state.units.filter(u=>u.team===b.team&&u.hp>0&&u.type==='worker'&&!u.prisoner&&dist(u,b)<=R.defence.reach).sort((p,q)=>p.id-q.id);
  const t=g.tribe(b.team);
  if(fixers.length){
   const restore=Math.min(b.maxHp-b.hp,b.maxHp*R.defence.repairShare*cult*(sally.length||archers.length?R.defence.repairUnderFire:1)),wood=Math.ceil(restore*R.defence.repairWoodPerHp);
   if(wood>0&&t.wood>=wood){t.wood-=wood;b.hp+=restore;s.stats.repairs++;for(const u of fixers.slice(0,2))if(skillsEnabled(g))recordPractice(g,u,'building',R.defence.repairSeconds);}
  }
 }
}
