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
import {statsOf,damageDevice,crewOf,isLive,brand,screenAt,releaseDevice,FORT_TYPES,type Note} from './devices';
import {perform,versus,matterOfWall} from './rules';
import {igniteBuilding} from '../forces/fire';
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
function strike(g:Game,s:SiegeState,d:SiegeDevice,b:Building,dmg:number,note:Note,plain=false){
 const was=b.hp;g.applyCombatDamage(d.team,b,plain?dmg:dmg*versus(d.kind,b),d.id,'dominate');d.impacts++;s.stats.impacts++;
 siegeRecord(g,s,d.team,anchorOf(g,b)).lastAt=g.state.time;
 if(was>0&&b.hp<=0&&(FORT_TYPES.includes(b.type)||b.type==='townhall'||b.raiderCamp))recordBreach(g,s,d,b,note);
}
/** A way over the wall stands: anybody can use it, and the town must be won or the way torn down. */
export function openCrossing(g:Game,b:Building,by:'ladder'|'tower'|'ramp'){if(b.crossing)return;b.crossing=by;g.state.walkDirty=true;g.workBoard.reset();}
export function closeCrossing(g:Game,b:Building){if(!b.crossing)return;delete b.crossing;g.state.walkDirty=true;g.workBoard.reset();}
/** Ladders come down when nobody holds them. A ramp stays until the town has dug it away in peace. */
const dugAt=new WeakMap<Building,number>();
export function tickCrossings(g:Game,s:SiegeState){
 for(const b of g.state.buildings){if(!b.crossing)continue;
  if(b.crossing!=='ramp'){if(!s.devices.some(d=>d.target===b.id&&d.phase==='engaged'&&d.kind===b.crossing))closeCrossing(g,b);continue;}
  const danger=g.state.units.some(u=>u.hp>0&&!u.prisoner&&u.team!==b.team&&(u.militia||!['worker','leader'].includes(u.type))&&g.isFoe(u.team,b.team)&&dist(u,b)<70),at=dugAt.get(b);
  if(danger||at===undefined||at>g.state.time)dugAt.set(b,g.state.time);else if(g.state.time-at>90&&g.state.units.some(u=>u.team===b.team&&u.hp>0&&u.type==='worker'&&dist(u,b)<60)){dugAt.delete(b);closeCrossing(g,b);}
 }
}
const ditched=(g:Game,b:Building)=>g.state.buildings.some(o=>o.type==='moat'&&o.hp>0&&g.finished(o)&&dist(o,b)<=6.5);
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
  const sec=R.effect.missileSeconds[d.kind],stone=R.effect.stonePerShot[d.kind],t=g.tribe(d.team),ammo=def.ammo,held=(t.items??={}) as Record<string,number>;
  if(d.charge<sec)return;
  const lack=ammo&&((t.iron||0)<(ammo.iron??0)?'iron':Object.entries(ammo.items??{}).find(([k,n])=>(held[k]||0)<n)?.[0]);
  if(lack){d.blocked=`No ${lack==='gunpowder'?'powder':lack==='shell'?'shells':lack} for the ${def.name.toLowerCase()}`;d.charge=sec;return;}
  if(t.stone<stone){d.blocked=`No stone for the ${def.name.toLowerCase()}`;d.charge=sec;return;}
  d.blocked='';d.charge=0;t.stone-=stone;if(ammo){t.iron-=ammo.iron??0;for(const[k,n]of Object.entries(ammo.items??{}))held[k]-=n;}d.shots++;s.stats.shots++;
  // the early great guns killed their own crews now and then
  if(d.kind==='bombard'&&hash01(g.state.seed|0,d.id,d.shots*7+3)<.012){note(`The bombard of ${teamName(g,d.team)} burst`,d.team===0||b.team===0);for(const u of crew)if(dist(u,d)<4)g.applyCombatDamage(b.team,u,u.maxHp*.6,d.id,undefined);damageDevice(g,s,d,d.maxHp,note);return;}
  if(d.kind==='ballista'){const mark=g.state.units.filter(u=>u.team===b.team&&u.hp>0&&!u.prisoner&&armed(u)&&dist(u,d)<=def.range&&dist(u,b)<=22).sort((p,q)=>dist(p,b)-dist(q,b)||p.id-q.id)[0];
   if(mark){if(hash01(g.state.seed|0,d.id,d.shots)<.62)g.applyCombatDamage(d.team,mark,R.effect.boltDamage*eff,d.id,'dominate');siegeRecord(g,s,d.team,anchorOf(g,b)).lastAt=g.state.time;return;}}
  const miss=hash01(g.state.seed|0,d.id,d.shots)<.18*(1-Math.min(1,crew.length/def.maxCrew)*.5);
  const dmg=R.effect.missileDamage[d.kind]*crewF*eff*(miss?.35:1);strike(g,s,d,b,dmg,note);
  if(d.kind==='mortar'&&!miss&&!FORT_TYPES.includes(b.type)&&hash01(g.state.seed|0,d.id,d.shots*5+1)<.35)igniteBuilding(g,b,'raid');
  const r=R.effect.splashRadius[d.kind];if(!r)return;
  for(const u of g.state.units)if(u.hp>0&&g.isFoe(d.team,u.team)&&dist(u,b)<=r)g.applyCombatDamage(d.team,u,R.effect.splash[d.kind]*eff,d.id,'dominate');
  return;
 }
 if(def.role==='cover')return;
 if(def.role==='ramp'){
  d.charge+=dt*eff*(crew.length/4-1);if(d.charge<R.effect.rampSeconds[matterOfWall(b)])return;
  openCrossing(g,b,'ramp');recordBreach(g,s,d,b,note);releaseDevice(g,d,'The ramp stands');d.phase='broken';d.hp=0;return; // its logs are in the ramp now
 }
 if(def.role==='mine'){
  if(ditched(g,b)){releaseDevice(g,d,'Water from the moat fills the gallery');return;}
  d.charge+=dt*eff*(crew.length/4-1);const ears=g.state.units.filter(u=>u.team===b.team&&u.hp>0&&!u.prisoner&&dist(u,b)<=R.effect.heardMetres).length,tick=Math.floor(g.state.time/5);
  if(ears&&tick!==Math.floor((g.state.time-dt)/5)&&d.charge>R.effect.mineSeconds*.35&&hash01(g.state.seed|0,d.id,tick)<R.effect.heard*Math.min(4,ears)){
   d.charge*=.35;const v=crew[tick%crew.length];g.applyCombatDamage(b.team,v,v.maxHp*.35,undefined,undefined);s.stats.crewHurt++;note(`${teamName(g,b.team)} dug down and broke into the mine`,d.team===0||b.team===0);return;}
  if(d.charge<R.effect.mineSeconds)return;
  const items=(g.tribe(d.team).items??={}) as Record<string,number>,powder=(items.gunpowder||0)>=R.effect.minePowder;if(powder)items.gunpowder-=R.effect.minePowder;const share=powder?R.effect.powderShare:R.effect.mineShare;
  for(const o of g.state.buildings)if(o!==b&&o.team===b.team&&o.hp>0&&(o.type==='stonewall'||o.type==='palisade')&&dist(o,b)<=5)g.applyCombatDamage(d.team,o,o.maxHp*share*R.effect.neighbourShare,d.id,'dominate');
  note(powder?'The powder under the wall went off':'The props under the wall were burnt',d.team===0||b.team===0);strike(g,s,d,b,b.maxHp*share,note,true);d.phase='broken';d.hp=0;d.crew=[];return;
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
   if(b.type==='gate')strike(g,s,d,b,b.maxHp+1,note,true);else openCrossing(g,b,d.kind==='tower'?'tower':'ladder');note(`${teamName(g,d.team)} took a wall section of ${teamName(g,b.team)}`,d.team===0||b.team===0);}
 }
}

