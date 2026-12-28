import {markFatal} from './losses';
/**
 * FAUNA1: placement, temper and danger of the fauna in src/game/fauna.ts.
 *
 * Optional saved state `state.megafauna`, created by the new-game option megafaunaVersion 1 (in FULL_HEARTHWILD_FLAGS). Absent = off: every entry point
 * here returns at once, so seeded games without the flag are bit-identical and old saves never gain animals or tempers on load.
 *
 * Every society is subject to it (design rule 1): the acquire pass looks at every living person of every team, and rival workers face the same courage gate
 * as the player's. Nothing here is a monster: all species are real animals, placed by the world's own temperature, moisture and habitat (and, for the dodo,
 * by being on a landmass no society's camp stands on).
 *
 * Deterministic: hashes of the world seed, ids and the clock; no Math.random, no wall clock. Hard caps on every list.
 */
import type {Game} from './sim';
import type {Critter,GameState,Unit} from './types';
import {registerTickHook,registerStateSanitizer} from './extensions';
import {FAUNA,FAUNA_IDS,faunaSpec,faunaAvailableAt,zonesAt,type FaunaSpec,type FaunaZone} from './fauna';
import {ecologicalConditionsAt} from './ecologicalProvinces';
import {habitatKindAt} from './ecology';
import {initAnimalGroups,animalRand} from './animalBehaviour';
import {huntingWeapon,HUNTING_WEAPONS,fireHuntingProjectile,strikeAnimal} from './hunting';
import {faunaHooks} from './faunaHooks';
import {entryMastery} from './skills';
import {unitRecord} from './skillRuntime';
import {predisposition} from './people';
import {isRivalTeam} from './factions';
import {toolArm,toolSkill,wearToolArm} from './toolWeapons';
import {wearFarmTool} from './farmTools';
import {isDependent} from './settlement';
import {epochAt} from './yearClimate';
import {yearSecondsOf} from './calendarPacing';
import {preciseSegmentClear} from './routeProgress';

export const MEGAFAUNA_RULES=Object.freeze({
 version:1,acquireSeconds:.5,calmSeconds:20,/** a herd that has driven someone off leaves people alone this long */satisfiedSeconds:90,maxCharges:48,maxHits:48,hitRecentSeconds:8,
 /** metres from any camp: nothing aggressive is placed nearer, so a plain start is safe */campClearAggressive:120,campClear:85,
 spawnAttempts:420,herdSpread:6,hunterRetreatHealth:.4,helpMetres:10,/** herds scale with world size over this reference */sizeRef:1560,
 /** isolated landmass: at least this many walk cells, and no camp on it */islandMinCells:60,
 /** provoking a defensive herd: members within this many metres join the charge */herdMetres:32,
 /** courage 0..1: weight of body, weapon, hunting and fighting practice; thresholds per danger level; armed hunters in reach of one animal who make it a party */
 courage:{base:.12,weapon:.35,/** a work tool in the hand */tool:.24,hunting:.4,fighting:.25,party:.15,needed:[0,.4,.5] as readonly number[],partyMetres:20,partySize:3},
 /** a person flees when not brave enough to stand, up to this far */fleeMetres:14,
});
const R=MEGAFAUNA_RULES;
export type Charge={t:number;until:number;next:number;lx:number;lz:number};
export type MegafaunaState={version:1;placed:boolean;/** animal id -> charge on a person */charges:Record<string,Charge>;/** animal id -> calm until (time) */calm:Record<string,number>;
 hits:{u:number;at:number;by:string}[];nextAcquireAt:number;stats:{placed:Record<string,number>;blows:number;charges:number;fled:number;stood:number;slain:Record<string,number>}};
const emptyState=():MegafaunaState=>({version:1,placed:false,charges:{},calm:{},hits:[],nextAcquireAt:0,stats:{placed:{},blows:0,charges:0,fled:0,stood:0,slain:{}}});
export const megafaunaEnabled=(s:Pick<GameState,'megafauna'>)=>s.megafauna!==undefined;
export function ensureMegafaunaState(s:GameState){s.megafauna??=emptyState();return s.megafauna;}

const clamp=(n:number,a=0,b=1)=>Math.max(a,Math.min(b,n));
/** The age of the world: the highest age any living society has reached. Recruitment of a species stops once this passes its last age. */
export function worldAge(g:Game):number{let a=0;for(const t of g.state.tribes)if(t.alive!==false&&t.age>a)a=t.age;return a;}
/** Living wild animals per fauna species; the extinction tracker reads this. */
export function faunaCensus(g:Game):Record<string,number>{const out:Record<string,number>={};for(const id of Object.keys(FAUNA))out[id]=0;for(const c of g.state.wildlife)if(c.hp>0&&c.species in out)out[c.species]++;return out;}

function zoneOfPoint(g:Game,x:number,z:number):FaunaZone[]{
 const hab=habitatKindAt(g,x,z),lapse=Math.max(0,g.height(x,z)-4)*.18;
 if(g.world.ecology){const e=ecologicalConditionsAt(g.world.ecology,x,z);return zonesAt(e.temperatureOffsetCelsius-lapse,e.moisture,hab);}
 // no ecology grid (old generator): a coarse reading from altitude and habitat alone
 return zonesAt(-lapse*1.4-1,hab==='forest'?.76:hab==='hills'?.47:.55,hab);
}
/** Place the fauna herds of a new world. Idempotent (state.megafauna.placed). Run after the other wild stock so herds never overlap it. */
export function initializeMegafauna(g:Game){
 const st=g.state.megafauna;if(!st||st.placed)return;st.placed=true;
 const half=g.world.size/2-8,age=0,scale=clamp(g.world.size/R.sizeRef,.6,2),camps=g.world.camps;
 const campComponents=new Set<number>();for(const c of camps){const l=g.workBoard.componentAt(g,c.x,c.z);if(l)campComponents.add(l);}
 const fresh:Critter[]=[];
 for(const id of FAUNA_IDS){
  const spec=FAUNA[id];if(!spec.herds||!faunaAvailableAt(id,age))continue;
  // Give Ice Age herds more chances to find suitable country away from starting camps.
  const iceAge=id==='mammoth'||id==='woollyRhino'||id==='giantDeer';
  const herds=Math.max(1,Math.round(spec.herds*scale*(iceAge?1.35:1))),clear=spec.temper==='aggressive'||spec.temper==='defensive'?R.campClearAggressive:R.campClear;
  let placedHerds=0;
  for(let attempt=0;attempt<R.spawnAttempts*(iceAge?3:1)&&placedHerds<herds;attempt++){
   const rnd=(n:number)=>animalRand(g.state.seed^0x4f4a17,spec.id.length*977+placedHerds*131+attempt,n);
   const x=(rnd(1)*2-1)*half,z=(rnd(2)*2-1)*half,y=g.height(x,z);
   if(!Number.isFinite(y)||y<=g.waterAt(x,z)+.4||!g.walkable(x,z))continue;
   if(camps.some(c=>Math.hypot(c.x-x,c.z-z)<clear))continue;
   const zones=zoneOfPoint(g,x,z),land=g.workBoard.componentAt(g,x,z);
   const onIsland=land!==0&&!campComponents.has(land)&&g.workBoard.componentCells(g,x,z)>=R.islandMinCells;
   if(!spec.zones.some(zn=>zn==='island'?onIsland:zones.includes(zn)))continue;
   if(g.state.wildlife.some(a=>a.hp>0&&a.species!=='bird'&&Math.hypot(a.x-x,a.z-z)<14))continue;
   const size=spec.group[0]+Math.floor(rnd(3)*(spec.group[1]-spec.group[0]+1));let n=0;
   for(let k=0;k<size*3&&n<size;k++){
    const ox=x+(rnd(10+k*2)*2-1)*R.herdSpread,oz=z+(rnd(11+k*2)*2-1)*R.herdSpread,oy=g.height(ox,oz);
    if(!Number.isFinite(oy)||oy<=g.waterAt(ox,oz)+.4||!g.walkable(ox,oz))continue;
    const c:Critter={id:g.id(),species:spec.id as Critter['species'],x:ox,y:oy,z:oz,facing:rnd(40+k)*Math.PI*2,vx:0,vz:0,wanderT:rnd(50+k)*4,hp:spec.hp,maxHp:spec.hp,fly:0,scale:spec.scale*(.92+rnd(60+k)*.16),grazing:{x,z}};
    g.state.wildlife.push(c);fresh.push(c);n++;
   }
   if(n)placedHerds++;st.stats.placed[spec.id]=(st.stats.placed[spec.id]||0)+n;
  }
 }
  // The great herds of the first age pass near where people settle, unless the land there is hot: one to be found on foot from every camp.
 for(const [i,c] of camps.entries())herdNear(g,'mammoth',c,i,fresh);
 if(fresh.length)initAnimalGroups(g,fresh);
}
/** When the ice comes the herds come with it: once in every ice age, while the world is still young enough to have them. */
const iceSeen=new WeakMap<Game,number>();
registerTickHook('ice-herds',g=>{const st=g.state.megafauna;if(!st?.placed)return;const now=g.state.time;if(now-(iceSeen.get(g)??-99)<20&&now>=(iceSeen.get(g)??0))return;iceSeen.set(g,now);
 const Y=yearSecondsOf(g.state),e=epochAt(g.state.seed,Math.floor(now/Y));if(e?.kind!=='ice'||e.share<.6||(st as {iceOf?:number}).iceOf===e.from||!faunaAvailableAt('mammoth',worldAge(g)))return;(st as {iceOf?:number}).iceOf=e.from;
 const fresh:Critter[]=[];for(const [i,c] of g.world.camps.entries())herdNear(g,'mammoth',c,i+50+e.from,fresh);if(fresh.length)initAnimalGroups(g,fresh);});