/** Defenders beside a device act on it and its crew; the besieged society's workers patch the wall. */
export function defenceResponse(g:Game,s:SiegeState,d:SiegeDevice,dt:number,note:Note){
 const b=g.state.buildings.find(x=>x.id===d.target);if(!b||b.hp<=0||!isLive(d)||(d.phase!=='engaged'&&d.phase!=='moving'))return;
 const anchor=anchorOf(g,b),rec=siegeRecord(g,s,d.team,anchor),cult=rec.cult?R.defence.cult:1,der=statsOf(g,d);
 const defenders=g.state.units.filter(u=>u.team===b.team&&u.hp>0&&!u.prisoner&&armed(u)&&dist(u,d)<=R.defence.reach);
 rec.peakDefenders=Math.max(rec.peakDefenders,garrisonOf(g,anchor).length);rec.lastAt=g.state.time;
 const crew=crewOf(g,d),cover=Math.min(.9,Math.max(der.cover,screenAt(g,d.team,d))),under=d.kind==='mine'&&d.phase==='engaged';
 const sally=defenders.filter(u=>dist(u,d)<=R.defence.sallyRange);
 if(sally.length&&!under){const dmg=sally.length*R.defence.sallyDamage*dt*cult;damageDevice(g,s,d,dmg,note);s.stats.sallies++;}
 const archers=defenders.filter(u=>u.range>6&&dist(u,d)<=R.defence.missileRange);
 if(archers.length&&!under){
  damageDevice(g,s,d,archers.length*R.defence.missileDamage*dt*(1-cover)*cult,note);
  const tick=Math.floor(g.state.time/R.defence.crewHitSeconds),prev=Math.floor((g.state.time-dt)/R.defence.crewHitSeconds);
  if(tick!==prev&&crew.length){const v=crew[Math.floor(hash01(g.state.seed|0,d.id,tick)*crew.length)];
   g.applyCombatDamage(b.team,v,R.defence.crewHit*(1-cover)*cult,undefined,undefined);s.stats.crewHurt++;}
 }
 const beat=Math.floor(g.state.time/5);if(beat!==Math.floor((g.state.time-dt)/5)&&(sally.length||archers.length)&&!under&&brand(g,d,hash01(g.state.seed|0,d.id,beat*3+2),archers.length+2*sally.length,cover))note(`${teamName(g,b.team)} set the ${DEVICE_DEFS[d.kind].name.toLowerCase()} alight`,d.team===0||b.team===0);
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