/** A herd within a walk of this place, if there is none yet. */
function herdNear(g:Game,id:'mammoth',c:{x:number;z:number},salt:number,fresh:Critter[]){
 const spec=FAUNA[id],st=g.state.megafauna!;if(g.state.wildlife.some(w=>w.species===id&&w.hp>0&&Math.hypot(w.x-c.x,w.z-c.z)<260))return;
 for(let a=0;a<60;a++){const r=(n:number)=>animalRand(g.state.seed^0x1ce,salt*97+a,n),turn=r(1)*Math.PI*2,far=R.campClearAggressive+8+r(2)*110,x=c.x+Math.cos(turn)*far,z=c.z+Math.sin(turn)*far,y=g.height(x,z);
  if(Math.max(Math.abs(x),Math.abs(z))>g.world.size/2-12||!Number.isFinite(y)||y<=g.waterAt(x,z)+.4||!g.walkable(x,z)||g.world.camps.some(o=>Math.hypot(o.x-x,o.z-z)<R.campClearAggressive))continue;
  if(zoneOfPoint(g,x,z).includes('savanna')||!g.workBoard.connected(g,c.x,c.z,x,z))continue;let n=0;const size=spec.group[0]+Math.floor(r(3)*3);
  for(let k=0;k<size*3&&n<size;k++){const ox=x+(r(10+k*2)*2-1)*R.herdSpread,oz=z+(r(11+k*2)*2-1)*R.herdSpread,oy=g.height(ox,oz);if(!Number.isFinite(oy)||oy<=g.waterAt(ox,oz)+.4||!g.walkable(ox,oz))continue;
   const m:Critter={id:g.id(),species:spec.id as Critter['species'],x:ox,y:oy,z:oz,facing:r(40+k)*Math.PI*2,vx:0,vz:0,wanderT:r(50+k)*4,hp:spec.hp,maxHp:spec.hp,fly:0,scale:spec.scale*(.92+r(60+k)*.16),grazing:{x,z}};g.state.wildlife.push(m);fresh.push(m);n++;}
  if(n){st.stats.placed[id]=(st.stats.placed[id]||0)+n;return;}}
}

// ----------------------------------------------------------------------------------------------------------- courage
const MILITARY=new Set(['spearman','hoplite','pikeman','swordsman','cavalry','warden','archer','arquebusier','rifleman','fieldGun','tank','ranger']);
export const armed=(u:Unit)=>MILITARY.has(u.type)||u.militia===true||huntingWeapon(u)!=='stone';
/** Courage 0..1 of a person facing an animal: body, a real weapon, hunting and fighting practice (the skills model), and numbers beside them. */
export function courageOf(g:Game,u:Unit,party=1):number{
 const C=R.courage,rec=unitRecord(u);let hunt=0,fight=0;
 if(rec){hunt=entryMastery(rec,'hunting');fight=entryMastery(rec,'fighting');}
 const body=predisposition(u).fighting-.85; // 0..0.3
 return clamp(C.base*(.7+body*2)+(armed(u)?C.weapon:0)+C.hunting*hunt+C.fighting*fight+(party>=C.partySize?C.party:0));
}
/** Armed people of u's society within reach of the same spot: a party of three stands where one would run. */
export function partyAround(g:Game,u:Unit,x:number,z:number):number{
 let n=0;for(const p of g.state.units)if(p.hp>0&&p.team===u.team&&!p.boat&&!p.shelterId&&armed(p)&&Math.hypot(p.x-x,p.z-z)<=R.courage.partyMetres)n++;return n;
}
function automaticMilitiaHunter(u:Unit){
 return u.autoDefenseHunt&&u.huntOnly&&u.militia&&!u.stationOnArrival&&!u.standingGuard&&!u.prisoner&&!u.escortId&&!u.emergency&&!u.demobilizing&&!u.recalled;
}
function tooHurtToHunt(u:Unit,spec:FaunaSpec){
 return u.hp<u.maxHp*R.hunterRetreatHealth||u.hp<=spec.damage;
}
function hasHerdSupport(g:Game,u:Unit,c:Critter,spec:FaunaSpec){
 let nearby=1;
 for(const helper of g.state.units){
  if(helper!==u&&helper.team===u.team&&inScope(helper)&&armed(helper)&&!tooHurtToHunt(helper,spec)&&
    Math.hypot(helper.x-c.x,helper.z-c.z)<=R.helpMetres)nearby++;
 }
 for(const animal of g.state.wildlife){
  if(animal.hp>0&&animal.species===c.species&&Math.hypot(animal.x-c.x,animal.z-c.z)<=R.herdMetres&&--nearby<0)return false;
 }
 return true;
}
/** May this person start hunting this living animal? Danger 0 always; others need courage for their level. */
export function braveEnough(g:Game,u:Unit,c:Critter):boolean{
 if(!g.state.megafauna)return true;const spec=faunaSpec(c.species);if(!spec||spec.danger===0)return true;
 if(automaticMilitiaHunter(u)&&(tooHurtToHunt(u,spec)||spec.danger>=2&&spec.temper==='defensive'&&!hasHerdSupport(g,u,c,spec)))return false;
 return courageOf(g,u,partyAround(g,u,c.x,c.z))>=R.courage.needed[spec.danger];
}

// ----------------------------------------------------------------------------------------------------------- threat
const inScope=(u:Unit)=>u.hp>0&&!u.boat&&!u.shelterId&&!u.prisoner&&!u.visit;
const hostile=(s:FaunaSpec)=>s.temper==='aggressive'||s.temper==='defensive';
function startCharge(g:Game,st:MegafaunaState,c:Critter,u:Unit,spec:FaunaSpec){
 const key=String(c.id);if(st.charges[key])return;if(Object.keys(st.charges).length>=R.maxCharges)return;
 st.charges[key]={t:u.id,until:g.state.time+spec.pursuit/spec.charge+6,next:g.state.time+.6,lx:u.x,lz:u.z};st.stats.charges++;
}
/** A person hit an animal: it, and a defensive herd with it, answer the attacker. Called from hunting.ts when the flag is on. */
export function provokeFauna(g:Game,c:Critter,attackerId?:number){
 const st=g.state.megafauna;if(!st||attackerId===undefined)return;const spec=faunaSpec(c.species);if(!spec||!hostile(spec))return;
 const u=g.state.units.find(p=>p.id===attackerId);if(!u||!inScope(u))return;
 if(c.hp>0)startCharge(g,st,c,u,spec);
 for(const m of g.state.wildlife){if(m===c||m.hp<=0||m.species!==c.species)continue;if(Math.hypot(m.x-c.x,m.z-c.z)<=R.herdMetres)startCharge(g,st,m,u,spec);}
}
function noteHit(g:Game,st:MegafaunaState,u:Unit,by:string){st.hits.push({u:u.id,at:g.state.time,by});while(st.hits.length>R.maxHits)st.hits.shift();st.stats.blows++;}
/** The species that hurt this person in the last few seconds, for the injuries cause. */
export function recentAnimalHit(g:Game,unitId:number):string|undefined{
 const st=g.state.megafauna;if(!st)return undefined;for(let i=st.hits.length-1;i>=0;i--){const h=st.hits[i];if(h.u===unitId&&g.state.time-h.at<=R.hitRecentSeconds)return h.by;}return undefined;
}
type ActiveCharge={animal:Critter;defender:Unit;spec:FaunaSpec;distance:number};
const chargeReach=(c:Critter,spec:FaunaSpec)=>spec.reach*(.6+c.scale*.4);
const retreatTurns=[0,.7,-.7,1.3,-1.3];
const herdRetreatTurns=[...retreatTurns,Math.PI/2,-Math.PI/2];
function clearsCharge(u:Unit,p:{x:number;z:number},charge:ActiveCharge){
 const {animal,spec,distance}=charge,reach=chargeReach(animal,spec);
 const dx=p.x-u.x,dz=p.z-u.z,ax=animal.x-u.x,az=animal.z-u.z;
 const dot=ax*dx+az*dz;
 // Someone already within reach can leave if their first step is away or
 // sideways. A route outside reach must stay outside along its whole segment.
 if(distance<=reach)return dot<=1e-8&&Math.hypot(dx-ax,dz-az)>reach;
 const nearest=clamp(dot/(dx*dx+dz*dz));
 return Math.hypot(nearest*dx-ax,nearest*dz-az)>reach;
}
function fleeSpot(g:Game,u:Unit,c:Critter,requireEscape:boolean,threats:readonly ActiveCharge[]){
 const a=Math.atan2(u.x-c.x,u.z-c.z),distance=Math.hypot(u.x-c.x,u.z-c.z);
 for(const turn of threats.length>1?herdRetreatTurns:retreatTurns){
  const p=g.nearestWalk(u,u.x+Math.sin(a+turn)*R.fleeMetres,u.z+Math.cos(a+turn)*R.fleeMetres);
  if(!p||requireEscape&&Math.hypot(p.x-c.x,p.z-c.z)<=distance+1||!g.workBoard.connected(g,u.x,u.z,p.x,p.z))continue;
  // Across overlapping charges, a connected destination can still run through
  // an animal or require a detour. Pick a clear short leg the body can follow.
  if(threats.length>1&&(!threats.every(charge=>clearsCharge(u,p,charge))||!preciseSegmentClear(g,u,p.x,p.z)))continue;
  return p;
 }
 return requireEscape?undefined:g.campOf(u.team);
}
/** Acquire pass (twice a second): hostile animals notice people in range; people choose to stand or flee. */
function acquire(g:Game,st:MegafaunaState){
 const t=g.state.time;
 for(const k of Object.keys(st.calm))if(st.calm[k]<=t)delete st.calm[k];
 const people=g.state.units.filter(inScope);
 for(const c of g.state.wildlife){
  if(c.hp<=0)continue;const spec=faunaSpec(c.species);if(!spec||spec.temper!=='aggressive'||st.charges[c.id]||st.calm[c.id]!==undefined)continue;
  let best:Unit|null=null,bd=spec.aggro*(.8+c.scale*.2);
  for(const u of people){const d=Math.hypot(u.x-c.x,u.z-c.z);if(d<bd){bd=d;best=u;}}
  if(best)startCharge(g,st,c,best,spec);
 }
 // Resolve escapes before neighbours answer a charge. Otherwise an automatic
 // hunter can strike for someone else just before its own charge makes it flee.
 const active:ActiveCharge[]=[];
 for(const [id,charge] of Object.entries(st.charges)){
  const animal=g.state.wildlife.find(a=>a.id===Number(id)),defender=g.state.units.find(p=>p.id===charge.t);
  if(!animal||animal.hp<=0||!defender||!inScope(defender)||t>=charge.until)continue;
  const spec=faunaSpec(animal.species),distance=Math.hypot(defender.x-animal.x,defender.z-animal.z);
  if(spec&&distance<=spec.pursuit)active.push({animal,defender,spec,distance});
 }
 const fleeing=new Set<number>();
 const responses:{animal:Critter;defender:Unit;spec:FaunaSpec;brave:boolean}[]=[];
 for(const {animal:c,defender:u,spec,distance} of active){
  const brave=courageOf(g,u,partyAround(g,u,c.x,c.z))>=R.courage.needed[Math.max(1,spec.danger)]-.1;
  const woundedHunter=automaticMilitiaHunter(u)&&tooHurtToHunt(u,spec);
  const stands=armed(u)&&brave||standsWithTool(g,u,c,spec);
  if((woundedHunter||!stands&&!MILITARY.has(u.type))&&!fleeing.has(u.id)&&distance<R.fleeMetres&&!u.envoy&&!u.expedition&&u.order!=='trade'){
   const threats=woundedHunter?active.filter(charge=>charge.defender===u):[];
   const spot=fleeSpot(g,u,c,!!woundedHunter,threats);
   if(spot){
    fleeing.add(u.id);
    if(woundedHunter){u.wildlifeStandDown=true;delete u.huntTrail;g.invalidateRoute(u);}
    u.order='move';u.node=null;u.target=null;u.tx=spot.x;u.tz=spot.z;u.workReason=`Fleeing a charging ${spec.label.toLowerCase()}`;u.blockedTask=c.id;u.retryWorkAt=t+30;st.stats.fled++;
   }
  }
  if(stands&&!(woundedHunter&&fleeing.has(u.id))){st.stats.stood++;u.workReason=`Standing against a charging ${spec.label.toLowerCase()}`;}
  responses.push({animal:c,defender:u,spec,brave});
 }
 for(const {animal,defender,spec,brave} of responses){
  for(const helper of people){
   if(animal.hp<=0)break;
   if(helper.team!==defender.team||fleeing.has(helper.id)&&automaticMilitiaHunter(helper)||Math.hypot(helper.x-animal.x,helper.z-animal.z)>R.helpMetres)continue;
   if(armed(helper)){
    if(helper!==defender&&!brave&&courageOf(g,helper,1)<R.courage.needed[1])continue;
   }else if(!standsWithTool(g,helper,animal,spec))continue;
   fightBack(g,st,animal,helper);
  }
 }
}
/** A grown person with an axe, a pick or a hoe in hand is not helpless. Most stand against a boar or a lone bull, which outruns them anyway;
 * a bear or a lion they face only with others beside them. */
function standsWithTool(g:Game,u:Unit,c:Critter,spec:FaunaSpec){
 if(armed(u)||u.type!=='worker'||u.hp<u.maxHp*.4||isDependent(g,u))return false;const arm=toolArm(u);if(!arm||arm.kind==='hands')return false;
 let party=0;for(const p of g.state.units)if(p.hp>0&&p.team===u.team&&!p.boat&&!p.shelterId&&Math.hypot(p.x-c.x,p.z-c.z)<=12&&(armed(p)||p.type==='worker'&&(toolArm(p)?.kind??'hands')!=='hands')&&!isDependent(g,p))party++;
 return courageOf(g,u,party)+R.courage.tool>=R.courage.needed[Math.max(1,spec.danger)]-.1;
}
const swings=new WeakMap<Game,Map<number,number>>();
function fightBack(g:Game,st:MegafaunaState,c:Critter,u:Unit){
 let m=swings.get(g);if(!m)swings.set(g,m=new Map());
 const spec=HUNTING_WEAPONS[huntingWeapon(u)],at=m.get(u.id)??0;if(g.state.time<at)return;
 const d=Math.hypot(c.x-u.x,c.z-u.z),arm=armed(u)?null:toolArm(u);
 if(arm&&arm.kind!=='hands'){if(d>1.8+arm.reach+c.scale*.6)return;strikeAnimal(g,c,arm.damage*toolSkill(g,u)/8,u);wearToolArm(g,u,wearFarmTool);}
 else if(spec.speed){if(!fireHuntingProjectile(g,u,c))return;}else if(d<=spec.range+c.scale*.6)strikeAnimal(g,c,spec.damage,u);else return;
 m.set(u.id,g.state.time+spec.period);void st;
}
/** Movement and blows of one charging animal. Returns true when it took over this animal's tick. */
export function tickFaunaCharge(g:Game,c:Critter,dt:number,obstacles:import('./wildlifeMovement').WildlifeObstacles,move:(g:Game,c:Critter,dt:number,o:import('./wildlifeMovement').WildlifeObstacles)=>void):boolean{
 const st=g.state.megafauna;if(!st)return false;const key=String(c.id),ch=st.charges[key];if(!ch)return false;
 const spec=faunaSpec(c.species),u=g.state.units.find(p=>p.id===ch.t);
 const end=()=>{delete st.charges[key];st.calm[key]=g.state.time+R.calmSeconds;c.vx=0;c.vz=0;return false;};
 if(!spec||c.hp<=0||!u||!inScope(u)||g.state.time>=ch.until)return end();
 const d=Math.hypot(u.x-c.x,u.z-c.z);if(d>spec.pursuit)return end();
 ch.lx=u.x;ch.lz=u.z;
 const reach=chargeReach(c,spec);
 if(d<=reach){
  c.vx=0;c.vz=0;c.facing=Math.atan2(u.x-c.x,u.z-c.z);
  if(g.state.time>=ch.next){
   const dmg=Math.round(spec.damage*(.85+animalRand(g.state.seed,c.id,Math.floor(g.state.time*2))*.3));u.hp=Math.max(0,u.hp-dmg);markFatal(u,'wildlife');ch.next=g.state.time+spec.cooldown;
   noteHit(g,st,u,spec.id);u.workReason=`Mauled by a ${spec.label.toLowerCase()}`;g.addFloater(u.x,u.y+2,u.z,`-${dmg}`,'#e98265');if(u.team===0)g.onSfx('hit');
   // an animal defending itself drives the person off and goes; it does not stay to kill, as a hunter would
   if((spec.temper==='defensive'||spec.id==='boar')&&u.hp<u.maxHp*.7){
    for(const m of g.state.wildlife)if(m.species===c.species&&m.hp>0&&Math.hypot(m.x-c.x,m.z-c.z)<=R.herdMetres){delete st.charges[m.id];st.calm[m.id]=g.state.time+R.satisfiedSeconds;}
    c.vx=0;c.vz=0;return false;
   }
  }
 }else{
  const dx=u.x-c.x,dz=u.z-c.z,dd=Math.hypot(dx,dz)||1,sp=spec.charge*(.6+.4*clamp(c.hp/c.maxHp));
  c.vx=dx/dd*sp;c.vz=dz/dd*sp;c.facing=Math.atan2(dx,dz);move(g,c,dt,obstacles);
 }
 return true;
}
export function tickMegafauna(g:Game,dt:number){
 const st=g.state.megafauna;if(!st)return;void dt;
 if(g.state.time<st.nextAcquireAt)return;st.nextAcquireAt=g.state.time+R.acquireSeconds;acquire(g,st);
}
registerTickHook('megafauna:tick',tickMegafauna);
function sanitize(s:GameState){
 const m=s.megafauna;if(m===undefined)return;
 if(typeof m!=='object'||m===null||m.version!==1){delete s.megafauna;return;}
 m.placed=m.placed===true;m.charges={};m.calm={};m.nextAcquireAt=0;
 m.hits=Array.isArray(m.hits)?m.hits.filter(h=>h&&Number.isFinite(h.u)&&Number.isFinite(h.at)&&typeof h.by==='string').slice(-R.maxHits):[];
 const base=emptyState().stats;m.stats={...base,...(typeof m.stats==='object'&&m.stats?m.stats:{})};
}
registerStateSanitizer('megafauna:schema',sanitize);
faunaHooks.provoke=provokeFauna;faunaHooks.brave=braveEnough;
void isRivalTeam;
